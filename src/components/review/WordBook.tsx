/**
 * 복습 화면의 단어장 — 단어장 · 단어 시험 · PDF.
 * SAT 사이트 복습용의 Vocabulary 창과 같은 기능을 이 화면의 색으로 옮긴 것.
 * 단어와 한글 뜻은 시험 문제에 등록된 것이고, 영영 풀이 · 동의어는 wordExtra.json 에서 가져온다 (새 단어를 등록하면 여기에도 더한다).
 * 틀린 단어는 시험마다 이 브라우저에 저장된다.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, ChevronDown, Download, RotateCcw, Search, Volume2, X } from 'lucide-react';
import type { SectionName } from './reviewModel';
import './wordBook.css';

type Mode = 'k' | 'd' | 's';
interface Entry { word: string; k: string; d: string; s: string }
type Extra = Record<string, { d: string; s: string[] }>;
interface Quiz { list: { w: Entry; mode: Mode; opts: Entry[] }[]; at: number; pick: string | null; score: number; wrong: Entry[] }

const LABEL: Record<Mode, string> = { k: '한글 뜻', d: '영영 풀이', s: '동의어' };
const ASK: Record<Mode, string> = { k: '한글 뜻을 고르세요', d: '영영 풀이를 고르세요', s: '동의어를 고르세요' };
const PAPER = { read: '영어 보고 뜻 쓰기', spell: '뜻 보고 영어 쓰기' };
const COUNTS = [10, 20, 50, 0];
const keyOf = (w: string) => w.toLowerCase();

const shuffle = <T,>(a: T[]): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};
/** 뜻에서 견줄 낱말만 남긴다: "추천하다, 권하다" → [추천, 권] */
const stems = (s: string) => (s.replace(/\([^)]*\)/g, ' ').match(/[가-힣]+/g) || []).map(w => w.replace(/(?<=.)(하다|되다|시키다|스러운|적인|적으로|하는|한|된|의|히|게|다)$/, ''));
const near = (a: string, b: string) => { const y = stems(b); return stems(a).some(x => y.some(z => x === z || (x.length > 1 && z.length > 1 && (x.includes(z) || z.includes(x))))); };
/** 동의어끼리 겹치거나 서로가 동의어인 단어 */
const alike = (a: Entry, b: Entry) => { const set = (w: Entry) => [keyOf(w.word), ...w.s.toLowerCase().split(', ').filter(Boolean)]; const y = set(b); return set(a).some(x => y.includes(x)); };
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

let extraOnce: Promise<Extra> | null = null;
const loadExtra = () => (extraOnce ??= import('./wordExtra.json').then(m => m.default as Extra).catch(() => { extraOnce = null; return {}; }));

function say(word: string) {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(word);
  u.lang = 'en-US'; u.rate = 0.9;
  const v = speechSynthesis.getVoices().find(x => x.lang === 'en-US'); if (v) u.voice = v;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}

interface Props {
  title: string;
  /** 영역별 [단어, 뜻] */
  sets: { name: SectionName; list: [string, string][] }[];
  section: SectionName;
  storageKey: string;
  onClose: () => void;
}

