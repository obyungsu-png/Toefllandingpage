/**
 * 단어 시험 · 시험지 설정 창. 어휘 학습(SATVocaPage)과 복습 단어장(WordBook)이 같이 쓴다.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Loader2, Minus, Plus, Star, X } from 'lucide-react';
import { shuffleArray, type SATWord } from '../vocaWordSets';
import type { PaperDirection, PaperMode } from './vocabPaper';
import '../bank/bank.css';
import './vocab.css';

export type Format = 'eng_to_kor' | 'kor_to_eng' | 'definition_to_eng' | 'eng_to_definition';
export type TestType = 'multiple' | 'subjective' | 'mixed';
export const synonymsOf = (w: SATWord) => (w.synonyms || '').split(',').map(s => s.trim()).filter(Boolean);

const FORMATS: [Format, string][] = [['eng_to_kor', '영어 → 한글'], ['kor_to_eng', '한글 → 영어'], ['definition_to_eng', '영영풀이 → 영어'], ['eng_to_definition', '영어 → 영영풀이']];
const PAPERS: [PaperDirection, string][] = [['eng_to_kor', '영어 → 한글'], ['kor_to_eng', '한글 → 영어'], ['eng_only', '영어 → 영영풀이']];
const TYPES: [TestType, string][] = [['multiple', '객관식'], ['subjective', '주관식'], ['mixed', '섞어서']];

export function SetupDialog({ kind, words: all, core, coreFirst = false, wrong = [], inline = false, pickDefinition = false, title, onClose, onTest, onPaper }: {
  kind: 'test' | 'paper'; words: SATWord[]; core: SATWord[]; coreFirst?: boolean;
  /** 전에 틀린 단어 — 있으면 '틀린 단어' 단추가 생긴다 */
  wrong?: SATWord[];
  /** 창을 띄우지 않고 그 자리에 놓는다 (복습 단어장) */
  inline?: boolean;
  /** 객관식 영영풀이를 '영어 → 영영풀이' 로 낸다 (기출단어 · 복습 단어장). 주관식은 풀이를 보고 영어를 쓴다 */
  pickDefinition?: boolean;
  title: string; onClose?: () => void;
  onTest: (type: TestType, format: Format, list: SATWord[]) => void;
  onPaper?: (list: SATWord[], direction: PaperDirection, file: 'pdf' | 'word', mode: PaperMode) => Promise<void>;
}) {
  const groups = { all, core, wrong };
  const [wanted, setGroup] = useState<keyof typeof groups>(coreFirst ? 'core' : 'all');
  const group = groups[wanted].length ? wanted : 'all';
  const words = groups[group];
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
    if (inline) return;
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', f);
    return () => { window.removeEventListener('keydown', f); before?.focus?.(); };
  }, []);

  const defined = useMemo(() => words.filter(w => w.definition), [words]);
  const byDefinition = kind === 'test' ? type !== 'mixed' && (format === 'definition_to_eng' || format === 'eng_to_definition') : direction === 'eng_only';
  const pool = byDefinition ? defined : words;
  const synonymPool = useMemo<SATWord[]>(() => {
    const seen = new Set(pool.map(w => w.english.toLowerCase()));
    return pool.flatMap(w => synonymsOf(w).filter(s => !seen.has(s.toLowerCase()) && !!seen.add(s.toLowerCase()))
      .map(s => ({ english: s, korean: w.korean, definition: w.definition, synonyms: w.synonyms, isSynonym: true, parentWord: w.english })));
  }, [pool]);
  const n = Math.min(count, pool.length), m = Math.min(synonyms, synonymPool.length), total = n + m;

  const take = (list: SATWord[], size: number) => (random ? shuffleArray(list) : list).slice(0, size);
  const list = () => [...take(pool, n), ...take(synonymPool, m)];
  const definitionFormat = (t: TestType): Format => (pickDefinition && t === 'multiple' ? 'eng_to_definition' : 'definition_to_eng');
  const formats = FORMATS.filter(([f]) => (f === 'eng_to_kor' ? type === 'multiple' : f === 'kor_to_eng' || f === definitionFormat(type)));
  const chooseType = (t: TestType) => {
    setType(t);
    if (t === 'subjective' && format === 'eng_to_kor') setFormat('kor_to_eng');
    if (format === 'definition_to_eng' || format === 'eng_to_definition') setFormat(definitionFormat(t));
  };
  const print = async (mode: PaperMode) => {
    setBusy(true); setError('');
    try { await onPaper?.(list(), direction, file, mode); } catch (e) { console.error('시험지 만들기 실패:', e); setError('시험지를 만들지 못했어요. 다시 눌러 주세요.'); } finally { setBusy(false); }
  };

  const pills = <T extends string | boolean>(label: string, value: T, set: (v: T & {}) => void, opts: [T & {}, string, boolean?][]) => (
    <div className="vp-row"><span>{label}</span><div className="qb-types" role="group" aria-label={label}>
      {opts.map(([v, name, off]) => <button key={String(v)} type="button" aria-pressed={value === v} disabled={off} onClick={() => set(v)}>{name}</button>)}
    </div></div>
  );
  const amount = (label: string, value: number, max: number, set: (v: number) => void, quick: number[], extra?: { on: boolean; el: ReactNode; whole: number; setWhole: () => void } | false) => (
    <div className="vp-row"><span>{label}</span><div className="vp-amount">
      <div className="vp-step">
        <button type="button" aria-label={`${label} 줄이기`} disabled={value <= 0} onClick={() => set(Math.max(0, value - 1))}><Minus size={15} /></button>
        <input inputMode="numeric" value={value} aria-label={`${label} 문제 수`} onFocus={e => e.target.select()} onChange={e => set(Math.min(max, parseInt(e.target.value.replace(/\D/g, '')) || 0))} />
        <button type="button" aria-label={`${label} 늘리기`} disabled={value >= max} onClick={() => set(Math.min(max, value + 1))}><Plus size={15} /></button>
      </div>
      {quick.filter(q => q < max).map(q => <button key={q} type="button" className="vp-quick" aria-pressed={value === q} onClick={() => set(q)}>{q || '없음'}</button>)}
      {extra && extra.el}
      <button type="button" className="vp-quick" aria-pressed={!(extra && extra.on) && value === max} onClick={extra ? extra.setWhole : () => set(max)}>전체 {(extra ? extra.whole : max).toLocaleString()}</button>
    </div></div>
  );
  // 누르면 그 단어 전부, 이어서 20 · 30 을 누르면 그 안에서 그만큼만, 다시 누르면 해제
  const groupPill = (g: 'core' | 'wrong', tip: string, label: ReactNode) => groups[g].length > 0 && (
    <button type="button" className="vp-quick" aria-pressed={group === g} title={tip}
      onClick={() => { const on = group === g; setGroup(on ? 'all' : g); setCount(on ? Math.min(20, all.length) : groups[g].length); }}>{label} {groups[g].length.toLocaleString()}</button>
  );

  return (
    <div className={inline ? 'vp-inline' : 'vp-shade'} onMouseDown={e => { if (!inline && e.target === e.currentTarget && !busy) onClose?.(); }}>
      <div className="vp-box" role={inline ? 'group' : 'dialog'} aria-modal={inline ? undefined : true} aria-label={kind === 'test' ? '단어 시험' : '시험지'} tabIndex={-1} ref={box}>
        <header><div><h2>{kind === 'test' ? '단어 시험' : '시험지 만들기'}</h2><p>{title} · {words.length.toLocaleString()}단어</p></div>
          {!inline && <button type="button" className="tr-btn icon" aria-label="닫기" onClick={onClose}><X size={18} /></button>}</header>
        <div className="vp-form">
          {kind === 'test' ? <>
            {pills('시험 유형', type, chooseType, TYPES)}
            {type === 'mixed' ? <p className="vp-help">한글 뜻을 보고 영어를 맞혀요. 앞 절반은 고르기, 뒤 절반은 직접 쓰기예요.</p>
              : pills('문제 형식', format, setFormat, formats.map(([f, name]) => [f, name, f === definitionFormat(type) && defined.length < 4]))}
          </> : <>
            {pills('시험 방향', direction, setDirection, PAPERS.map(([d, name]) => [d, name, d === 'eng_only' && !defined.length]))}
            {pills('파일', file, setFile, [['pdf', 'PDF'], ['word', 'Word']])}
          </>}
          {amount('표제어', n, pool.length, setCount, [20, 30, 60], (core.length > 0 || wrong.length > 0) && {
            on: group !== 'all',
            el: <>{groupPill('core', '중상위 토플 단어만', <><Star size={13} />핵심</>)}{groupPill('wrong', '전에 틀린 단어만', '틀린 단어')}</>,
            whole: all.length, setWhole: () => { setGroup('all'); setCount(all.length); },
          })}
          {group !== 'all' && <p className="vp-help">{group === 'core' ? '쉬운 단어를 빼고 중상위 토플 단어에서만 나와요.' : '전에 시험에서 틀린 단어에서만 나와요.'}</p>}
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
