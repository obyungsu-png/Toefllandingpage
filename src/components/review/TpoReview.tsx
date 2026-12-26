/**
 * 실전 문제(TPO · Test) 복습 화면.
 * 영역 카드 → 파트 → 문제 번호로 이동하고, 한 문제씩 풀면서 바로 채점한다.
 * 배치는 HSK2 사이트의 [복습용] 화면을 따랐다. 푼 기록과 필기는 이 브라우저에 저장된다.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, ChevronDown, Lightbulb, Moon, Pen, RotateCcw, Search, Sun, X } from 'lucide-react';
import type { TPOTest } from '../ContentManagement';
import { ReviewAssistantPanel } from '../ReviewAssistantPanel';
import { ToeflAiWidget } from '../ToeflAiWidget';
import { tutorQuestionsFor } from '../../utils/tutorQuestions';
import { Choices, Essay, LETTERS, Material, Script, Sentence, Speak } from './ReviewParts';
import { InkLayer, usePenLive, type InkPage } from './InkLayer';
import { buildReview, hashOf, isOpen, notesOf, rightCount, splitExplanation, tally, vocabOf, type Progress, type Rec, type ReviewItem, type SectionName } from './reviewModel';
import { strategyOf } from './strategy';
import { WordBook } from './WordBook';
import { applyNotes, useReviewNotes } from './reviewNotes';
import './tpoReview.css';

const KO: Record<SectionName, string> = { Reading: '읽기', Listening: '듣기', Writing: '쓰기', Speaking: '말하기' };
export const GUIDE: Record<ReviewItem['kind'], string> = {
  choice: '알맞은 답을 고르세요. 고르면 바로 채점돼요.',
  blanks: '지문의 빈칸에 빠진 글자를 써 넣고 [답 확인]을 누르세요.',
  sentence: '단어를 순서대로 눌러 문장을 완성하세요. 놓은 단어를 다시 누르면 빠져요.',
  essay: '답을 쓴 다음 예시 답안과 비교하거나 AI 채점을 받아 보세요.',
  speak: '듣고 나서 녹음하세요. 예시 답안과 비교하거나 AI 채점을 받을 수 있어요.',
};
const EMPTY: Rec = {};
type Tab = 'exp' | 'ana' | 'voc' | 'book' | 'reset';

const load = <T,>(key: string, d: T): T => { try { return JSON.parse(localStorage.getItem(key) || '') as T; } catch { return d; } };
const store = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* 저장 공간이 가득 차면 이번 화면에서만 유지 */ } };

interface TpoReviewProps {
  test: TPOTest;
  title: string;
  bank: 'tpo' | 'test' | 'training';
  initialSection: SectionName;
  onExit: () => void;
  /** 전문훈련에서 고른 문제를 풀 때. 푼 기록은 이 화면 대신 훈련 기록에 남긴다 */
  training?: { scopes: string[]; past: (it: ReviewItem) => string; onItemDone: (it: ReviewItem, rec: Rec) => void };
}

