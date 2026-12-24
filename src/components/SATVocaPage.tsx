/**
 * 어휘 학습 — 왼쪽에서 DAY 를 고르면 오른쪽에 단어가 바로 나온다.
 * 플래시카드 · 단어 시험 · 시험지(PDF/Word)는 지금 고른 DAY 의 단어로 만든다.
 * 색과 버튼은 복습 화면(tpoReview.css)과 Test 탭(bank.css)의 것을 같이 쓴다.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Check, Download, Layers, Loader2, Minus, PencilLine, Plus, Star, Volume2, X } from 'lucide-react';
import { shuffleArray, type SATWord } from './vocaWordSets';
import { SATVocaTest } from './SATVocaTest';
import type { TPOTest } from './ContentManagement';
import { buildTpoVocab, indexDefinitions, withDefinitions, type DefinitionIndex } from './vocab/tpoVocab';
import { isCore } from './vocab/coreWords';
import { cachedBook, definitionSources, fetchBook, type Book, type BookId } from './vocab/vocabBooks';
import { createPaper, formatDayFileTag, formatDayLabel, type PaperDirection, type PaperMode } from './vocab/vocabPaper';
import './review/tpoReview.css';
import './bank/bank.css';
import './vocab/vocab.css';

const THEME = '#1e6b73';
type Tab = BookId | 'exam';
const TABS: { key: Tab; label: string; short: string; tip: string }[] = [
  { key: 'toefl-easy', label: 'TOEFL 어휘 vol.1', short: 'vol.1', tip: 'TOEFL 필수 어휘' },
  { key: 'toefl-hard', label: 'TOEFL 어휘 vol.2', short: 'vol.2', tip: 'TOEFL 고급 어휘' },
  { key: 'exam', label: '기출단어', short: '기출', tip: 'TPO에 나온 단어를 시험별로 모았어요' },
  { key: 'custom', label: '참고서 영단어', short: '참고서', tip: '참고서에 나온 단어' },
  { key: 'junior', label: '중3+고1 영단어', short: '중고등', tip: '중3+고1 기초 어휘 (vol.5)' },
];
type Format = 'eng_to_kor' | 'kor_to_eng' | 'definition_to_eng';
type TestType = 'multiple' | 'subjective' | 'mixed';
const PAGE = 300;

const synonymsOf = (w: SATWord) => (w.synonyms || '').split(',').map(s => s.trim()).filter(Boolean);

/** "1-3, 7" → [1,2,3,7] */
function parseRange(text: string, ids: number[]): number[] {
  const want = new Set<number>();
  for (const part of text.split(/[,\s]+/)) {
    const m = /^(\d+)(?:[-~](\d+))?$/.exec(part);
    if (!m) continue;
    const a = +m[1], b = +(m[2] || m[1]);
    for (const id of ids) if (id >= Math.min(a, b) && id <= Math.max(a, b)) want.add(id);
  }
  return ids.filter(id => want.has(id));
}

function say(word: string) {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(word);
  u.lang = 'en-US'; u.rate = 0.9;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}

interface SATVocaPageProps {
  tpoTests?: TPOTest[];
  onBack?: () => void;
  onSaveResult?: (result: any) => void;
}

