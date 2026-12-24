/**
 * StudyMaterialsRoom.tsx — 자료방 (Board → Materials 탭)
 * -----------------------------------------------------------------------------
 * 왼쪽: TPO / Test / Training / Vocabulary / 기타 → 영역(Writing, Speaking …)
 * 오른쪽: 문제 유형별로 묶어 주차·번호 순으로 표시. 분류와 제목이 같은 파일(HTML + PDF)은 한 줄로 합친다.
 * 관리자(isAdmin, CRM 의 자료 메뉴 포함)는 파일을 여러 개 한꺼번에 올린다. 분류는 파일을 읽어 미리 채운다.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Loader2, Download, ExternalLink, Plus, Pencil, Trash2, X, EyeOff, RefreshCw,
  FolderOpen, FileText, FileCode2, Link2, Play, Upload, Lock, Search, CalendarDays,
} from 'lucide-react';
import {
  listMaterials, listAllMaterialsAdmin, addMaterial, updateMaterial, deleteMaterial,
  type StudyMaterial,
} from '../utils/studyMaterials';
import {
  ACCEPT_FILES, MATERIAL_SECTIONS, MATERIAL_SKILLS, MAX_FILE_MB, STORAGE_MESSAGE,
  fetchDownload, fetchHtmlText, formatPlace, guessMaterial, hasSkills, typesOf, isHtmlUrl, isStoredFile,
  parsePlace, safeHref, saveMaterialState, unitLabel, uploadMaterialFile, withStorageShim,
  splitMaterialDate, joinMaterialDate, formatMaterialDate, todayIso,
  type MaterialPlace, type MaterialSection, type MaterialSkill,
} from '../utils/materialFiles';
import { supabase } from '../utils/supabase/client';

interface StudyMaterialsRoomProps {
  themeColor?: string;
  isAdmin?: boolean;
  /** 관리자 비밀번호 창 열기 */
  onAdmin?: () => void;
}

type Picked = { section: MaterialSection | null; skill: MaterialSkill | null; type?: string };