export function TpoReview({ test, title, bank, initialSection, onExit, training }: TpoReviewProps) {
  const saveKey = `tpo-review:${bank}:${test.testNumber}`, inkKey = `tpo-review-ink:${bank}:${test.testNumber}`;
  const sections = useMemo(() => buildReview(test), [test]);
  const notes = useReviewNotes(training ? training.scopes : test.testNumber != null ? `${bank}:${test.testNumber}` : null);
  const [progress, setProgress] = useState<Progress>(() => (training ? {} : load(saveKey, { p: {} as Progress }).p || {}));
  const [places, setPlaces] = useState<Partial<Record<SectionName, string>>>(() => (training ? {} : load(saveKey, { at: {} } as { at: Partial<Record<SectionName, string>> }).at || {}));
  const [ink, setInk] = useState<Record<string, InkPage>>(() => load(inkKey, {}));
  const [secName, setSecName] = useState<SectionName>(initialSection);
  const [dark, setDark] = useState(() => localStorage.getItem('tpo-review-dark') === '1');
  const [pen, setPen] = useState(false);
  const penLive = usePenLive();
  const [tab, setTab] = useState<Tab | null>(null);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [ask, setAsk] = useState<string>();
  const root = useRef<HTMLDivElement>(null);
  const wordSets = useMemo(() => sections.map(s => ({ name: s.name, list: vocabOf(s.items.map(x => applyNotes(x, notes))) })), [sections, notes]);

  const onItemDone = training?.onItemDone;
  useEffect(() => {
    if (!onItemDone) { store(saveKey, { p: progress, at: places }); return; }
    for (const s of sections) for (const x of s.items) if (progress[x.key]?.done) onItemDone(x, progress[x.key]);
  }, [saveKey, progress, places, sections, onItemDone]);
  useEffect(() => { store(inkKey, ink); }, [inkKey, ink]);
  useEffect(() => { localStorage.setItem('tpo-review-dark', dark ? '1' : '0'); }, [dark]);
  useEffect(() => {
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = old; };
  }, []);

  const sec = sections.find(s => s.name === secName) || sections[0];
  const at = sec ? Math.max(0, sec.items.findIndex(i => i.key === places[sec.name])) : 0;
  const it = sec?.items[at];
  const itemKey = it?.key;

  // 좁은 화면에서는 영역 · 파트 · 번호 줄이 옆으로 밀리므로 고른 것이 보이게 한다
  useEffect(() => {
    root.current?.querySelectorAll<HTMLElement>('.tr-sets,.tr-parts,.tr-chips').forEach(row => {
      const on = row.querySelector<HTMLElement>('[aria-current]');
      if (on && row.scrollWidth > row.clientWidth) row.scrollTo({ left: on.offsetLeft - row.offsetLeft - 20 });
    });
  }, [itemKey]);

  const setRec = useCallback((patch: Partial<Rec>) => {
    if (itemKey) setProgress(p => ({ ...p, [itemKey]: { ...p[itemKey], ...patch } }));
  }, [itemKey]);
  const open = (section: SectionName, key?: string) => {
    setSecName(section);
    if (key) setPlaces(p => ({ ...p, [section]: key }));
    setTab(null);
    // 같은 지문의 다른 문제로 갈 때는 보던 자리를 지킨다
    const next = key ? sec?.items.find(x => x.key === key) : undefined;
    if (section !== secName || !next || next.group !== it?.group) root.current?.scrollTo({ top: 0 });
  };
  // 해설 · 단어 창을 연 채로 앞뒤 문제로 옮긴다
  const peek = (key: string) => setPlaces(p => ({ ...p, [secName]: key }));

  if (!sec || !it) return (
    <div className="tr-root"><div className="tr-wrap"><div className="tr-head"><button type="button" className="tr-btn" onClick={onExit}><ArrowLeft size={16} />나가기</button><h1>{title}</h1></div>
      <p className="tr-note">이 시험에는 아직 등록된 문제가 없어요.</p></div></div>
  );

  const rec = progress[it.key] || EMPTY;
  const part = sec.parts.find(p => p.items.includes(it))!;
  const groupItems = sec.items.filter(x => x.group === it.group);
  const count = tally(sec.items, progress);
  const nextSec = sections[sections.indexOf(sec) + 1];
  const last = at === sec.items.length - 1;
  const openItem = isOpen(it);
  const ready = it.kind === 'blanks' ? Object.values(rec.blanks || {}).some(Boolean) : it.kind === 'sentence' && !!it.sentence && (rec.slots || []).filter(s => s >= 0).length === it.sentence.parts.filter(p => !p.fixed).length;
  const retry = () => setProgress(p => { const n = { ...p }; delete n[it.key]; return n; });
  const partRange = (items: ReviewItem[]) => { const a = items[0].start, z = items[items.length - 1]; const e = z.start + z.count - 1; return a === e ? `${a}` : `${a}–${e}`; };

  const toolBtn = (t: Tab, label: string, Icon: typeof Pen) => (
    <button type="button" className="review-widget-card" data-active={tab === t || undefined} aria-pressed={tab === t} style={{ ['--w-accent' as string]: 'var(--accent)', ['--w-soft' as string]: 'var(--soft)', ['--w-border' as string]: 'var(--accent)' }} onClick={() => setTab(tab === t ? null : t)}>
      <Icon size={20} /><span className="review-widget-label">{label}</span>
    </button>
  );
  const variant = it.section === 'Reading' ? 'reading' : it.section === 'Listening' ? 'listening' : it.section === 'Writing' ? 'writing-basic' : /repeat/i.test(it.type) ? 'speaking-repeat' : 'speaking-interview';

  return (
    <div className={`tr-root${dark ? ' dark' : ''}`} ref={root} role="dialog" aria-label={`${title} 복습`}>
      <div className="tr-wrap">
        <div className="tr-top">
          <div className="tr-head"><button type="button" className="tr-btn" onClick={onExit}><ArrowLeft size={16} />나가기</button><h1>{title}</h1></div>
          <div className="tr-actions">
            <span className="tr-score">{KO[sec.name]} · 맞힌 문제 <b>{count.ok}</b> / {count.total} (푼 문제 {count.done})</span>
            <button type="button" className="tr-btn icon" title={dark ? '밝은 화면' : '어두운 화면'} aria-label={dark ? '밝은 화면' : '어두운 화면'} onClick={() => setDark(!dark)}>{dark ? <Sun size={17} /> : <Moon size={17} />}</button>
            <button type="button" className="tr-btn icon" title="이 영역 다시 풀기" aria-label="이 영역 다시 풀기" disabled={!sec.items.some(x => progress[x.key])} onClick={() => setTab('reset')}><RotateCcw size={17} /></button>
            <button type="button" className="tr-btn" onClick={() => setTab('book')}><BookOpen size={16} />단어장</button>
          </div>
        </div>

        {!training && <div className="tr-sets" role="navigation" aria-label="영역">
          {sections.map(s => { const c = tally(s.items, progress); return (
            <button key={s.name} type="button" className="tr-set" aria-current={s === sec || undefined} onClick={() => open(s.name)}>
              <b>{s.name}<small>{KO[s.name]}</small></b><span><i>푼 문제 </i>{c.done}/{c.total}</span>
            </button>
          ); })}
        </div>}
        {!training && <div className="tr-parts" role="navigation" aria-label="파트">
          {sec.twoModules && <div className="tr-mods" role="group" aria-label="모듈">
            {[...new Set(sec.parts.map(p => p.module))].map(m => <button key={m} type="button" className="tr-mod" aria-pressed={m === part.module} aria-label={`Module ${m}`} onClick={() => { if (m !== part.module) open(sec.name, sec.parts.find(p => p.module === m)!.items[0].key); }}>M{m}</button>)}
          </div>}
          {sec.parts.filter(p => p.module === part.module).map(p => { const c = tally(p.items, progress); return (
            <button key={p.id} type="button" className="tr-part" aria-current={p === part || undefined} onClick={() => open(sec.name, p.items[0].key)}>
              {p.type} {partRange(p.items)}<small aria-label={`푼 문제 ${c.done}/${c.total}`}>{c.done}/{c.total}</small>
            </button>
          ); })}
        </div>}
        <div className="tr-chips" role="navigation" aria-label="문제 번호">
          {part.items.map(x => { const r = progress[x.key] || EMPTY, n = rightCount(x, r); return (
            <button key={x.key} type="button" className={`tr-chip${!r.done ? '' : n == null ? ' seen' : n === x.count ? ' ok' : ' bad'}`} aria-current={x === it || undefined}
              aria-label={`${x.label}번${!r.done ? '' : n == null ? ', 확인함' : n === x.count ? ', 맞힘' : ', 틀림'}`} onClick={() => open(sec.name, x.key)}>{x.label}</button>
          ); })}
        </div>

        <div className={`tr-board${pen || penLive || ink[it.key] ? ' inked' : ''}`}>
          <section className="tr-pane tr-left"><Material it={it} rec={rec} set={setRec} testId={`${bank}-${test.testNumber}-reading`} passageKey={training ? hashOf(it.passageText) : `reading-m${it.module}-q${groupItems[0].q.questionNumber}`} /></section>
          <section className="tr-pane tr-right" key={`q-${it.key}`}>
            <div className="tr-qhead"><span className="tr-qnum">{it.label}</span><span className="tr-tag">{sec.twoModules ? `Module ${it.module} · ` : ''}{it.type}</span>{training?.past(it) && <span className="tr-note" style={{ whiteSpace: 'nowrap' }}>{training.past(it)}</span>}</div>
            <p className="tr-guide">{it.sentence || it.kind !== 'sentence' ? GUIDE[it.kind] : '이 문제는 정답 문장이 등록되지 않아 바로 채점할 수 없어요.'}</p>
            {it.kind === 'choice' && it.q.questionText && <p className="tr-stem">{it.q.questionText}</p>}
            {it.kind === 'choice' && <Choices it={it} rec={rec} set={setRec} />}
            {it.kind === 'sentence' && (it.sentence ? <Sentence it={it} rec={rec} set={setRec} /> : <><p className="tr-text">{(it.q.words || []).join(' / ')}</p><Essay it={it} rec={rec} set={setRec} /></>)}
            {it.kind === 'essay' && <Essay it={it} rec={rec} set={setRec} />}
            {it.kind === 'speak' && <Speak it={it} rec={rec} set={setRec} />}
            <Verdict it={it} rec={rec} set={setRec} />
            <div className="tr-row tr-nav">
              <button type="button" className="tr-btn" disabled={!at} onClick={() => open(sec.name, sec.items[at - 1].key)}><ArrowLeft size={15} />이전</button>
              {!rec.done && ready
                ? <button type="button" className="tr-btn" onClick={() => setRec({ done: 1 })}>답 확인</button>
                : <button type="button" className="tr-btn" disabled={!!rec.done} onClick={() => setRec({ done: 1 })}>{openItem ? '예시 답안 보기' : '정답 보기'}</button>}
              <button type="button" className="tr-btn" disabled={!progress[it.key]} onClick={retry}>다시 풀기</button>
              {last && training
                ? <button type="button" className="tr-btn primary" onClick={onExit}>마치기</button>
                : last && !nextSec
                ? <button type="button" className="tr-btn primary" onClick={() => open(sec.name, sec.items[0].key)}>처음으로</button>
                : <button type="button" className="tr-btn primary" onClick={() => (last ? open(nextSec.name, nextSec.items[0].key) : open(sec.name, sec.items[at + 1].key))}>{last ? `${nextSec.name}로` : '다음'}<ArrowRight size={15} /></button>}
            </div>
          </section>
          <InkLayer key={`ink-${it.key}`} page={ink[it.key]} open={pen} onClose={() => setPen(false)}
            onChange={page => setInk(all => { const n = { ...all }; if (page) n[it.key] = page; else delete n[it.key]; return n; })} />
        </div>
      </div>

      <ReviewAssistantPanel section={it.section} variant={variant} contentKey={it.key} questionType={it.type} onStartTraining={() => {}}
        onOpenAiTutor={() => { setAsk(undefined); setTutorOpen(true); }} audioUrl={it.audioUrl || undefined} scriptText={it.scriptText || undefined}
        sentenceTimestamps={it.q.sentenceTimestamps} translationNote={it.q.translationNote} hidePlay
        extraTools={<>
          <button type="button" className="review-widget-card" data-active={pen || undefined} data-pen-live={(penLive && !pen) || undefined} aria-pressed={pen} style={{ ['--w-accent' as string]: 'var(--accent)', ['--w-soft' as string]: 'var(--soft)', ['--w-border' as string]: 'var(--accent)' }} onClick={() => setPen(!pen)}><Pen size={20} /><span className="review-widget-label">펜</span></button>
          {toolBtn('exp', '해설', Lightbulb)}{toolBtn('ana', '분석', Search)}{toolBtn('voc', '단어', BookOpen)}
        </>} />
      <ToeflAiWidget position="right" zIndex={86} showFab={false} open={tutorOpen} onOpenChange={setTutorOpen} pinnable initialQuestion={ask}
        contextLabel={`${it.section} · ${it.type}`} suggestedQuestions={tutorQuestionsFor(it.section, it.type)}
        questionData={{ ...applyNotes(it, notes).q, passageText: it.passageText, scriptText: it.scriptText, userAnswer: rec.pick != null ? it.options[rec.pick] : rec.text }} />

      {tab === 'book' && <WordBook title={`${title} 단어장`} sets={wordSets} section={sec.name} storageKey={`tpo-review-words:${bank}:${test.testNumber ?? 'training'}`} onClose={() => setTab(null)} />}
      {tab && tab !== 'book' && (
        <Modal title={{ exp: `해설 · ${it.label}번`, ana: `분석 · ${it.label}번`, voc: `단어 · ${it.label}번`, reset: `${sec.name} 다시 풀기` }[tab]} onClose={() => setTab(null)}
          nav={tab === 'exp' || tab === 'ana' || tab === 'voc' ? { prev: at ? () => peek(sec.items[at - 1].key) : undefined, next: last ? undefined : () => peek(sec.items[at + 1].key) } : undefined}>
          {tab === 'reset' ? (
            <div className="tr-block"><p>{sec.name} 영역에서 푼 기록을 지우고 처음부터 다시 풀까요? 지운 기록은 되돌릴 수 없어요. 필기는 남아요.</p>
              <div className="tr-row tr-nav"><button type="button" className="tr-btn primary" onClick={() => { setProgress(p => { const n = { ...p }; sec.items.forEach(x => delete n[x.key]); return n; }); open(sec.name, sec.items[0].key); }}>기록 지우고 다시 풀기</button><button type="button" className="tr-btn" onClick={() => setTab(null)}>취소</button></div></div>
          ) : tab === 'voc' ? <Words list={vocabOf(groupItems.map(x => applyNotes(x, notes)))} reading={sec.name === 'Reading'} />
            : !rec.done ? <div className="tr-block"><p>아직 풀지 않은 문제예요.</p><div className="tr-row tr-nav"><button type="button" className="tr-btn primary" onClick={() => setRec({ done: 1 })}>정답 보고 열기</button></div></div>
            : tab === 'ana' ? <Analysis key={it.key} it={applyNotes(it, notes)} rec={rec} loading={notes === undefined} />
            : <Explain key={it.key} it={applyNotes(it, notes)} rec={rec} loading={notes === undefined} />}
        </Modal>
      )}
    </div>
  );
}