export function SATVocaPage({ tpoTests, onBack, onSaveResult }: SATVocaPageProps) {
  const [tab, setTab] = useState<Tab>('toefl-easy');
  const [books, setBooks] = useState<Partial<Record<BookId, Book>>>({});
  const [failed, setFailed] = useState(false);
  const [index, setIndex] = useState<DefinitionIndex>(new Map());
  const [picked, setPicked] = useState<number[]>([1]);
  const [range, setRange] = useState('');
  const [hide, setHide] = useState(false);
  const [coreOnly, setCoreOnly] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [limit, setLimit] = useState(PAGE);
  const [reading, setReading] = useState(false);
  const [dialog, setDialog] = useState<'test' | 'paper' | null>(null);
  const [run, setRun] = useState<{ type: TestType | 'flashcard'; format: Format; words: SATWord[] } | null>(null);
  const main = useRef<HTMLElement>(null);
  const asked = useRef(false);

  useEffect(() => {
    if (tab === 'exam') return;
    let live = true;
    setFailed(false);
    const c = cachedBook(tab);
    if (c) setBooks(b => ({ ...b, [tab]: c }));
    fetchBook(tab).then(b => { if (live) setBooks(x => ({ ...x, [tab]: b })); })
      .catch(e => { console.error('단어장을 읽지 못했습니다:', e); if (live && !c) setFailed(true); });
    return () => { live = false; };
  }, [tab]);

  // 기출단어는 먼저 보여 주고, 영영풀이는 읽히는 대로 채운다
  useEffect(() => {
    if (tab !== 'exam' || asked.current) return;
    asked.current = true;
    void definitionSources().then(s => setIndex(indexDefinitions(s)));
  }, [tab]);

  const exam = useMemo(() => (tab === 'exam' && tpoTests?.length ? buildTpoVocab(tpoTests) : null), [tab, tpoTests]);
  const book: Book | undefined = useMemo(
    () => (tab === 'exam' ? (exam ? { days: exam.days, words: withDefinitions(exam.words, index) } : undefined) : books[tab]),
    [tab, exam, index, books],
  );
  const days = book?.days ?? [];
  const byDay = useMemo(() => {
    const m = new Map<number, SATWord[]>();
    for (const w of book?.words ?? []) { const l = m.get(w.dayNumber); if (l) l.push(w); else m.set(w.dayNumber, [w]); }
    return m;
  }, [book]);

  const allWords = useMemo(() => {
    const all = picked.flatMap(id => byDay.get(id) ?? []);
    if (tab !== 'exam' || picked.length < 2) return all;
    // 여러 시험에 나온 단어는 한 번만
    const seen = new Set<string>();
    return all.filter(w => { const k = w.english.toLowerCase(); return !seen.has(k) && !!seen.add(k); });
  }, [picked, byDay, tab]);
  // '핵심' 은 기출단어에만 있다
  const core = useMemo(() => (tab === 'exam' ? allWords.filter(w => isCore(w.english)) : []), [allWords, tab]);
  const words = coreOnly && core.length ? core : allWords;
  const hasNotes = words.some(w => w.definition || w.synonyms);

  useEffect(() => { setLimit(PAGE); setOpen(new Set()); main.current?.scrollTo?.({ top: 0 }); }, [picked, tab, coreOnly]);

  const one = picked.length === 1 ? days.find(d => d.id === picked[0]) : undefined;
  const title = one ? one.name : picked.length ? formatDayLabel(picked) : 'DAY를 골라 주세요';
  const paperLabel = one?.note ? `${one.name} · ${one.note}${one.date ? ` · ${one.date}` : ''}` : formatDayLabel(picked);

  const toggle = (id: number) => setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id].sort((a, b) => a - b)));
  const applyRange = () => {
    const got = parseRange(range, days.map(d => d.id));
    if (got.length) { setPicked(got); setReading(true); }
  };

  if (run) {
    return (
      <SATVocaTest
        testInfo={{
          type: 'sat_vocabulary', testType: run.type, words: run.words, totalQuestions: run.words.length, themeColor: THEME,
          questionFormat: run.format, subjectiveFormat: run.format === 'definition_to_eng' ? 'definition_to_eng' : 'kor_to_eng',
          optionPool: allWords, dayLabel: paperLabel,
        }}
        onExit={() => setRun(null)}
        onSaveResult={onSaveResult}
      />
    );
  }

  const cell = (key: string, text: string, lang?: string) => {
    if (!text) return null;
    if (!hide) return <span lang={lang}>{text}</span>;
    const masked = !open.has(key);
    return (
      <button type="button" lang={lang} className={masked ? 'vp-mask' : 'vp-open'} aria-label={masked ? '뜻 보기' : undefined}
        onClick={() => setOpen(s => { const n = new Set(s); if (!n.delete(key)) n.add(key); return n; })}>{text}</button>
    );
  };

  let month = '';
  return (
    <div className={`tr-root qb vp${reading ? ' reading' : ''}`}>
      <div className="qb-top">
        <div className="qb-title">
          {onBack && <button type="button" className="tr-btn" onClick={onBack}><ArrowLeft size={16} />유형</button>}
          <h1>어휘 학습</h1>
        </div>
        <div className="qb-sections" role="group" aria-label="단어장">
          {TABS.map(t => (
            <button key={t.key} type="button" aria-pressed={tab === t.key} aria-label={t.label}
              onClick={() => { if (t.key === tab) return; setTab(t.key); setPicked([1]); setRange(''); setReading(false); }}>
              <span className="vp-long">{t.label}</span><span className="vp-short">{t.short}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="qb-body">
        <aside className="qb-list" aria-label="DAY 목록">
          <div className="qb-filter">
            <p className="vp-tip">{TABS.find(t => t.key === tab)!.tip}</p>
            <form className="qb-search vp-range" onSubmit={e => { e.preventDefault(); applyRange(); }}>
              <input value={range} onChange={e => setRange(e.target.value)} placeholder="DAY 범위  예) 1-5, 8" aria-label="DAY 범위" />
              <button type="submit" disabled={!parseRange(range, days.map(d => d.id)).length}>선택</button>
            </form>
          </div>
          <div className="qb-scroll">
            {!book && <p className="qb-empty">{failed ? '단어를 불러오지 못했어요. 새로고침해 주세요.' : '단어를 불러오는 중이에요.'}</p>}
            {days.map(d => {
              const head = d.month && d.month !== month ? (month = d.month) : '';
              const on = picked.includes(d.id), n = byDay.get(d.id)?.length ?? 0;
              return (
                <div key={d.id}>
                  {head && <h3 className="vp-month">{head}</h3>}
                  <div className={`vp-day${on ? ' on' : ''}`}>
                    <button type="button" role="checkbox" aria-checked={on} aria-label={`${d.name} 함께 고르기`} title="여러 DAY 함께 고르기" className="vp-check" onClick={() => toggle(d.id)}><i>{on && <Check size={13} strokeWidth={3} />}</i></button>
                    <button type="button" className="vp-open-day" aria-current={on || undefined} onClick={() => { setPicked([d.id]); setReading(true); }}>
                      <b>{d.name}</b>{d.note && <span>{d.note}{d.date && ` · ${d.date}`}</span>}<em>{n}</em>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="qb-foot">
            <span>{picked.length}개 DAY 선택</span>
            <span className="vp-foot">
              <button type="button" className="qb-admin" disabled={!days.length} onClick={() => setPicked(picked.length === days.length ? [] : days.map(d => d.id))}>{picked.length === days.length && days.length ? '선택 해제' : '전체 선택'}</button>
              <button type="button" className="tr-btn primary vp-go" disabled={!picked.length} onClick={() => setReading(true)}>단어 보기</button>
            </span>
          </div>
        </aside>

        <main className="qb-main" ref={main}>
          <button type="button" className="tr-btn qb-back" onClick={() => setReading(false)}><ArrowLeft size={16} />DAY 목록</button>
          <div className="vp-head">
            <div className="vp-name">
              <h2>{title}</h2>
              {one?.note && <span className="tr-tag">{one.note}{one.date && ` · ${one.date}`}</span>}
              {!!words.length && <span className="vp-n">{words.length.toLocaleString()}단어</span>}
            </div>
            <div className="tr-row">
              {core.length > 0 && <button type="button" className="tr-btn" aria-pressed={coreOnly} title="중상위 토플 단어만 보기" onClick={() => setCoreOnly(!coreOnly)}><Star size={15} />핵심 {core.length.toLocaleString()}</button>}
              <button type="button" className="tr-btn" aria-pressed={hide} disabled={!words.length} onClick={() => { setHide(!hide); setOpen(new Set()); }}>뜻 가리기</button>
              <button type="button" className="tr-btn" disabled={!words.length} onClick={() => setRun({ type: 'flashcard', format: 'eng_to_kor', words })}><Layers size={16} />플래시카드</button>
              <button type="button" className="tr-btn" disabled={!words.length} onClick={() => setDialog('paper')}><Download size={16} />시험지</button>
              <button type="button" className="tr-btn primary" disabled={!words.length} onClick={() => setDialog('test')}><PencilLine size={16} />단어 시험</button>
            </div>
          </div>
          {!words.length ? <p className="qb-empty vp-blank">{!book ? '단어를 불러오는 중이에요.' : picked.length ? '이 DAY에는 아직 단어가 없어요.' : '왼쪽에서 DAY를 고르면 단어가 나와요.'}</p> : (
            <>
              <div className={`vp-words${hasNotes ? '' : ' plain'}`}>
                {words.slice(0, limit).map((w, i) => (
                  <div className="vp-word" key={`${(w as any).dayNumber}|${w.english}|${i}`}>
                    <span className="vp-i">{i + 1}</span>
                    <div className="vp-en"><b lang="en">{w.english}</b><button type="button" title="발음 듣기" aria-label={`${w.english} 발음 듣기`} onClick={() => say(w.english)}><Volume2 size={15} /></button></div>
                    <div className="vp-ko">{cell(`k${i}`, w.korean)}{w.chinese && <small>{cell(`c${i}`, w.chinese, 'zh')}</small>}</div>
                    {hasNotes && <div className="vp-note">{cell(`d${i}`, w.definition, 'en')}{w.synonyms && <small>{cell(`s${i}`, `= ${synonymsOf(w).join(', ')}`, 'en')}</small>}</div>}
                  </div>
                ))}
              </div>
              {words.length > limit && <button type="button" className="tr-btn vp-more" onClick={() => setLimit(limit + PAGE)}>더 보기 ({(words.length - limit).toLocaleString()}개 남음)</button>}
            </>
          )}
        </main>
      </div>

      {dialog && (
        <SetupDialog kind={dialog} words={allWords} core={core} coreFirst={coreOnly} title={title} onClose={() => setDialog(null)}
          onTest={(type, format, list) => { setDialog(null); setRun({ type, format, words: list }); }}
          onPaper={async (list, direction, file, mode) => {
            const paper = createPaper(list, paperLabel, formatDayFileTag(picked));
            await (file === 'pdf' ? paper.generatePdfDocument : paper.generateWordDocument)(mode, direction);
          }} />
      )}
    </div>
  );
}

const FORMATS: [Format, string][] = [['eng_to_kor', '영어 → 한글'], ['kor_to_eng', '한글 → 영어'], ['definition_to_eng', '영영풀이 → 영어']];
const PAPERS: [PaperDirection, string][] = [['eng_to_kor', '영어 → 한글'], ['kor_to_eng', '한글 → 영어'], ['eng_only', '영어 → 영영풀이']];
const TYPES: [TestType, string][] = [['multiple', '객관식'], ['subjective', '주관식'], ['mixed', '섞어서']];

function SetupDialog({ kind, words: all, core, coreFirst, title, onClose, onTest, onPaper }: {
  kind: 'test' | 'paper'; words: SATWord[]; core: SATWord[]; coreFirst: boolean; title: string; onClose: () => void;
  onTest: (type: TestType, format: Format, list: SATWord[]) => void;
  onPaper: (list: SATWord[], direction: PaperDirection, file: 'pdf' | 'word', mode: PaperMode) => Promise<void>;
}) {
  const [coreOnly, setCoreOnly] = useState(coreFirst && core.length > 0);
  const words = coreOnly ? core : all;
  const [type, setType] = useState<TestType>('multiple');
  const [format, setFormat] = useState<Format>('eng_to_kor');
  const [direction, setDirection] = useState<PaperDirection>('eng_to_kor');
  const [file, setFile] = useState<'pdf' | 'word'>('pdf');
  const [count, setCount] = useState(Math.min(kind === 'test' ? 20 : 60, words.length));
  const [synonyms, setSynonyms] = useState(0);
  const [random, setRandom] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', f);
    return () => { window.removeEventListener('keydown', f); before?.focus?.(); };
  }, []);

  const defined = useMemo(() => words.filter(w => w.definition), [words]);
  const byDefinition = kind === 'test' ? type !== 'mixed' && format === 'definition_to_eng' : direction === 'eng_only';
  const pool = byDefinition ? defined : words;
  const synonymPool = useMemo<SATWord[]>(() => {
    const seen = new Set(pool.map(w => w.english.toLowerCase()));
    return pool.flatMap(w => synonymsOf(w).filter(s => !seen.has(s.toLowerCase()) && !!seen.add(s.toLowerCase()))
      .map(s => ({ english: s, korean: w.korean, definition: w.definition, synonyms: w.synonyms, isSynonym: true, parentWord: w.english })));
  }, [pool]);
  const n = Math.min(count, pool.length), m = Math.min(synonyms, synonymPool.length), total = n + m;

  const take = (list: SATWord[], size: number) => (random ? shuffleArray(list) : list).slice(0, size);
  const list = () => [...take(pool, n), ...take(synonymPool, m)];
  const chooseType = (t: TestType) => { setType(t); if (t === 'subjective' && format === 'eng_to_kor') setFormat('kor_to_eng'); };
  const print = async (mode: PaperMode) => {
    setBusy(true); setError('');
    try { await onPaper(list(), direction, file, mode); } catch (e) { console.error('시험지 만들기 실패:', e); setError('시험지를 만들지 못했어요. 다시 눌러 주세요.'); } finally { setBusy(false); }
  };

  const pills = <T extends string | boolean>(label: string, value: T, set: (v: T & {}) => void, opts: [T & {}, string, boolean?][]) => (
    <div className="vp-row"><span>{label}</span><div className="qb-types" role="group" aria-label={label}>
      {opts.map(([v, name, off]) => <button key={String(v)} type="button" aria-pressed={value === v} disabled={off} onClick={() => set(v)}>{name}</button>)}
    </div></div>
  );
  const amount = (label: string, value: number, max: number, set: (v: number) => void, quick: number[], extra?: { on: boolean; el: ReactNode; whole: number; setWhole: () => void }) => (
    <div className="vp-row"><span>{label}</span><div className="vp-amount">
      <div className="vp-step">
        <button type="button" aria-label={`${label} 줄이기`} disabled={value <= 0} onClick={() => set(Math.max(0, value - 1))}><Minus size={15} /></button>
        <input inputMode="numeric" value={value} aria-label={`${label} 문제 수`} onFocus={e => e.target.select()} onChange={e => set(Math.min(max, parseInt(e.target.value.replace(/\D/g, '')) || 0))} />
        <button type="button" aria-label={`${label} 늘리기`} disabled={value >= max} onClick={() => set(Math.min(max, value + 1))}><Plus size={15} /></button>
      </div>
      {quick.filter(q => q < max).map(q => <button key={q} type="button" className="vp-quick" aria-pressed={value === q} onClick={() => set(q)}>{q || '없음'}</button>)}
      {extra?.el}
      <button type="button" className="vp-quick" aria-pressed={!extra?.on && value === max} onClick={extra?.setWhole ?? (() => set(max))}>전체 {(extra?.whole ?? max).toLocaleString()}</button>
    </div></div>
  );

  return (
    <div className="vp-shade" onMouseDown={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="vp-box" role="dialog" aria-modal="true" aria-label={kind === 'test' ? '단어 시험' : '시험지'} tabIndex={-1} ref={box}>
        <header><div><h2>{kind === 'test' ? '단어 시험' : '시험지 만들기'}</h2><p>{title} · {words.length.toLocaleString()}단어</p></div>
          <button type="button" className="tr-btn icon" aria-label="닫기" onClick={onClose}><X size={18} /></button></header>
        <div className="vp-form">
          {kind === 'test' ? <>
            {pills('시험 유형', type, chooseType, TYPES)}
            {type === 'mixed' ? <p className="vp-help">한글 뜻을 보고 영어를 맞혀요. 앞 절반은 고르기, 뒤 절반은 직접 쓰기예요.</p>
              : pills('문제 형식', format, setFormat, FORMATS.filter(([f]) => type === 'multiple' || f !== 'eng_to_kor').map(([f, name]) => [f, name, f === 'definition_to_eng' && defined.length < 4]))}
          </> : <>
            {pills('시험 방향', direction, setDirection, PAPERS.map(([d, name]) => [d, name, d === 'eng_only' && !defined.length]))}
            {pills('파일', file, setFile, [['pdf', 'PDF'], ['word', 'Word']])}
          </>}
          {amount('표제어', n, pool.length, setCount, [20, 30, 60], core.length ? {
            on: coreOnly,
            // 누르면 핵심 단어 전부, 이어서 20 · 30 을 누르면 핵심 안에서 그만큼만, 다시 누르면 해제
            el: <button type="button" className="vp-quick" aria-pressed={coreOnly} title="중상위 토플 단어만" onClick={() => { setCoreOnly(!coreOnly); setCount(coreOnly ? Math.min(20, all.length) : core.length); }}><Star size={13} />핵심 {core.length.toLocaleString()}</button>,
            whole: all.length, setWhole: () => { setCoreOnly(false); setCount(all.length); },
          } : undefined)}
          {coreOnly && <p className="vp-help">쉬운 단어를 빼고 중상위 토플 단어에서만 나와요.</p>}
          {synonymPool.length > 0 && amount('동의어', m, synonymPool.length, setSynonyms, [0, 10, 20])}
          {pills('순서', random, setRandom, [[false, '나온 순서'], [true, '무작위']])}
          {byDefinition && defined.length < words.length && <p className="vp-help">영영풀이가 있는 {defined.length.toLocaleString()}단어에서 나와요.</p>}
          {error && <p className="vp-help bad" role="alert">{error}</p>}
        </div>
        <footer>
          <b>총 {total.toLocaleString()}문제</b>
          {kind === 'test'
            ? <button type="button" className="tr-btn primary" disabled={!total} onClick={() => onTest(type, format, list())}>시험 시작</button>
            : <div className="tr-row">
              {busy && <Loader2 size={18} className="vp-spin" aria-label="만드는 중" />}
              <button type="button" className="tr-btn" disabled={!total || busy} onClick={() => print('answer')}>답안지</button>
              <button type="button" className="tr-btn" disabled={!total || busy} onClick={() => print('both')}>둘 다</button>
              <button type="button" className="tr-btn primary" disabled={!total || busy} onClick={() => print('test')}>시험지 받기</button>
            </div>}
        </footer>
      </div>
    </div>
  );
}