/** 목록 한 줄. 분류와 제목이 같은 파일들(HTML · PDF …)을 하나로 본다 */
interface Bundle { key: string; place: MaterialPlace; m: StudyMaterial; files: StudyMaterial[] }
const extOf = (url: string) => (url.split(/[?#]/)[0].match(/\.([a-z0-9]+)$/i)?.[1] || '').toUpperCase();
const byUnit = (a: string, b: string) => {
  if (!a || !b) return a ? -1 : b ? 1 : 0;
  // 시험 번호는 큰 번호(최신)부터, Week · Day 는 1부터
  return /^\d+$/.test(a) && /^\d+$/.test(b) ? Number(b) - Number(a) : a.localeCompare(b, 'ko', { numeric: true });
};

const SKILL_COLOR: Record<MaterialSkill, string> = {
  Reading: '#2563eb', Listening: '#7c3aed', Writing: '#059669', Speaking: '#dc2626',
};

/** 목록에 보일 날짜 — 자료 날짜가 있으면 그것, 없으면 올린 날 */
function dateLabel(m: StudyMaterial): { text: string; uploaded: boolean } {
  const d = splitMaterialDate(m.description);
  if (d.from) return { text: formatMaterialDate(d.from, d.to), uploaded: false };
  return { text: formatMaterialDate((m.created_at || '').slice(0, 10)), uploaded: true };
}
/** 정렬 기준 — 자료 날짜(끝 날짜 우선), 없으면 올린 날 */
const sortKey = (m: StudyMaterial) => {
  const d = splitMaterialDate(m.description);
  return d.to || d.from || (m.created_at || '').slice(0, 10);
};

const field = 'w-full h-10 px-3 font-normal rounded-lg border border-gray-200 bg-white text-sm text-gray-800 outline-none focus:border-[#005f61]';

export function StudyMaterialsRoom({ themeColor = '#005f61', isAdmin = false, onAdmin }: StudyMaterialsRoomProps) {
  const [rows, setRows] = useState<StudyMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [picked, setPicked] = useState<Picked>({ section: null, skill: null });
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<{ editing: Bundle | null } | null>(null);
  const [playing, setPlaying] = useState<StudyMaterial | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      const list = isAdmin ? await listAllMaterialsAdmin() : await listMaterials();
      if (!cancelled) { setRows(list); setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [refreshKey, isAdmin]);

  const items = useMemo(() => {
    const map = new Map<string, Bundle>();
    for (const m of rows) {
      const key = `${(m.category || '').toLowerCase()}|${m.title.trim().toLowerCase()}`;
      const b = map.get(key);
      if (b) b.files.push(m); else map.set(key, { key, place: parsePlace(m.category), m, files: [m] });
    }
    // HTML 이 있으면 맨 앞에
    for (const b of map.values()) b.files.sort((x, y) => Number(isHtmlUrl(y.download_url)) - Number(isHtmlUrl(x.download_url)));
    return [...map.values()];
  }, [rows]);
  const count = (section: MaterialSection | null, skill: MaterialSkill | null = null, type = '') =>
    items.filter(({ place }) => (!section || place.section === section) && (!skill || place.skill === skill) && (!type || place.type === type)).length;

  const groups = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const map = new Map<string, { place: MaterialPlace; list: Bundle[] }>();
    for (const b of items) {
      const { m, place } = b;
      if (picked.section && place.section !== picked.section) continue;
      if (picked.skill && place.skill !== picked.skill) continue;
      if (picked.type && place.type !== picked.type) continue;
      const hay = `${m.title} ${m.description || ''} ${dateLabel(m).text} ${place.section} ${place.skill || ''} ${place.type} ${unitLabel(place)}`.toLowerCase();
      if (!words.every((w) => hay.includes(w))) continue;
      const key = `${place.section}|${place.skill}|${place.type}`;
      if (!map.has(key)) map.set(key, { place, list: [] });
      map.get(key)!.list.push(b);
    }
    for (const g of map.values()) g.list.sort((a, b) => byUnit(a.place.unit, b.place.unit) || sortKey(b.m).localeCompare(sortKey(a.m)) || (b.m.created_at || '').localeCompare(a.m.created_at || ''));
    const at = (list: readonly string[], v: string | null) => { const i = list.indexOf(v || ''); return i < 0 ? 99 : i; };
    return [...map.values()].sort(({ place: a }, { place: b }) =>
      at(MATERIAL_SECTIONS, a.section) - at(MATERIAL_SECTIONS, b.section) || at(MATERIAL_SKILLS, a.skill) - at(MATERIAL_SKILLS, b.skill) || at(typesOf(a.skill), a.type) - at(typesOf(b.skill), b.type));
  }, [items, picked, query]);

  /** 왼쪽에서 이미 고른 단계는 빼고 적는다 */
  const heading = (p: MaterialPlace) => [!picked.section && p.section, !picked.skill && p.skill, !picked.type && p.type].filter(Boolean).join(' › ');

  const handleDelete = async (b: Bundle) => {
    if (!confirm(`"${b.m.title}" 자료${b.files.length > 1 ? `의 파일 ${b.files.length}개(${b.files.map((x) => extOf(x.download_url) || '링크').join(', ')})` : ''}를 삭제하시겠어요? 되돌릴 수 없어요.`)) return;
    for (const x of b.files) {
      const r = await deleteMaterial(x.id);
      if (!r.ok) { alert('삭제 실패: ' + (r.reason || '')); break; }
    }
    setRefreshKey((k) => k + 1);
  };

  const handleDownload = async (m: StudyMaterial) => {
    try {
      const blob = await fetchDownload(m.download_url);
      const ext = (m.download_url.split(/[?#]/)[0].match(/\.[a-z0-9]+$/i) || [''])[0];
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = [unitLabel(parsePlace(m.category)), m.title].filter(Boolean).join(' ').replace(/[\\/:*?"<>|]/g, '_') + ext;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e: any) { alert(e?.message || '다운로드 실패'); }
  };

  const pickedTitle = picked.section ? [picked.section, picked.skill].filter(Boolean).join(' · ') : '전체 자료';

  const navItem = (label: string, n: number, active: boolean, onClick: () => void, sub = false, color?: string) => (
    <button
      key={label}
      type="button"
      onClick={onClick}
      aria-current={active ? 'true' : undefined}
      className={`shrink-0 md:w-full flex items-center gap-2 rounded-lg text-left transition-colors whitespace-nowrap ${
        sub ? 'h-9 px-3 md:h-11 md:pl-8 text-[13px] md:text-base' : 'h-10 px-3 md:h-[52px] md:px-4 text-sm md:text-lg font-bold'
      } ${active ? 'text-white' : 'text-gray-700 hover:bg-gray-100'}`}
      style={active ? { backgroundColor: themeColor } : undefined}
    >
      {color && <span className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full shrink-0" style={{ backgroundColor: active ? '#fff' : color }} />}
      <span className="flex-1">{label}</span>
      <span className={`text-[11px] md:text-sm tabular-nums ${active ? 'text-white/80' : 'text-gray-400'}`}>{n}</span>
    </button>
  );

  return (
    <div className="flex flex-col md:flex-row gap-4 md:gap-7 items-stretch md:items-start">
      {/* 왼쪽 분류 */}
      <nav aria-label="자료 분류" className="md:w-56 lg:w-72 shrink-0 bg-white rounded-2xl border border-gray-200 p-2 md:p-3">
        <div className="flex md:flex-col gap-1 overflow-x-auto [scrollbar-width:none]">
          {navItem('전체', count(null), !picked.section, () => setPicked({ section: null, skill: null }))}
          {MATERIAL_SECTIONS.map((s) => (
            <div key={s} className="contents md:block">
              {navItem(s, count(s), picked.section === s && !picked.skill, () => setPicked({ section: s, skill: null }))}
              {picked.section === s && hasSkills(s) && (
                <div className="hidden md:block mt-1 space-y-0.5">
                  {MATERIAL_SKILLS.map((k) => navItem(k, count(s, k), picked.skill === k, () => setPicked({ section: s, skill: k }), true, SKILL_COLOR[k]))}
                </div>
              )}
            </div>
          ))}
        </div>
        {/* 휴대폰: 영역은 둘째 줄 */}
        {picked.section && hasSkills(picked.section) && (
          <div className="md:hidden flex gap-1 overflow-x-auto [scrollbar-width:none] mt-1 pt-1 border-t border-gray-100">
            {MATERIAL_SKILLS.map((k) => navItem(k, count(picked.section, k), picked.skill === k, () => setPicked({ section: picked.section, skill: k }), true, SKILL_COLOR[k]))}
          </div>
        )}
      </nav>

      {/* 오른쪽 자료 */}
      <section className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <h3 className="text-lg md:text-2xl font-extrabold text-gray-900 mr-auto">{pickedTitle}</h3>
          <label className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="자료 검색" aria-label="자료 검색"
              className="h-10 md:h-11 w-40 lg:w-72 pl-9 pr-3 rounded-lg border border-gray-200 bg-white text-sm md:text-base outline-none focus:border-[#005f61]" />
          </label>
          <button type="button" onClick={() => setRefreshKey((k) => k + 1)} title="새로고침" aria-label="새로고침"
            className="h-10 w-10 md:h-11 md:w-11 grid place-items-center rounded-lg border border-gray-200 bg-white text-gray-500 hover:bg-gray-50">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {isAdmin ? (
            <button type="button" onClick={() => setForm({ editing: null })}
              className="h-10 md:h-11 px-4 flex items-center gap-1.5 rounded-lg text-sm md:text-base font-bold text-white" style={{ backgroundColor: themeColor }}>
              <Plus className="w-4 h-4" /> 자료 올리기
            </button>
          ) : onAdmin && (
            <button type="button" onClick={onAdmin} className="h-10 md:h-11 px-3 flex items-center gap-1.5 rounded-lg text-xs md:text-sm font-semibold text-gray-500 hover:bg-gray-100">
              <Lock className="w-3.5 h-3.5" /> 관리자
            </button>
          )}
        </div>

        {picked.skill && typesOf(picked.skill).some((t) => count(picked.section, picked.skill, t)) && (
          <div role="group" aria-label="문제 유형" className="flex gap-1.5 mb-4 overflow-x-auto [scrollbar-width:none]">
            {['', ...typesOf(picked.skill).filter((t) => count(picked.section, picked.skill, t))].map((t) => {
              const on = (picked.type || '') === t;
              return (
                <button key={t} type="button" aria-pressed={on} onClick={() => setPicked({ ...picked, type: t })}
                  className={`h-9 md:h-10 px-3 md:px-4 shrink-0 rounded-lg text-sm font-semibold border whitespace-nowrap ${on ? 'text-white border-transparent' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}
                  style={on ? { backgroundColor: themeColor } : undefined}>
                  {t || '모든 유형'} <span className={on ? 'text-white/80' : 'text-gray-400'}>{count(picked.section, picked.skill, t)}</span>
                </button>
              );
            })}
          </div>
        )}

        {loading && rows.length === 0 ? (
          <div className="p-12 text-center text-sm text-gray-500"><Loader2 className="w-7 h-7 mx-auto animate-spin mb-2 text-gray-400" />자료를 불러오는 중…</div>
        ) : groups.length === 0 ? (
          <div className="p-12 md:py-24 text-center bg-white rounded-2xl border border-gray-200">
            <FolderOpen className="w-8 h-8 mx-auto mb-3 text-gray-300" />
            <p className="text-sm md:text-lg font-bold text-gray-700">{query ? '찾는 자료가 없어요' : '아직 올라온 자료가 없어요'}</p>
            {isAdmin && !query && <p className="text-sm text-gray-500 mt-1">‘자료 올리기’를 누르면 {pickedTitle === '전체 자료' ? '분류를 골라' : `${pickedTitle}에`} 올릴 수 있어요.</p>}
          </div>
        ) : (
          <div className="space-y-6">
            {groups.map(({ place, list }) => (
              <div key={`${place.section}|${place.skill}|${place.type}`}>
                {heading(place) && <h4 className="text-sm md:text-base font-bold text-gray-500 mb-2">{heading(place)}</h4>}
                <ul className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
                  {list.map((b) => {
                    const { m, files } = b;
                    const color = b.place.skill ? SKILL_COLOR[b.place.skill] : '#6b7280';
                    const html = files.find((x) => isHtmlUrl(x.download_url) && isStoredFile(x.download_url));
                    const when = dateLabel(m);
                    const note = splitMaterialDate(m.description).text;
                    const hidden = files.every((x) => !x.is_visible);
                    const Icon = html ? FileCode2 : isStoredFile(m.download_url) ? FileText : Link2;
                    return (
                      <li key={b.key} className={`flex flex-wrap lg:flex-nowrap items-center gap-3 md:gap-4 px-4 md:px-5 py-3 md:py-4 ${hidden ? 'opacity-60' : ''}`}>
                        {b.place.unit
                          ? <span className="shrink-0 min-w-16 md:min-w-20 px-2 py-1.5 rounded-lg text-center text-xs md:text-sm font-bold" style={{ color, backgroundColor: `${color}14` }}>{unitLabel(b.place)}</span>
                          : <Icon className="w-5 h-5 md:w-6 md:h-6 shrink-0" style={{ color }} />}
                        <div className="flex-1 min-w-[60%] lg:min-w-0">
                          <p className="text-sm md:text-lg font-semibold text-gray-900 break-words">{m.title}</p>
                          <p className="text-xs md:text-sm text-gray-500 mt-0.5 flex flex-wrap items-center gap-x-3">
                            <span className="inline-flex items-center gap-1 tabular-nums" title={when.uploaded ? '올린 날' : '자료 날짜'}>
                              <CalendarDays className="w-3 h-3" />{when.text}{when.uploaded && ' 올림'}
                            </span>
                            {note && <span className="break-words">{note}</span>}
                            {hidden && <span className="inline-flex items-center gap-1"><EyeOff className="w-3 h-3" />학생에게 안 보임</span>}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1 ml-auto">
                          {html && (
                            <button type="button" onClick={() => setPlaying(html)} className="h-9 md:h-10 px-3 md:px-4 inline-flex items-center gap-1.5 rounded-lg text-xs md:text-sm font-bold text-white" style={{ backgroundColor: themeColor }}>
                              <Play className="w-3.5 h-3.5" /> 열기
                            </button>
                          )}
                          {files.map((x) => isStoredFile(x.download_url) ? (
                            <button key={x.id} type="button" onClick={() => handleDownload(x)} title={`${extOf(x.download_url)} 파일 내려받기`} className="h-9 md:h-10 px-3 inline-flex items-center gap-1.5 rounded-lg text-xs md:text-sm font-bold text-gray-700 border border-gray-200 hover:bg-gray-50">
                              <Download className="w-3.5 h-3.5" /> {extOf(x.download_url) || '다운로드'}
                            </button>
                          ) : (
                            <a key={x.id} href={safeHref(x.download_url)} target="_blank" rel="noopener noreferrer" className="h-9 md:h-10 px-3 md:px-4 inline-flex items-center gap-1.5 rounded-lg text-xs md:text-sm font-bold text-gray-700 border border-gray-200 hover:bg-gray-50">
                              <ExternalLink className="w-3.5 h-3.5" /> {x.link_label || '링크 열기'}
                            </a>
                          ))}
                          {isAdmin && (
                            <>
                              <button type="button" onClick={() => setForm({ editing: b })} title="편집" aria-label={`${m.title} 편집`} className="w-9 h-9 grid place-items-center rounded-lg text-gray-500 hover:bg-gray-100"><Pencil className="w-4 h-4" /></button>
                              <button type="button" onClick={() => handleDelete(b)} title="삭제" aria-label={`${m.title} 삭제`} className="w-9 h-9 grid place-items-center rounded-lg text-red-500 hover:bg-red-50"><Trash2 className="w-4 h-4" /></button>
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {form && (
        <MaterialForm
          initial={form.editing}
          picked={picked}
          themeColor={themeColor}
          onClose={() => setForm(null)}
          onSaved={(place) => {
            setForm(null);
            setQuery('');
            setPicked({ section: place.section, skill: place.skill });
            setRefreshKey((k) => k + 1);
          }}
          onPartial={() => setRefreshKey((k) => k + 1)}
        />
      )}
      {playing && <HtmlPlayer material={playing} onClose={() => setPlaying(null)} />}
    </div>
  );
}

// ── HTML 자료 실행 창 ─────────────────────────────────────────────
function HtmlPlayer({ material, onClose }: { material: StudyMaterial; onClose: () => void }) {
  const [doc, setDoc] = useState<string | null>(null);
  const [error, setError] = useState('');
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    let alive = true;
    fetchHtmlText(material.download_url)
      .then((t) => { if (alive) setDoc(withStorageShim(t, material.id)); })
      .catch((e) => { if (alive) setError(e?.message || '자료를 불러오지 못했어요'); });
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.data?.type !== STORAGE_MESSAGE) return;
      saveMaterialState(material.id, e.data.state);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('message', onMessage);
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      alive = false;
      window.removeEventListener('message', onMessage);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [material.id, material.download_url]);

  return (
    <div className="fixed inset-0 z-[200] bg-white flex flex-col" role="dialog" aria-modal="true" aria-label={material.title}>
      <div className="h-12 shrink-0 flex items-center gap-3 px-4 border-b border-gray-200">
        <h2 className="flex-1 min-w-0 truncate text-sm font-bold text-gray-900">{material.title}</h2>
        <button type="button" onClick={onClose} className="h-9 px-3 flex items-center gap-1.5 rounded-lg text-sm font-semibold text-gray-700 hover:bg-gray-100"><X className="w-4 h-4" /> 닫기</button>
      </div>
      {error ? <p className="p-10 text-center text-sm text-red-600">{error}</p>
        : doc === null ? <p className="p-10 text-center text-sm text-gray-500">자료를 여는 중…</p>
          // allow-same-origin 을 주지 않음 — 올린 HTML 이 학생 로그인 정보에 접근하지 못하게
          : <iframe ref={frame} title={material.title} srcDoc={doc} className="flex-1 w-full border-0" sandbox="allow-scripts allow-forms allow-modals allow-popups allow-downloads" />}
    </div>
  );
}

// ── 관리자: 자료 올리기 / 편집 ─────────────────────────────────────
/** 자료 하나(=목록 한 줄)의 입력값. 이름이 같은 HTML · PDF 는 files 에 함께 담긴다 */
interface Draft { base: string; files: File[]; title: string; place: MaterialPlace; from: string; to: string; text: string; error?: string }
const baseName = (n: string) => n.replace(/\.[^.]+$/, '').trim().toLowerCase();

function MaterialForm({ initial, picked, themeColor, onClose, onSaved, onPartial }: {
  initial: Bundle | null;
  picked: Picked;
  themeColor: string;
  onClose: () => void;
  onSaved: (place: MaterialPlace) => void;
  onPartial: () => void;
}) {
  const here: MaterialPlace = initial?.place ?? { section: picked.section ?? 'Test', skill: picked.skill, type: picked.type || '', unit: '' };
  const [mode, setMode] = useState<'file' | 'link'>('file');
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [single, setSingle] = useState<Draft>(() => {
    const d = splitMaterialDate(initial?.m.description ?? null);
    return { base: '', files: [], title: initial?.m.title ?? '', place: here, from: initial ? d.from : todayIso(), to: d.to, text: d.text };
  });
  const [url, setUrl] = useState(initial?.m.download_url ?? '');
  const [visible, setVisible] = useState(initial ? initial.files.some((x) => x.is_visible) : true);
  const [signedIn, setSignedIn] = useState(true);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const byFile = !initial && mode === 'file';

  useEffect(() => { void supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session)); }, []);

  const pick = async (list: FileList | null) => {
    if (!list?.length) return;
    setErr('');
    setBusy('파일을 읽는 중…');
    // HTML 을 먼저 읽어야 이름이 같은 PDF 가 그 내용을 따라간다
    const files = [...list].sort((a, b) => Number(/\.html?$/i.test(b.name)) - Number(/\.html?$/i.test(a.name)));
    const next = [...drafts];
    for (const file of files) {
      const base = baseName(file.name);
      const i = next.findIndex((d) => d.base === base);
      if (i >= 0 && !/\.html?$/i.test(file.name)) { next[i] = { ...next[i], files: [...next[i].files.filter((x) => x.name !== file.name), file] }; continue; }
      const g = await guessMaterial(file, here).catch(() => null);
      const d: Draft = { base, files: [file], title: g?.title || file.name, place: g?.place || here, from: g?.from || todayIso(), to: g?.to || '', text: g?.text || '' };
      if (i >= 0) next[i] = { ...d, files: [file, ...next[i].files.filter((x) => x.name !== file.name)] }; else next.push(d);
    }
    setDrafts(next);
    setBusy('');
  };
  const patch = (i: number, p: Partial<Draft>) => setDrafts((l) => l.map((d, j) => (j === i ? { ...d, ...p } : d)));

  const problem = (d: Draft) =>
    !d.title.trim() ? '제목을 넣어 주세요.'
    : d.to && !d.from ? '끝 날짜만 넣을 수는 없어요. 앞 날짜를 먼저 골라 주세요.'
    : d.from && d.to && d.to < d.from ? '끝 날짜가 앞 날짜보다 빨라요.' : '';

  const save = async () => {
    setErr('');
    const targets = byFile ? drafts : [single];
    if (!targets.length) { setErr('올릴 파일을 골라 주세요.'); return; }
    const bad = targets.map(problem).find(Boolean);
    if (bad) { setErr(bad); return; }
    const { data } = await supabase.auth.getSession();
    if (!data.session) { setSignedIn(false); setErr('자료를 저장하려면 먼저 사이트에 로그인해 주세요.'); return; }
    const payload = (d: Draft) => ({ title: d.title.trim(), description: joinMaterialDate(d.from, d.to, d.text), category: formatPlace(d.place), is_visible: visible });

    if (!byFile) {
      const link = isStoredFile(url) ? url.trim() : safeHref(url);
      if (!url.trim() || link === '#') { setErr('링크를 확인해 주세요.'); return; }
      setBusy('저장 중…');
      const rows = initial?.files ?? [null];
      for (const x of rows) {
        // 파일이 여러 개인 자료는 파일 주소를 그대로 두고 제목 · 분류만 함께 바꾼다
        const r = x ? await updateMaterial(x.id, { ...payload(single), ...(rows.length === 1 ? { download_url: link } : {}) })
          : await addMaterial({ ...payload(single), download_url: link, link_label: '링크 열기' });
        if (!r.ok) { setBusy(''); setErr('저장 실패: ' + (r.reason || '')); return; }
      }
      setBusy('');
      onSaved(single.place);
      return;
    }

    const total = drafts.reduce((n, d) => n + d.files.length, 0), failed: Draft[] = [];
    let n = 0;
    for (const d of drafts) {
      const left: File[] = [];
      let error = '';
      for (const file of d.files) {
        setBusy(`올리는 중… ${++n}/${total}`);
        try {
          const link = await uploadMaterialFile(file);
          const r = await addMaterial({ ...payload(d), download_url: link });
          if (!r.ok) throw new Error(r.reason || '목록에 저장하지 못했어요');
        } catch (e: any) { left.push(file); error = `${file.name}: ${e?.message || '업로드 실패'}`; }
      }
      if (left.length) failed.push({ ...d, files: left, error });
    }
    setBusy('');
    if (failed.length) {
      const lost = failed.reduce((k, d) => k + d.files.length, 0);
      if (lost < total) onPartial();
      setDrafts(failed);
      setErr(`파일 ${total - lost}개는 올렸고, ${lost}개는 실패했어요. 다시 누르면 실패한 것만 올려요.`);
      return;
    }
    onSaved(drafts[drafts.length - 1].place);
  };

  const choice = (label: string, active: boolean, onClick: () => void) => (
    <button key={label} type="button" onClick={onClick} aria-pressed={active}
      className={`h-9 px-3 rounded-lg text-sm font-semibold border transition-colors ${active ? 'text-white border-transparent' : 'text-gray-600 border-gray-200 hover:bg-gray-50'}`}
      style={active ? { backgroundColor: themeColor } : undefined}>{label}</button>
  );
  const fileCount = drafts.reduce((n, d) => n + d.files.length, 0);

  return (
    <div className="fixed inset-0 z-[110] bg-black/50 flex items-center justify-center p-3 md:p-6">
      <div role="dialog" aria-modal="true" aria-label={initial ? '자료 편집' : '자료 올리기'} className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="text-lg font-bold text-gray-900">{initial ? '자료 편집' : '자료 올리기'}</h3>
          <button type="button" onClick={onClose} disabled={!!busy} aria-label="닫기" className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"><X className="w-5 h-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!signedIn && <p role="alert" className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900">지금은 저장할 수 없어요. 사이트에 <b>로그인</b>한 뒤 다시 열어 주세요.</p>}
          {!initial && (
            <div className="flex gap-1.5">
              {choice('파일', mode === 'file', () => setMode('file'))}
              {choice('링크', mode === 'link', () => setMode('link'))}
            </div>
          )}

          {byFile ? (
            <>
              <button type="button" onClick={() => picker.current?.click()} disabled={!!busy}
                onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); void pick(e.dataTransfer.files); }}
                className={`w-full ${drafts.length ? 'py-4' : 'py-9'} rounded-xl border-2 border-dashed text-center transition-colors ${over ? 'border-[#005f61] bg-[#005f61]/5' : 'border-gray-300 hover:bg-gray-50'}`}>
                <Upload className="w-6 h-6 mx-auto mb-2 text-gray-400" />
                <span className="block text-base font-bold text-gray-700">{drafts.length ? '파일 더 넣기' : 'PDF · HTML 파일을 끌어다 놓거나 눌러서 고르세요'}</span>
                {!drafts.length && <span className="block text-sm text-gray-500 mt-1">이름이 같은 HTML과 PDF는 한 자료로 묶여요 · 파일당 {MAX_FILE_MB}MB까지</span>}
              </button>
              <input ref={picker} type="file" multiple accept={ACCEPT_FILES} className="hidden" onChange={(e) => { const l = e.target.files; void pick(l).finally(() => { e.target.value = ''; }); }} />
              {drafts.length > 0 && <p className="text-sm text-gray-600">파일을 읽고 미리 채웠어요. 틀린 곳만 고쳐 주세요.</p>}
              {drafts.map((d, i) => (
                <div key={d.base} className="rounded-xl border border-gray-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {d.files.map((f) => <span key={f.name} title={f.name} className="px-2 py-1 rounded-md bg-gray-100 text-xs font-bold text-gray-600">{extOf(f.name)}</span>)}
                    <span className="flex-1 min-w-0 truncate text-sm text-gray-500">{d.files[0].name}</span>
                    <button type="button" onClick={() => setDrafts((l) => l.filter((_, j) => j !== i))} aria-label={`${d.title} 빼기`} className="w-8 h-8 grid place-items-center rounded-lg text-gray-400 hover:bg-gray-100"><X className="w-4 h-4" /></button>
                  </div>
                  <DraftFields draft={d} onChange={(p) => patch(i, p)} />
                  {d.error && <p className="text-sm text-red-600">{d.error}</p>}
                </div>
              ))}
            </>
          ) : (
            <div className="space-y-3">
              {!(initial && isStoredFile(url)) && <input className={field} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="링크 (Google Drive, Baidu 등)" aria-label="링크" />}
              <DraftFields draft={single} onChange={(p) => setSingle((d) => ({ ...d, ...p }))} />
            </div>
          )}

          <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} /> 학생에게 보이기
          </label>
          {err && <p role="alert" className="text-sm font-medium text-red-600">{err}</p>}
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t border-gray-100">
          <button type="button" onClick={onClose} disabled={!!busy} className="h-10 px-4 rounded-lg text-sm font-semibold text-gray-600 hover:bg-gray-100">취소</button>
          <button type="button" onClick={save} disabled={!!busy} className="h-10 px-5 rounded-lg text-sm font-bold text-white disabled:opacity-60" style={{ backgroundColor: themeColor }}>
            {busy || (initial ? '저장' : byFile && fileCount > 1 ? `파일 ${fileCount}개 올리기` : '올리기')}
          </button>
        </div>
      </div>
    </div>
  );
}

/** 분류 · 제목 · 날짜 · 설명 */
function DraftFields({ draft, onChange }: { draft: Draft; onChange: (p: Partial<Draft>) => void }) {
  const p = draft.place, set = (n: Partial<MaterialPlace>) => onChange({ place: { ...p, ...n } });
  const numbered = p.section === 'TPO' || p.section === 'Test';
  const cell = (label: string, node: React.ReactNode) => <label className="block min-w-0 text-xs font-bold text-gray-600"><span className="block mb-1">{label}</span>{node}</label>;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {cell('탭', <select className={field} value={p.section} onChange={(e) => {
          const section = e.target.value as MaterialSection;
          set(hasSkills(section) ? { section } : { section, skill: null, type: '' });
        }}>{MATERIAL_SECTIONS.map((x) => <option key={x}>{x}</option>)}</select>)}
        {hasSkills(p.section) && cell('영역', <select className={field} value={p.skill ?? ''} onChange={(e) => set({ skill: (e.target.value || null) as MaterialSkill | null, type: '' })}>
          <option value="">전체 영역</option>{MATERIAL_SKILLS.map((x) => <option key={x}>{x}</option>)}</select>)}
        {hasSkills(p.section) && p.skill && cell('유형', <select className={field} value={p.type} onChange={(e) => set({ type: e.target.value })}>
          <option value="">여러 유형</option>{typesOf(p.skill).map((x) => <option key={x}>{x}</option>)}</select>)}
        {cell('주차 · 번호', <input className={field} value={p.unit} onChange={(e) => set({ unit: e.target.value.replace(/\//g, '') })} placeholder={numbered ? 'Week 2 또는 27' : 'Day 3'} />)}
      </div>
      {cell('제목', <input className={field} value={draft.title} onChange={(e) => onChange({ title: e.target.value })} />)}
      {cell('자료 날짜 (기간이면 두 칸 모두)', <span className="flex flex-wrap items-center gap-2">
        <input type="date" className={`${field} !w-40`} value={draft.from} onChange={(e) => onChange({ from: e.target.value })} aria-label="자료 날짜" />
        <span className="text-gray-400">~</span>
        <input type="date" className={`${field} !w-40`} value={draft.to} min={draft.from || undefined} onChange={(e) => onChange({ to: e.target.value })} aria-label="끝 날짜" />
      </span>)}
      {cell('다루는 주제 (검색에 쓰여요)', <input className={field} value={draft.text} onChange={(e) => onChange({ text: e.target.value })} placeholder="예: 쇼핑 습관 · 선물 주고받기" />)}
    </div>
  );
}