export function Verdict({ it, rec, set }: { it: ReviewItem; rec: Rec; set: (p: Partial<Rec>) => void }) {
  if (!rec.done) return null;
  if (isOpen(it)) {
    const { samples } = splitExplanation(it.q);
    const said = it.kind === 'speak' && /repeat/i.test(it.type) ? it.scriptText || it.q.questionText : '';
    return (
      <div className="tr-result"><h3>예시 답안</h3>
        <p className="tr-sample">{said || samples[0]?.text || '이 문제에는 예시 답안이 없어요. AI 튜터에게 물어보세요.'}</p>
        <div className="tr-row" role="group" aria-label="직접 채점">
          <button type="button" className="tr-btn" aria-pressed={rec.self === 1} onClick={() => set({ self: 1 })}>잘했어요</button>
          <button type="button" className="tr-btn" aria-pressed={rec.self === 0} onClick={() => set({ self: 0 })}>다시 볼래요</button>
        </div>
      </div>
    );
  }
  const n = rightCount(it, rec);
  if (n == null) return <p className="tr-result" aria-live="polite">{it.answerText ? `정답: ${it.answerText}` : '이 문제에는 정답이 등록되지 않았어요.'}</p>;
  if (n === it.count) return <p className="tr-result ok" aria-live="polite">정답이에요.</p>;
  if (it.kind === 'blanks') return <p className="tr-result bad" aria-live="polite">{it.count}개 가운데 {n}개 맞았어요. 틀린 빈칸 옆에 정답이 있어요.</p>;
  const answer = it.kind === 'choice' ? LETTERS[it.answer] : it.answerText;
  return <p className="tr-result bad" aria-live="polite">{rec.pick == null && !rec.slots ? '정답은 ' : '아쉬워요. 정답은 '}{it.kind === 'choice' ? <b>{answer}</b> : <>“{answer}”</>}예요.</p>;
}

