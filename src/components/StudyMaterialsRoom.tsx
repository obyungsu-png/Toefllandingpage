/**
 * StudyMaterialsRoom.tsx — 자료방 (Board → Materials 탭)
 * -----------------------------------------------------------------------------
 * 왼쪽: TPO / Test / Training / Vocabulary / 기타 → 영역(Writing, Speaking …)
 * 오른쪽: 고른 분류의 자료를 시험 번호별로 묶어 표시. HTML 은 바로 열기 + 다운로드.
 * 관리자(isAdmin)는 고른 분류에 파일을 여러 개 한꺼번에 올리거나 링크를 추가한다.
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
  fetchFile, fetchHtmlText, formatPlace, guessUnit, hasSkills, isHtmlUrl, isStoredFile,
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

type Picked = { section: MaterialSection | null; skill: MaterialSkill | null };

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

const field = 'w-full h-10 px-3 rounded-lg border border-gray-200 bg-white text-sm text-gray-800 outline-none focus:border-[#005f61]';

export function StudyMaterialsRoom({ themeColor = '#005f61', isAdmin = false, onAdmin }: StudyMaterialsRoomProps) {
  const [rows, setRows] = useState<StudyMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [picked, setPicked] = useState<Picked>({ section: null, skill: null });
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<{ editing: StudyMaterial | null } | null>(null);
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

  const items = useMemo(() => rows.map((m) => ({ m, place: parsePlace(m.category) })), [rows]);
  const count = (section: MaterialSection | null, skill: MaterialSkill | null = null) =>
    items.filter(({ place }) => (!section || place.section === section) && (!skill || place.skill === skill)).length;

  // 시험 번호별 묶음 (번호 큰 순, 번호 없는 공통 자료는 맨 뒤)
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<string, { place: MaterialPlace; list: StudyMaterial[] }>();
    for (const { m, place } of items) {
      if (picked.section && place.section !== picked.section) continue;
      if (picked.skill && place.skill !== picked.skill) continue;
      if (q && !`${m.title} ${m.description || ''} ${dateLabel(m).text} ${unitLabel(place)}`.toLowerCase().includes(q)) continue;
      const key = `${place.section}|${place.unit}`;
      if (!map.has(key)) map.set(key, { place, list: [] });
      map.get(key)!.list.push(m);
    }
    for (const g of map.values()) g.list.sort((a, b) => sortKey(b).localeCompare(sortKey(a)) || (b.created_at || '').localeCompare(a.created_at || ''));
    return [...map.values()].sort((a, b) => {
      const s = MATERIAL_SECTIONS.indexOf(a.place.section) - MATERIAL_SECTIONS.indexOf(b.place.section);
      if (s) return s;
      if (!a.place.unit || !b.place.unit) return a.place.unit ? -1 : b.place.unit ? 1 : 0;
      return b.place.unit.localeCompare(a.place.unit, 'ko', { numeric: true });
    });
  }, [items, picked, query]);

  const handleDelete = async (m: StudyMaterial) => {
    if (!confirm(`"${m.title}" 자료를 삭제하시겠어요? 되돌릴 수 없어요.`)) return;
    const r = await deleteMaterial(m.id);
    if (!r.ok) { alert('삭제 실패: ' + (r.reason || '')); return; }
    setRefreshKey((k) => k + 1);
  };

  const handleDownload = async (m: StudyMaterial) => {
    try {
      const blob = await fetchFile(m.download_url);
      const ext = (m.download_url.split(/[?#]/)[0].match(/\.[a-z0-9]+$/i) || [''])[0];
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = m.title.replace(/[\\/:*?"<>|]/g, '_') + ext;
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
              <div key={`${place.section}|${place.unit}`}>
                <h4 className="text-sm md:text-base font-bold text-gray-500 mb-2">
                  {picked.section || (place.unit && unitLabel(place).startsWith(place.section)) ? unitLabel(place) : `${place.section} · ${unitLabel(place)}`}
                </h4>
                <ul className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
                  {list.map((m) => {
                    const html = isHtmlUrl(m.download_url) && isStoredFile(m.download_url);
                    const stored = isStoredFile(m.download_url);
                    const skill = parsePlace(m.category).skill;
                    const Icon = html ? FileCode2 : stored ? FileText : Link2;
                    const when = dateLabel(m);
                    const note = splitMaterialDate(m.description).text;
                    return (
                      <li key={m.id} className={`flex flex-wrap sm:flex-nowrap items-center gap-3 md:gap-4 px-4 md:px-5 py-3 md:py-4 ${m.is_visible ? '' : 'opacity-60'}`}>
                        <Icon className="w-5 h-5 md:w-6 md:h-6 shrink-0" style={{ color: skill ? SKILL_COLOR[skill] : '#6b7280' }} />
                        <div className="flex-1 min-w-[60%] sm:min-w-0">
                          <p className="text-sm md:text-lg font-semibold text-gray-900 break-words">{m.title}</p>
                          <p className="text-xs md:text-sm text-gray-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                            {skill && <span className="font-semibold" style={{ color: SKILL_COLOR[skill] }}>{skill}</span>}
                            <span className="inline-flex items-center gap-1 tabular-nums" title={when.uploaded ? '올린 날' : '자료 날짜'}>
                              <CalendarDays className="w-3 h-3" />{when.text}{when.uploaded && ' 올림'}
                            </span>
                            {note && <span className="break-words">{note}</span>}
                            {!m.is_visible && <span className="inline-flex items-center gap-1"><EyeOff className="w-3 h-3" />학생에게 안 보임</span>}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 ml-auto">
                          {html && (
                            <button type="button" onClick={() => setPlaying(m)} className="h-9 md:h-10 px-3 md:px-4 inline-flex items-center gap-1.5 rounded-lg text-xs md:text-sm font-bold text-white" style={{ backgroundColor: themeColor }}>
                              <Play className="w-3.5 h-3.5" /> 열기
                            </button>
                          )}
                          {stored ? (
                            <button type="button" onClick={() => handleDownload(m)} className="h-9 md:h-10 px-3 md:px-4 inline-flex items-center gap-1.5 rounded-lg text-xs md:text-sm font-bold text-gray-700 border border-gray-200 hover:bg-gray-50">
                              <Download className="w-3.5 h-3.5" /> 다운로드
                            </button>
                          ) : (
                            <a href={safeHref(m.download_url)} target="_blank" rel="noopener noreferrer" className="h-9 md:h-10 px-3 md:px-4 inline-flex items-center gap-1.5 rounded-lg text-xs md:text-sm font-bold text-gray-700 border border-gray-200 hover:bg-gray-50">
                              <ExternalLink className="w-3.5 h-3.5" /> {m.link_label || '링크 열기'}
                            </a>
                          )}
                          {isAdmin && (
                            <>
                              <button type="button" onClick={() => setForm({ editing: m })} title="편집" aria-label={`${m.title} 편집`} className="w-9 h-9 grid place-items-center rounded-lg text-gray-500 hover:bg-gray-100"><Pencil className="w-4 h-4" /></button>
                              <button type="button" onClick={() => handleDelete(m)} title="삭제" aria-label={`${m.title} 삭제`} className="w-9 h-9 grid place-items-center rounded-lg text-red-500 hover:bg-red-50"><Trash2 className="w-4 h-4" /></button>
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
interface Pending { file: File; title: string; unit: string; error?: string }

function MaterialForm({ initial, picked, themeColor, onClose, onSaved, onPartial }: {
  initial: StudyMaterial | null;
  picked: Picked;
  themeColor: string;
  onClose: () => void;
  onSaved: (place: MaterialPlace) => void;
  onPartial: () => void;
}) {
  const start = initial ? parsePlace(initial.category) : null;
  const [section, setSection] = useState<MaterialSection>(start?.section ?? picked.section ?? 'Test');
  const [skill, setSkill] = useState<MaterialSkill | null>(start ? start.skill : picked.skill ?? 'Writing');
  const [unit, setUnit] = useState(start?.unit ?? '');
  const [mode, setMode] = useState<'file' | 'link'>('file');
  const [files, setFiles] = useState<Pending[]>([]);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [url, setUrl] = useState(initial?.download_url ?? '');
  const startDate = splitMaterialDate(initial?.description ?? null);
  const [description, setDescription] = useState(startDate.text);
  // 자료 날짜 — 새로 올릴 때는 오늘, 편집할 때는 저장된 날짜 (예전 자료는 비어 있음)
  const [dateFrom, setDateFrom] = useState(initial ? startDate.from : todayIso());
  const [dateTo, setDateTo] = useState(startDate.to);
  const [visible, setVisible] = useState(initial?.is_visible ?? true);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const numbered = section === 'TPO' || section === 'Test';
  const place = (u: string): MaterialPlace => ({ section, skill: hasSkills(section) ? skill : null, unit: u });

  const pick = (list: FileList | null) => {
    if (!list) return;
    const next = [...list].map((file) => ({ file, title: file.name.replace(/\.[^.]+$/, ''), unit: guessUnit(file.name) }));
    setFiles((p) => [...p, ...next]);
    setErr('');
  };
  const patch = (i: number, p: Partial<Pending>) => setFiles((l) => l.map((f, j) => (j === i ? { ...f, ...p } : f)));

  const save = async () => {
    setErr('');
    if (dateTo && !dateFrom) { setErr('끝 날짜만 넣을 수는 없어요. 자료 날짜를 먼저 골라 주세요.'); return; }
    if (dateFrom && dateTo && dateTo < dateFrom) { setErr('끝 날짜가 자료 날짜보다 빨라요.'); return; }
    const common = { description: joinMaterialDate(dateFrom, dateTo, description), is_visible: visible };
    const { data } = await supabase.auth.getSession();
    if (!data.session) { setErr('자료를 저장하려면 먼저 사이트에 로그인해 주세요.'); return; }

    if (initial || mode === 'link') {
      if (!title.trim() || !url.trim()) { setErr('제목과 링크를 입력해 주세요.'); return; }
      setBusy('저장 중…');
      const p = place(unit);
      const payload = { ...common, title: title.trim(), download_url: isStoredFile(url) ? url.trim() : safeHref(url), category: formatPlace(p) };
      const r = initial ? await updateMaterial(initial.id, payload) : await addMaterial({ ...payload, link_label: '링크 열기' });
      setBusy('');
      if (!r.ok) { setErr('저장 실패: ' + (r.reason || '')); return; }
      onSaved(p);
      return;
    }

    if (!files.length) { setErr('올릴 파일을 골라 주세요.'); return; }
    const failed: Pending[] = [];
    let last = place(unit);
    for (const [i, f] of files.entries()) {
      setBusy(`올리는 중… ${i + 1}/${files.length}`);
      try {
        const link = await uploadMaterialFile(f.file);
        last = place(f.unit || unit);
        const r = await addMaterial({ ...common, title: f.title.trim() || f.file.name, download_url: link, category: formatPlace(last) });
        if (!r.ok) throw new Error(r.reason || '목록에 저장하지 못했어요');
      } catch (e: any) {
        failed.push({ ...f, error: e?.message || '업로드 실패' });
      }
    }
    setBusy('');
    if (failed.length) {
      if (failed.length < files.length) onPartial();
      setFiles(failed);
      setErr(`${files.length - failed.length}개는 올렸고, ${failed.length}개는 실패했어요. 다시 누르면 실패한 것만 올려요.`);
      return;
    }
    onSaved(last);
  };

  const choice = (label: string, active: boolean, onClick: () => void) => (
    <button key={label} type="button" onClick={onClick} aria-pressed={active}
      className={`h-9 px-3 rounded-lg text-sm font-semibold border transition-colors ${active ? 'text-white border-transparent' : 'text-gray-600 border-gray-200 hover:bg-gray-50'}`}
      style={active ? { backgroundColor: themeColor } : undefined}>{label}</button>
  );
  const unitPlaceholder = numbered ? '번호 (예: 27)' : '단원 (예: Day 3)';

  return (
    <div className="fixed inset-0 z-[110] bg-black/50 flex items-center justify-center p-3 md:p-6">
      <div role="dialog" aria-modal="true" aria-label={initial ? '자료 편집' : '자료 올리기'} className="bg-white rounded-2xl shadow-xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="text-base font-bold text-gray-900">{initial ? '자료 편집' : '자료 올리기'}</h3>
          <button type="button" onClick={onClose} disabled={!!busy} aria-label="닫기" className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"><X className="w-5 h-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-bold text-gray-600">어디에 올릴까요?</p>
            <div className="flex flex-wrap gap-1.5">{MATERIAL_SECTIONS.map((s) => choice(s, section === s, () => setSection(s)))}</div>
            {hasSkills(section) && <div className="flex flex-wrap gap-1.5">{MATERIAL_SKILLS.map((k) => choice(k, skill === k, () => setSkill(skill === k ? null : k)))}</div>}
            <input className={field} value={unit} onChange={(e) => setUnit(e.target.value.replace(/\//g, ''))} aria-label={numbered ? '시험 번호' : '단원'}
              placeholder={`${unitPlaceholder} — 비우면 공통 자료`} />
          </div>

          {!initial && (
            <div className="flex gap-1.5">
              {choice('파일', mode === 'file', () => setMode('file'))}
              {choice('링크', mode === 'link', () => setMode('link'))}
            </div>
          )}

          {!initial && mode === 'file' ? (
            <div className="space-y-2">
              <button type="button" onClick={() => picker.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files); }}
                className={`w-full py-7 rounded-xl border-2 border-dashed text-center transition-colors ${over ? 'border-[#005f61] bg-[#005f61]/5' : 'border-gray-300 hover:bg-gray-50'}`}>
                <Upload className="w-6 h-6 mx-auto mb-2 text-gray-400" />
                <span className="block text-sm font-bold text-gray-700">HTML 파일을 끌어다 놓거나 눌러서 고르세요</span>
                <span className="block text-xs text-gray-500 mt-1">여러 개 가능 · PDF, DOCX, MP3, 이미지, ZIP도 가능 · 파일당 {MAX_FILE_MB}MB까지</span>
              </button>
              <input ref={picker} type="file" multiple accept={ACCEPT_FILES} className="hidden" onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
              {files.map((f, i) => (
                <div key={i}>
                  <div className="flex items-center gap-2">
                    <input className={field} value={f.title} onChange={(e) => patch(i, { title: e.target.value })} aria-label="자료 제목" />
                    <input className={`${field} !w-28 shrink-0`} value={f.unit} onChange={(e) => patch(i, { unit: e.target.value.replace(/\//g, '') })} placeholder={unit || (numbered ? '번호' : '단원')} aria-label="이 파일의 번호" />
                    <button type="button" onClick={() => setFiles((l) => l.filter((_, j) => j !== i))} aria-label={`${f.title} 빼기`} className="w-9 h-9 shrink-0 grid place-items-center rounded-lg text-gray-400 hover:bg-gray-100"><X className="w-4 h-4" /></button>
                  </div>
                  {f.error && <p className="text-xs text-red-600 mt-1">{f.error}</p>}
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="제목" aria-label="제목" />
              {!(initial && isStoredFile(url)) && <input className={field} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="링크 (Google Drive, Baidu 등)" aria-label="링크" />}
            </div>
          )}

          <div className="space-y-2">
            <p className="text-xs font-bold text-gray-600">자료 날짜 <span className="font-normal text-gray-400">— 언제 자료인지 목록에 함께 보여요</span></p>
            <div className="flex flex-wrap items-center gap-2">
              <input type="date" className={`${field} !w-44`} value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} aria-label="자료 날짜" />
              <span className="text-sm text-gray-400">~</span>
              <input type="date" className={`${field} !w-44`} value={dateTo} min={dateFrom || undefined} onChange={(e) => setDateTo(e.target.value)} aria-label="끝 날짜 (기간 자료일 때)" />
              {dateTo && <button type="button" onClick={() => setDateTo('')} className="text-xs text-gray-500 hover:underline">끝 날짜 지우기</button>}
            </div>
            <p className="text-[11px] text-gray-400">하루짜리 자료는 앞칸만, 기간 자료(예: 기출 2월 4일 ~ 10월 14일)는 두 칸 모두 넣으세요.</p>
          </div>
          <input className={field} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="설명 (선택)" aria-label="설명" />
          <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} /> 학생에게 보이기
          </label>
          {err && <p role="alert" className="text-sm font-medium text-red-600">{err}</p>}
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t border-gray-100">
          <button type="button" onClick={onClose} disabled={!!busy} className="h-10 px-4 rounded-lg text-sm font-semibold text-gray-600 hover:bg-gray-100">취소</button>
          <button type="button" onClick={save} disabled={!!busy} className="h-10 px-5 rounded-lg text-sm font-bold text-white disabled:opacity-60" style={{ backgroundColor: themeColor }}>
            {busy || (initial ? '저장' : mode === 'file' && files.length > 1 ? `${files.length}개 올리기` : '올리기')}
          </button>
        </div>
      </div>
    </div>
  );
}