export function WordBook({ title, sets, section, storageKey, onClose }: Props) {
  const [extra, setExtra] = useState<Extra>({});
  const [scope, setScope] = useState<SectionName | 'all'>(section);
  const [view, setView] = useState<'dict' | 'test'>('dict');
  const [show, setShow] = useState<Mode | 'all'>('k');
  const [layout, setLayout] = useState<'list' | 'card'>('list');
  const [hide, setHide] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [onlyWrong, setOnlyWrong] = useState(false);
  const [query, setQuery] = useState('');
  const [wrong, setWrong] = useState<Record<string, number>>(() => { try { return JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch { return {}; } });
  const [mode, setMode] = useState<Mode | 'mix'>('k');
  const [count, setCount] = useState(20);
  const [testWrong, setTestWrong] = useState(false);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [pdf, setPdf] = useState(false);
  const [kind, setKind] = useState<'list' | 'test'>('list');
  const [paper, setPaper] = useState<keyof typeof PAPER>('read');
  const [pdfScope, setPdfScope] = useState<'view' | 'all' | 'wrong'>('view');
  const [random, setRandom] = useState(false);
  const [answers, setAnswers] = useState(true);
  const [hint, setHint] = useState(true);
  const [blocked, setBlocked] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    void loadExtra().then(x => { if (live) setExtra(x); });
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => { live = false; before?.focus?.(); if ('speechSynthesis' in window) speechSynthesis.cancel(); };
  }, []);

  const make = (lists: [string, string][][]) => {
    const seen = new Map<string, Entry>();
    for (const list of lists) for (const [word, k] of list) {
      if (seen.has(keyOf(word))) continue;
      const x = extra[keyOf(word)];
      seen.set(keyOf(word), { word, k, d: x?.d ?? '', s: x?.s.join(', ') ?? '' });
    }
    return [...seen.values()];
  };
  const everything = useMemo(() => make(sets.map(s => s.list)), [sets, extra]);
  const words = useMemo(() => (scope === 'all' ? everything : make(sets.filter(s => s.name === scope).map(s => s.list))), [sets, extra, scope, everything]);
  const wrongWords = words.filter(w => wrong[keyOf(w.word)]);
  const q = query.trim().toLowerCase();
  const shown = words.filter(w => (!onlyWrong || wrong[keyOf(w.word)]) && (!q || [w.word, w.k, w.d, w.s].some(t => t.toLowerCase().includes(q))));
  const cols: Mode[] = show === 'all' ? ['k', 'd', 's'] : [show];

  const saveWrong = (n: Record<string, number>) => { setWrong(n); try { localStorage.setItem(storageKey, JSON.stringify(n)); } catch { /* 저장 공간이 가득 차면 이번 화면에서만 유지 */ } };

  /* ===== 단어 시험 ===== */
  const others = (w: Entry, m: Mode) => {
    const out: Entry[] = [];
    // 같은 범위의 단어를 먼저 쓰고, 모자라면 시험 전체에서 채운다. 뜻이 겹치는 단어는 보기로 쓰지 않는다
    for (const x of [...shuffle(words), ...shuffle(everything)]) {
      if (out.length === 3) break;
      if (!x[m] || [w, ...out].some(y => keyOf(y.word) === keyOf(x.word) || y[m] === x[m] || near(y.k, x.k) || alike(y, x))) continue;
      out.push(x);
    }
    return out;
  };
  const pool = testWrong && wrongWords.length ? wrongWords : words;
  const fits = (m: Mode | 'mix', list = pool) => (m === 'mix' ? list : list.filter(w => w[m]));
  const start = (list: Entry[]) => {
    const made = shuffle(list).map((w, i) => {
      const can = (['k', 'd', 's'] as Mode[]).filter(m => w[m]);
      const m = mode === 'mix' ? can[i % can.length] : w[mode] ? mode : 'k';
      return { w, mode: m, opts: shuffle([w, ...others(w, m)]) };
    }).filter(x => x.opts.length > 1);
    if (made.length) setQuiz({ list: made, at: 0, pick: null, score: 0, wrong: [] });
  };
  const begin = () => { const list = shuffle(fits(mode)); start(count ? list.slice(0, count) : list); };
  const now = quiz && quiz.at < quiz.list.length ? quiz.list[quiz.at] : null;
  const choose = (word: string) => {
    if (!quiz || !now || quiz.pick) return;
    const ok = word === now.w.word;
    setQuiz({ ...quiz, pick: word, score: quiz.score + +ok, wrong: ok ? quiz.wrong : [...quiz.wrong, now.w] });
    if (!ok) saveWrong({ ...wrong, [keyOf(now.w.word)]: (wrong[keyOf(now.w.word)] || 0) + 1 });
  };
  const next = () => quiz && setQuiz({ ...quiz, at: quiz.at + 1, pick: null });

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = e => {
    if (e.key === 'Escape') { onClose(); return; }
    if (!now || !quiz || (e.target as HTMLElement).closest?.('input')) return;
    const o = now.opts[+e.key - 1];
    if (/^[1-4]$/.test(e.key) && o) { e.preventDefault(); choose(o.word); }
    if (e.key === 'Enter' && quiz.pick) { e.preventDefault(); next(); }
  };
  useEffect(() => { const f = (e: KeyboardEvent) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);

  /* ===== PDF ===== */
  const pdfWords = pdfScope === 'view' ? shown : pdfScope === 'wrong' ? wrongWords : words;
  const print = () => {
    let list = random ? shuffle(pdfWords) : pdfWords;
    if (kind === 'test' && count) list = list.slice(0, count);
    if (!list.length) return;
    const head = `${title} · ${scope === 'all' ? '전체' : scope} ${kind === 'list' ? '단어장' : '단어 시험'}`;
    const body = kind === 'list'
      ? `<table><thead><tr><th>#</th><th>단어</th>${cols.map(c => `<th>${LABEL[c]}</th>`).join('')}</tr></thead><tbody>${list.map((w, i) => `<tr><td>${i + 1}</td><td class="w">${esc(w.word)}</td>${cols.map(c => `<td>${hide ? '' : esc(w[c])}</td>`).join('')}</tr>`).join('')}</tbody></table>`
      : `<div class="qs">${list.map((w, i) => `<div class="q"><b>${i + 1}. ${esc(paper === 'read' ? w.word : w.k)}</b>${paper === 'spell' && hint ? ` <small>[${esc(w.word[0])}…]</small>` : ''}<i></i></div>`).join('')}</div>${answers ? `<section><h2>정답</h2><div class="qs">${list.map((w, i) => `<div class="a">${i + 1}. <b>${esc(w.word)}</b> ${esc(w.k)}</div>`).join('')}</div></section>` : ''}`;
    const win = window.open('', '_blank', 'width=960,height=760');
    setBlocked(!win);
    if (!win) return;
    win.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(head)}</title><style>
body{font-family:"Malgun Gothic","Noto Sans KR",sans-serif;color:#1c2b2d;font-size:13px;margin:24px}h1{font-size:20px;margin:0 0 4px}h2{font-size:16px}p{margin:0 0 14px;color:#566a6d}
table{width:100%;border-collapse:collapse}td,th{border:1px solid #cfdadb;padding:6px 8px;text-align:left;vertical-align:top;height:18px}th{background:#e5f2f3}tr{break-inside:avoid}td:first-child{width:28px;color:#566a6d}.w{font-weight:700;width:24%}
.qs{display:grid;grid-template-columns:1fr 1fr;gap:4px 28px}.q{display:flex;align-items:flex-end;gap:8px;margin:7px 0;break-inside:avoid}.q i{flex:1;min-width:70px;border-bottom:1px solid #777}.a{margin:3px 0}small{color:#566a6d}section{break-before:page}@page{size:A4;margin:14mm}@media print{body{margin:0}}
</style></head><body><h1>${esc(head)}</h1><p>${list.length}개${kind === 'test' ? ` · ${PAPER[paper]} · 이름 ____________ 점수 ______` : ''}</p>${body}</body></html>`);
    win.document.close(); win.focus();
    setTimeout(() => win.print(), 300);
  };

  const pills = <T,>(label: string, value: T, set: (v: T) => void, opts: [T, string, boolean?][]) => (
    <div className="wb-row"><span>{label}</span><div className="wb-pills" role="group" aria-label={label}>
      {opts.map(([v, name, off]) => <button key={String(v)} type="button" aria-pressed={value === v} disabled={off} onClick={() => set(v)}>{name}</button>)}
    </div></div>
  );
  const toggle = (label: string, on: boolean, set: (v: boolean) => void) => <button type="button" role="switch" aria-checked={on} className="wb-toggle" onClick={() => set(!on)}><i />{label}</button>;
  const cell = (w: Entry, m: Mode) => {
    const id = `${w.word}|${m}`, masked = hide && !open.has(id) && !!w[m];
    if (!w[m]) return <span className="wb-none">—</span>;
    return hide ? <button type="button" className={masked ? 'masked' : ''} aria-label={masked ? `${w.word} ${LABEL[m]} 보기` : undefined} onClick={() => setOpen(s => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; })}>{w[m]}</button> : <span lang={m === 'k' ? undefined : 'en'}>{w[m]}</span>;
  };
  const name = (w: Entry) => <><button type="button" className="wb-say" title="발음 듣기" aria-label={`${w.word} 발음 듣기`} onClick={() => say(w.word)}><Volume2 size={15} /></button><b lang="en">{w.word}</b>{!!wrong[keyOf(w.word)] && <small>틀림 {wrong[keyOf(w.word)]}</small>}</>;
  const few = (m: Mode | 'mix') => fits(m).length < 1 || (m !== 'k' && m !== 'mix' && everything.filter(w => w[m]).length < 4);

  return (
    <div className="wb-shade" onMouseDown={e => { if (e.target === e.currentTarget && !quiz) onClose(); }}>
      <div className="wb-box" role="dialog" aria-modal="true" aria-label={`${title} 단어장`} tabIndex={-1} ref={box}>
        <header className="wb-head">
          <h2><BookOpen size={19} />{title}</h2>
          <div className="wb-seg" role="tablist">
            <button type="button" role="tab" aria-selected={view === 'dict'} onClick={() => { setView('dict'); setQuiz(null); }}>단어장</button>
            <button type="button" role="tab" aria-selected={view === 'test'} onClick={() => { setView('test'); setPdf(false); }}>단어 시험</button>
          </div>
          <button type="button" className="tr-btn icon" aria-label="닫기" onClick={onClose}><X size={18} /></button>
        </header>

        {!quiz && sets.length > 1 && <div className="wb-scope" role="group" aria-label="영역">
          {[...sets.map(s => s.name), 'all' as const].map(s => <button key={s} type="button" aria-pressed={scope === s} onClick={() => setScope(s)}>{s === 'all' ? '전체' : s}</button>)}
        </div>}

        {view === 'dict' && <>
          <div className="wb-tools">
            <div className="wb-seg" role="group" aria-label="보기">{([['k', '한글 뜻'], ['d', '영영 풀이'], ['s', '동의어'], ['all', '모두']] as const).map(([v, n]) => <button key={v} type="button" aria-pressed={show === v} onClick={() => setShow(v)}>{n}</button>)}</div>
            <div className="wb-seg" role="group" aria-label="모양">{([['list', '목록'], ['card', '카드']] as const).map(([v, n]) => <button key={v} type="button" aria-pressed={layout === v} onClick={() => setLayout(v)}>{n}</button>)}</div>
            {toggle('뜻 가리기', hide, v => { setHide(v); setOpen(new Set()); })}
            {toggle(`틀린 단어만 (${wrongWords.length})`, onlyWrong, setOnlyWrong)}
            <label className="wb-search"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="단어 검색" aria-label="단어 검색" /></label>
            <button type="button" className="tr-btn" aria-expanded={pdf} onClick={() => setPdf(!pdf)}>PDF 만들기<ChevronDown size={15} /></button>
          </div>
          {pdf && <div className="wb-pdf">
            {pills('종류', kind, setKind, [['list', '단어 목록'], ['test', '시험지']])}
            {kind === 'test' && pills('방식', paper, setPaper, [['read', PAPER.read], ['spell', PAPER.spell]])}
            {kind === 'test' && pills('문항 수', count, setCount, COUNTS.map(n => [n, n ? `${n}개` : '전부']))}
            {pills('범위', pdfScope, setPdfScope, [['view', `지금 보이는 단어 ${shown.length}`], ['all', `전체 ${words.length}`], ['wrong', `틀린 단어 ${wrongWords.length}`, !wrongWords.length]])}
            {pills('순서', random, setRandom, [[false, '나온 순서'], [true, '무작위']])}
            <div className="wb-row"><span />{kind === 'test' ? <>{paper === 'spell' && toggle('첫 글자 힌트', hint, setHint)}{toggle('정답지 넣기', answers, setAnswers)}</> : <p>위의 보기 설정대로 나와요. 뜻 가리기를 켜면 빈칸으로 나와요.</p>}
              <button type="button" className="tr-btn primary" disabled={!pdfWords.length} onClick={print}><Download size={16} />PDF 저장 · 인쇄</button></div>
            {blocked && <p role="alert" className="wb-warn">새 창이 막혀서 열지 못했어요. 브라우저에서 팝업을 허용한 다음 다시 눌러 주세요.</p>}
          </div>}
          <p className="wb-count">{shown.length}개 단어{hide ? ' · 가린 칸을 누르면 보여요' : ''}</p>
          <div className="wb-scroll">
            {!shown.length ? <p className="wb-empty">{onlyWrong && !wrongWords.length ? '틀린 단어가 아직 없어요. 단어 시험에서 틀리면 여기에 모여요.' : q ? '찾는 단어가 없어요.' : '등록된 단어가 없어요.'}</p>
              : layout === 'list' ? <table className={`wb-table${cols.length > 1 ? ' all' : ''}`}><thead><tr><th>#</th><th>단어</th>{cols.map(c => <th key={c}>{LABEL[c]}</th>)}</tr></thead>
                <tbody>{shown.map((w, i) => <tr key={w.word}><td>{i + 1}</td><td><div className="wb-word">{name(w)}</div></td>{cols.map(c => <td key={c} className={`c-${c}`}>{cell(w, c)}</td>)}</tr>)}</tbody></table>
              : <div className="wb-cards">{shown.map(w => <article key={w.word}><div className="wb-word">{name(w)}</div>{cols.filter(c => w[c] || cols.length === 1).map(c => <div key={c} className={`c-${c}`}>{cell(w, c)}</div>)}</article>)}</div>}
          </div>
        </>}

        {view === 'test' && !quiz && <div className="wb-setup">
          <h3>단어 시험</h3><p>영어 단어를 보고 알맞은 것을 고르는 4지선다예요. 틀린 단어는 따로 모아 둬요.</p>
          {pills('시험 방식', mode, setMode, (['k', 'd', 's', 'mix'] as const).map(m => [m, m === 'mix' ? '섞어서' : m === 'k' ? LABEL.k : `${LABEL[m]} (${fits(m).length})`, few(m)]))}
          {pills('범위', testWrong && !!wrongWords.length, setTestWrong, [[false, `전체 ${words.length}`], [true, `틀린 단어 ${wrongWords.length}`, !wrongWords.length]])}
          {pills('문항 수', count, setCount, COUNTS.map(n => [n, n ? `${n}개` : '전부']))}
          <button type="button" className="tr-btn primary" disabled={few(mode)} onClick={begin}>시험 시작</button>
          {wrongWords.length > 0 && <button type="button" className="wb-link" onClick={() => { const n = { ...wrong }; wrongWords.forEach(w => delete n[keyOf(w.word)]); saveWrong(n); setTestWrong(false); setOnlyWrong(false); }}>틀린 단어 기록 지우기</button>}
        </div>}

        {quiz && now && <div className="wb-quiz">
          <div className="wb-prog"><span>{quiz.at + 1} / {quiz.list.length}</span><span>맞힌 단어 {quiz.score}</span></div>
          <div className="wb-bar"><i style={{ width: `${(quiz.at / quiz.list.length) * 100}%` }} /></div>
          <div className="wb-ask"><small>{ASK[now.mode]}</small><strong lang="en">{now.w.word}</strong><button type="button" className="wb-say" aria-label="발음 듣기" title="발음 듣기" onClick={() => say(now.w.word)}><Volume2 size={19} /></button></div>
          <div className="wb-opts">{now.opts.map((o, i) => { const ok = o.word === now.w.word; return (
            <button key={o.word} type="button" className={!quiz.pick ? '' : ok ? 'ok' : quiz.pick === o.word ? 'bad' : ''} aria-disabled={!!quiz.pick || undefined} onClick={() => choose(o.word)}><em>{i + 1}</em><span>{o[now.mode]}</span>{quiz.pick && ok && <Check size={18} />}</button>
          ); })}</div>
          <div className="wb-next"><button type="button" className="wb-link" onClick={() => setQuiz(null)}>그만하기</button>
            <span aria-live="polite" className={quiz.pick ? (quiz.pick === now.w.word ? 'ok' : 'bad') : ''}>{!quiz.pick ? '키보드 1–4로 고르고 Enter로 넘어가요' : quiz.pick === now.w.word ? '정답이에요.' : `정답은 “${now.w[now.mode]}”예요.`}</span>
            <button type="button" className="tr-btn primary" disabled={!quiz.pick} onClick={next}>{quiz.at + 1 === quiz.list.length ? '결과 보기' : '다음'}</button></div>
        </div>}

        {quiz && !now && <div className="wb-setup">
          <div className="wb-score">{quiz.score} / {quiz.list.length}</div>
          <p>{quiz.wrong.length ? `틀린 단어 ${quiz.wrong.length}개` : '모두 맞혔어요!'}</p>
          {quiz.wrong.length > 0 && <ul className="wb-miss">{quiz.wrong.map(w => <li key={w.word}><b lang="en">{w.word}</b>{w.k}</li>)}</ul>}
          <div className="tr-row">
            {quiz.wrong.length > 0 && <button type="button" className="tr-btn primary" onClick={() => start(quiz.wrong)}>틀린 단어만 다시</button>}
            <button type="button" className="tr-btn" onClick={() => start(quiz.list.map(x => x.w))}><RotateCcw size={15} />같은 단어로 다시</button>
            <button type="button" className="tr-btn" onClick={() => setQuiz(null)}>시험 설정</button>
          </div>
        </div>}
      </div>
    </div>
  );
}