export function Modal({ title, onClose, children, nav }: { title: string; onClose: () => void; children: ReactNode; nav?: { prev?: () => void; next?: () => void } }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('keydown', esc); before?.focus?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="tr-shade" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="tr-modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box} style={{ outline: 'none' }}>
        <header><h2>{title}</h2><div className="tr-modalnav">
          {nav && <><button type="button" className="tr-btn icon" title="이전 문제" aria-label="이전 문제" disabled={!nav.prev} onClick={nav.prev}><ArrowLeft size={17} /></button>
            <button type="button" className="tr-btn icon" title="다음 문제" aria-label="다음 문제" disabled={!nav.next} onClick={nav.next}><ArrowRight size={17} /></button></>}
          <button type="button" className="tr-btn icon" aria-label="닫기" onClick={onClose}><X size={18} /></button>
        </div></header>
        <div className="tr-modalbody">{children}</div>
      </div>
    </div>
  );
}

const Block = ({ head, children }: { head: string; children: ReactNode }) => <section className="tr-block"><h3>{head}</h3>{children}</section>;

export function Words({ list, reading }: { list: [string, string][]; reading: boolean }) {
  if (!list.length) return <p className="tr-note">등록된 단어가 없어요. {reading ? '지문에서 모르는 단어를 드래그하면 뜻을 볼 수 있어요.' : '모르는 단어는 AI 튜터에게 물어보세요.'}</p>;
  return <table className="tr-words"><tbody>{list.map(([w, m]) => <tr key={w}><td lang="en">{w}</td><td>{m}</td></tr>)}</tbody></table>;
}

