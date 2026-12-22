/** Test 탭: 실제 시험 문제은행. 왼쪽에서 영역 · 유형 · 날짜 · 제목으로 고르고 오른쪽에서 바로 푼다 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, Lock, Moon, PanelLeftClose, PanelLeftOpen, Pencil, Search, Sun, Upload } from 'lucide-react';
import { SECTIONS, type SectionName } from '../review/reviewModel';
import { cachedIndex, loadIndex, shownTitle, TYPES, type BankMeta } from './bankStore';
import { BankPractice } from './BankPractice';
import { BankEdit, BankUpload } from './BankUpload';
import '../review/tpoReview.css';
import './bank.css';

/** ok 만 문제를 열 수 있다. login: 로그인 전, code: 수강 등록이 없거나 끝남 */
export type BankAccess = 'checking' | 'ok' | 'login' | 'code' | 'error';
type Sort = 'date' | 'title';
const VIEW_KEY = 'qbank-view', DONE_KEY = 'qbank-done';
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) || '') as T; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 공간 부족 */ } };

export default function BankPage({ isAdmin, onAdmin, access, accessReason, onUnlock }: { isAdmin: boolean; onAdmin: () => void; access: BankAccess; accessReason?: string; onUnlock: () => void }) {
  const [view] = useState(() => read<{ section?: SectionName; sort?: Sort; folded?: boolean }>(VIEW_KEY, {}));
  const [section, setSection] = useState<SectionName>(view.section && SECTIONS.includes(view.section) ? view.section : 'Speaking');
  const [sort, setSort] = useState<Sort>(view.sort === 'title' ? 'title' : 'date');
  const [type, setType] = useState('');
  const [query, setQuery] = useState('');
  const [sets, setSets] = useState<BankMeta[] | null>(null);
  const [error, setError] = useState('');
  const [current, setCurrent] = useState<{ id: string; at: 'first' | 'last' } | null>(null);
  /** 휴대폰에서 목록과 문제 가운데 무엇을 보일지 */
  const [reading, setReading] = useState(false);
  /** 넓은 화면에서 목록을 접어 문제판을 넓게 쓴다 */
  const [folded, setFolded] = useState(!!view.folded);
  /** 복습 화면과 같은 값을 써서 두 화면의 밝기가 늘 같다 */
  const [dark, setDark] = useState(() => localStorage.getItem('tpo-review-dark') === '1');
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [done, setDone] = useState<Record<string, number>>(() => read(DONE_KEY, {}));
  const [upload, setUpload] = useState(false);
  const [edit, setEdit] = useState<BankMeta | null>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => write(VIEW_KEY, { section, sort, folded }), [section, sort, folded]);
  useEffect(() => { try { localStorage.setItem('tpo-review-dark', dark ? '1' : '0'); } catch { /* 저장 공간 부족 */ } }, [dark]);
  useEffect(() => write(DONE_KEY, done), [done]);

  const wanted = useRef(section); wanted.current = section;
  const refresh = useCallback(async (s: SectionName) => {
    setError('');
    try { const d = await loadIndex(s); if (wanted.current === s) setSets(d); }
    catch { if (wanted.current === s) { setError('목록을 불러오지 못했어요.'); setSets(p => p || []); } }
  }, []);
  useEffect(() => {
    setSets(null);
    cachedIndex(section).then(c => { if (c && wanted.current === section) setSets(p => p || c); });
    void refresh(section);
  }, [section, refresh]);

  const found = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return (sets || []).filter(s => words.every(w => `${s.title} ${s.date} ${s.type}`.toLowerCase().includes(w)));
  }, [sets, query]);
  const shown = useMemo(() => {
    const hit = type ? found.filter(s => s.type === type) : found;
    return sort === 'date' ? hit : [...hit].sort((a, b) => shownTitle(a.title).localeCompare(shownTitle(b.title), 'en', { numeric: true }) || b.date.localeCompare(a.date));
  }, [found, type, sort]);

  /** 시험에 나온 횟수: 적어 둔 값이 없으면 같은 제목이 몇 번 있는지 센다 */
  const seen = useMemo(() => {
    const same = new Map<string, Set<string>>(), key = (s: BankMeta) => `${s.type}|${s.title.toLowerCase().replace(/ \(\d+\)$/, '')}`;
    (sets || []).forEach(s => same.set(key(s), (same.get(key(s)) || new Set()).add(s.date)));
    return (s: BankMeta) => s.seen || same.get(key(s))?.size || 1;
  }, [sets]);

  const groups = useMemo(() => {
    const m = new Map<string, BankMeta[]>();
    for (const s of shown) { const k = sort === 'date' ? s.date : ''; m.set(k, [...(m.get(k) || []), s]); }
    return [...m];
  }, [shown, sort]);

  const at = current ? shown.findIndex(s => s.id === current.id) : -1;
  // 고른 것이 없거나 걸러져서 사라졌으면 맨 위 묶음을 연다
  const active = at >= 0 ? at : 0;
  const set = shown[active];
  const before = useMemo(() => shown.slice(0, active).reduce((n, s) => n + s.count, 0), [shown, active]);
  const total = useMemo(() => shown.reduce((n, s) => n + s.count, 0), [shown]);
  const open = (id: string, where: 'first' | 'last' = 'first') => { setCurrent({ id, at: where }); setReading(true); };
  useEffect(() => { list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' }); }, [set?.id, folded]);

  const isOpen = (date: string, items: BankMeta[]) => toggled[date] ?? (!!query || date === groups[0]?.[0] || (!!current && items.some(s => s.id === current.id)));
  const row = (s: BankMeta) => {
    const n = seen(s), finished = (done[s.id] || 0) >= s.count && s.count > 0;
    return (
      <div className="qb-item" key={s.id}>
        <button type="button" className="qb-open" aria-current={s.id === set?.id} title={isAdmin && shownTitle(s.title) !== s.title ? s.title : undefined} onClick={() => open(s.id)}>
          <span className="qb-name">{shownTitle(s.title)}{!type && <small>{s.type}</small>}</span>
          <span className="qb-side">
            {sort === 'title' && <span>{s.date}</span>}
            {n > 1 && <span>시험 <b>{n}</b>회</span>}
            {done[s.id] > 0 && <span className={finished ? 'ok' : ''}>{finished ? '완료' : `${done[s.id]}/${s.count}`}</span>}
          </span>
        </button>
        {isAdmin && <button type="button" className="qb-pencil" aria-label={`${shownTitle(s.title)} 고치기`} title="고치기" onClick={() => setEdit(s)}><Pencil size={14} /></button>}
      </div>
    );
  };

  return (
    <div className={`tr-root qb${reading ? ' reading' : ''}${folded ? ' folded' : ''}${dark ? ' dark' : ''}`}>
      <div className="qb-top">
        <div className="qb-title">
          <button type="button" className="tr-btn qb-fold" aria-expanded={!folded} onClick={() => setFolded(!folded)}>{folded ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}{folded ? '목록 열기' : '목록 접기'}</button>
          <h1>TOEFL 문제은행</h1>
          <button type="button" className="tr-btn icon" title={dark ? '밝은 화면' : '어두운 화면'} aria-label={dark ? '밝은 화면' : '어두운 화면'} onClick={() => setDark(!dark)}>{dark ? <Sun size={17} /> : <Moon size={17} />}</button>
        </div>
        <div className="qb-sections" role="group" aria-label="영역">
          {SECTIONS.map(s => <button key={s} type="button" aria-pressed={s === section} onClick={() => { if (s === section) return; setSection(s); setType(''); setQuery(''); setCurrent(null); setToggled({}); setReading(false); }}>{s}</button>)}
        </div>
      </div>

      <div className="qb-body">
        <aside className="qb-list" aria-label="문제 목록">
          <div className="qb-filter">
            <label className="qb-search"><Search size={16} /><input type="search" value={query} placeholder="제목 · 날짜 검색" aria-label="제목이나 날짜 검색" onChange={e => { setQuery(e.target.value); setToggled({}); }} /></label>
            <div className="qb-sort" role="group" aria-label="보는 순서">
              <button type="button" aria-pressed={sort === 'date'} onClick={() => setSort('date')}>날짜순</button>
              <button type="button" aria-pressed={sort === 'title'} onClick={() => setSort('title')}>제목순</button>
            </div>
            <div className="qb-types" role="group" aria-label="문제 유형">
              {['', ...TYPES[section]].map(t => (
                <button key={t} type="button" aria-pressed={type === t} onClick={() => { setType(t); setToggled({}); }}>
                  {t || '전체'}{sets && <small>{t ? found.filter(s => s.type === t).length : found.length}</small>}
                </button>
              ))}
            </div>
          </div>
          <div className="qb-scroll" ref={list}>
            {!sets && <p className="qb-empty">목록을 불러오는 중이에요.</p>}
            {error && <p className="qb-empty" role="alert">{error} <button type="button" onClick={() => refresh(section)}>다시 불러오기</button></p>}
            {sets && !error && !shown.length && <p className="qb-empty">{sets.length ? '찾는 문제가 없어요.' : '아직 올린 문제가 없어요.'}</p>}
            {groups.map(([date, items]) => sort === 'title' ? items.map(row) : (
              <section key={date}>
                <button type="button" className="qb-date" aria-expanded={isOpen(date, items)} onClick={() => setToggled({ ...toggled, [date]: !isOpen(date, items) })}><ChevronRight size={14} /><b>{date}</b>{items.length}세트</button>
                {isOpen(date, items) && items.map(row)}
              </section>
            ))}
          </div>
          <div className="qb-foot">
            <span>{shown.length}세트 · {total}문제</span>
            {isAdmin ? <button type="button" className="tr-btn primary" onClick={() => setUpload(true)}><Upload size={15} />자료 올리기</button>
              : <button type="button" className="qb-admin" onClick={onAdmin}><Lock size={13} />관리자</button>}
          </div>
        </aside>

        <main className="qb-main">
          <button type="button" className="tr-btn qb-back" onClick={() => setReading(false)}><ArrowLeft size={16} />목록</button>
          {set && access === 'checking' ? <p className="qb-empty">수강 정보를 확인하는 중이에요.</p>
          : set && access !== 'ok' ? (
            <div className="qb-blank">
              <Lock size={26} />
              <h2>{access === 'error' ? '수강 정보를 확인하지 못했어요' : '수강생만 풀 수 있어요'}</h2>
              <p>{access === 'login' ? '로그인하면 바로 연습할 수 있어요.' : access === 'code' ? accessReason : '인터넷 연결을 확인하고 다시 눌러 주세요.'}</p>
              <button type="button" className="tr-btn primary" onClick={onUnlock}>{access === 'login' ? '로그인' : access === 'code' ? '활성화 코드 넣기' : '다시 확인'}</button>
            </div>
          ) : set ? (
            <BankPractice key={set.id} meta={set} startAt={current?.id === set.id ? current.at : 'first'} before={before} total={total}
              onPrev={active > 0 ? () => open(shown[active - 1].id, 'last') : undefined} onNext={active < shown.length - 1 ? () => open(shown[active + 1].id) : undefined}
              onDone={n => setDone(d => (d[set.id] || 0) === n ? d : { ...d, [set.id]: n })} />
          ) : sets && !error && (
            <div className="qb-blank">
              <h2>{sets.length ? '찾는 문제가 없어요' : `${section} 문제가 아직 없어요`}</h2>
              <p>{sets.length ? '검색어나 유형을 바꿔 보세요.' : '자료를 올리면 왼쪽 목록에 나타나고, 누르면 바로 연습할 수 있어요.'}</p>
              {!sets.length && isAdmin && <button type="button" className="tr-btn primary" onClick={() => setUpload(true)}><Upload size={15} />자료 올리기</button>}
            </div>
          )}
        </main>
      </div>

      {upload && <BankUpload section={section} onClose={() => setUpload(false)} onSaved={first => {
        if (first.section !== section) setSection(first.section); else void refresh(section);
        setType(''); setQuery(''); setToggled({}); setCurrent({ id: first.id, at: 'first' });
      }} />}
      {edit && <BankEdit meta={edit} onClose={() => setEdit(null)} onSaved={m => { setEdit(null); if (m) setCurrent({ id: m.id, at: 'first' }); void refresh(section); }} />}
    </div>
  );
}