/** "A (오답): 이유" 줄을 보기별로 나눈다. 형식이 다르면 빈 결과 */
function reasonsOf(text: string, n: number): string[] {
  const out: string[] = [];
  for (const line of text.split('\n')) {
    const m = /^\s*\(?([A-H])\)?\s*(?:\((?:정답|오답)\))?\s*[:：.)-]\s*(.+)$/.exec(line);
    if (m) out[LETTERS.indexOf(m[1])] = m[2].trim();
  }
  return out.filter(Boolean).length >= Math.min(n, 2) ? out : [];
}

const More = ({ head, children }: { head: string; children: ReactNode }) => (
  <details className="tr-more"><summary><ChevronDown size={16} />{head}</summary><div className="tr-morebody">{children}</div></details>
);

/** 미리 써 둔 해설을 아직 받는 중 — 없는 문제로 오해하지 않게 알린다 */
const Waiting = ({ what }: { what: string }) => <p className="tr-note" role="status">{what}을 불러오는 중이에요.</p>;

/**
 * 해설 창 — 정답 띠 → 풀이 → 선택지별 판단 → (눌러서 펼침) 전문해석 · 원문.
 * 근거와 전략은 분석 창에 둔다. 미리 써 둔 내용만 보여 주고, 없는 칸은 숨긴다 (AI 버튼 없음).
 */
export function Explain({ it, rec, loading }: { it: ReviewItem; rec: Rec; loading?: boolean }) {
  const { reason, samples } = notesOf(it);
  const plain = reason || String(it.q.aiReason || '');
  const choices = it.kind === 'choice' && it.options.length > 0;
  // 보기별 이유: 미리 써 둔 aiChoices("A: …" 줄) → choiceReasons 배열 → whyA~whyD
  const why = String(it.q.aiChoices || '');
  const saved: unknown[] = Array.isArray(it.q.choiceReasons) ? it.q.choiceReasons : it.options.map((_, i) => it.q[`why${LETTERS[i]}`]);
  const parsed = choices && why ? reasonsOf(why, it.options.length) : [];
  const reasons = it.options.map((_, i) => String(parsed[i] ?? saved[i] ?? '').trim());
  const hasReasons = choices && reasons.some(Boolean);
  // 따라 말하기는 따라 할 문장이 곧 정답이다
  const repeat = it.kind === 'speak' && /repeat/i.test(it.type) ? String(it.scriptText || it.q.correctAnswer || it.q.questionText || '').trim() : '';
  const head = it.answer >= 0 && choices ? `정답 (${LETTERS[it.answer]}) · ${it.options[it.answer]}` : !isOpen(it) && it.answerText ? `정답 · ${it.answerText}` : repeat ? `따라 말할 문장 · ${repeat}` : '';
  const empty = !head && !plain && !samples.length && !hasReasons && !it.q.translationNote && !it.scriptText;
  return (
    <div className="tr-exp">
      {head && <div className="tr-ansbar">{it.label}. {head}</div>}
      {plain && (isOpen(it) ? <Block head="이렇게 답하세요"><p className="tr-text">{plain}</p></Block> : <p className="tr-text">{plain}</p>)}
      {samples.map((s, i) => <Block key={i} head={s.title}><p className="tr-sample">{s.text}</p></Block>)}
      {hasReasons && (
        <div>
          <div className="tr-lbl">선택지별 판단</div>
          <ul className="tr-judge">{it.options.map((o, i) => (
            <li key={i} className={i === it.answer ? 'is-ans' : ''}>
              <span className="l">{LETTERS[i]}</span>
              <span><span className="ct" lang="en">{o}</span>{i === rec.pick && <span className="mine">내가 고른 답</span>}{reasons[i] && <span className="why">{reasons[i]}</span>}</span>
            </li>
          ))}</ul>
        </div>
      )}
      {it.q.translationNote && <More head="전문해석"><p className="tr-text">{it.q.translationNote}</p></More>}
      {it.scriptText && !repeat && <More head={it.section === 'Listening' ? '듣기 원문' : '원문'}><Script text={it.scriptText} /></More>}
      {loading ? <Waiting what="자세한 해설" /> : empty && <p className="tr-note">등록된 풀이가 없어요.</p>}
    </div>
  );
}

/** 분석 창 — 정답 근거와 함정 → 근거 문장 구조 → 풀이 전략 → 강의 · 대화 흐름 (+ 말하기 · 쓰기는 AI 채점) */
export function Analysis({ it, rec, loading }: { it: ReviewItem; rec: Rec; loading?: boolean }) {
  const { grammar, tips, memo: bankMemo } = notesOf(it);
  const text = (...list: unknown[]) => list.map(x => String(x || '').trim()).filter(Boolean);
  const memo = text(it.q.analysisNote, bankMemo), structure = text(grammar, it.q.aiStructure);
  const outline = it.section === 'Listening' ? String(it.q.organization || '').trim() : '';
  const plan = strategyOf(it);
  const advice = [...tips, ...(plan?.tips || []).filter(t => !tips.includes(t))];
  const strategy = String(it.q.rule || it.q.strategy || '').trim();
  const empty = !memo.length && !structure.length && !outline && !strategy && !advice.length && !rec.score;
  return (
    <div className="tr-exp">
      {memo.length > 0 && <Block head={it.kind === 'choice' ? '정답 근거와 함정' : '핵심 분석'}>{memo.map((t, i) => <p key={i} className="tr-text">{t}</p>)}</Block>}
      {structure.length > 0 && <Block head={it.kind === 'choice' ? '근거 문장 구조' : '문장 구조'}>{structure.map((t, i) => <p key={i} className="tr-text">{t}</p>)}</Block>}
      {(strategy || advice.length > 0) && (
        <Block head={plan ? `풀이 전략 · ${plan.name}` : '풀이 전략'}>
          {strategy && <p className="tr-text">{strategy}</p>}
          {advice.length > 0 && <ul className="tr-lines">{advice.map((t, i) => <li key={i}>{t}</li>)}</ul>}
        </Block>
      )}
      {outline && <More head={/conversation/i.test(it.type) ? '대화 흐름' : /announce/i.test(it.type) ? '안내 흐름' : '강의 구조'}><p className="tr-text">{outline}</p></More>}
      {rec.score && <Block head="AI 채점"><ul className="tr-lines">{rec.score.lines.map((l, i) => <li key={i}>{l}</li>)}</ul></Block>}
      {loading ? <Waiting what="이 문제의 분석" /> : empty && <p className="tr-note">등록된 분석이 없어요.</p>}
    </div>
  );
}
