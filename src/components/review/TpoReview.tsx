/**
 * 실전 문제(TPO · Test) 복습 화면.
 * 영역 카드 → 파트 → 문제 번호로 이동하고, 한 문제씩 풀면서 바로 채점한다.
 * 배치는 HSK2 사이트의 [복습용] 화면을 따랐다. 푼 기록과 필기는 이 브라우저에 저장된다.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, ChevronDown, FileText, Lightbulb, Loader2, MessageCircle, Moon, Pen, RotateCcw, Sparkles, Sun, X } from 'lucide-react';
import type { TPOTest } from '../ContentManagement';
import { ReviewAssistantPanel } from '../ReviewAssistantPanel';
import { ToeflAiWidget } from '../ToeflAiWidget';
import { tutorQuestionsFor } from '../../utils/tutorQuestions';
import { callAi, readPreferredAiModel } from '../../utils/aiClient';
import { fetchBuildSentenceExplanation } from '../../utils/buildSentenceExplain';
import { Choices, Essay, LETTERS, Material, Script, Sentence, Speak } from './ReviewParts';
import { InkLayer, usePenLive, type InkPage } from './InkLayer';
import { buildReview, isOpen, rightCount, splitExplanation, tally, vocabOf, type Progress, type Rec, type ReviewItem, type SectionName } from './reviewModel';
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
type Tab = 'exp' | 'voc' | 'book' | 'reset';

const load = <T,>(key: string, d: T): T => { try { return JSON.parse(localStorage.getItem(key) || '') as T; } catch { return d; } };
const store = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* 저장 공간이 가득 차면 이번 화면에서만 유지 */ } };

interface TpoReviewProps {
  test: TPOTest;
  title: string;
  bank: 'tpo' | 'test' | 'training';
  initialSection: SectionName;
  onExit: () => void;
}

export function TpoReview({ test, title, bank, initialSection, onExit }: TpoReviewProps) {
  const saveKey = `tpo-review:${bank}:${test.testNumber}`, inkKey = `tpo-review-ink:${bank}:${test.testNumber}`;
  const sections = useMemo(() => buildReview(test), [test]);
  const [progress, setProgress] = useState<Progress>(() => load(saveKey, { p: {} as Progress }).p || {});
  const [places, setPlaces] = useState<Partial<Record<SectionName, string>>>(() => load(saveKey, { at: {} } as { at: Partial<Record<SectionName, string>> }).at || {});
  const [ink, setInk] = useState<Record<string, InkPage>>(() => load(inkKey, {}));
  const [secName, setSecName] = useState<SectionName>(initialSection);
  const [dark, setDark] = useState(() => localStorage.getItem('tpo-review-dark') === '1');
  const [pen, setPen] = useState(false);
  const penLive = usePenLive();
  const [tab, setTab] = useState<Tab | null>(null);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [ask, setAsk] = useState<string>();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => { store(saveKey, { p: progress, at: places }); }, [saveKey, progress, places]);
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
  const askTutor = (text: string) => { setTab(null); setAsk(text); setTutorOpen(true); };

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

  const savePdf = async (mode: 'standard' | 'annotated', section?: SectionName) => {
    setPdfOpen(false);
    const { generateTestPdf } = await import('../../utils/generateTestPdf');
    const tidy = { ...test, sections: test.sections.map(s => ({ ...s, sectionType: sections.find(x => x.name.toLowerCase() === s.sectionType.toLowerCase())?.name || s.sectionType })) };
    generateTestPdf(tidy, mode, section).catch(() => { /* 안내는 generateTestPdf 가 띄운다 */ });
  };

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
            <div className="tr-pdf">
              <button type="button" className="tr-btn" aria-expanded={pdfOpen} onClick={() => setPdfOpen(!pdfOpen)}><FileText size={16} />PDF<ChevronDown size={14} /></button>
              {pdfOpen && (
                <div className="tr-menu">
                  <button type="button" onClick={() => savePdf('standard', sec.name)}><b>{sec.name} 문제지</b><small>정답 없이 문제만</small></button>
                  <button type="button" onClick={() => savePdf('annotated', sec.name)}><b>{sec.name} 해설지</b><small>정답과 해설 포함</small></button>
                  <button type="button" onClick={() => savePdf('standard')}><b>전체 문제지</b><small>모든 영역</small></button>
                </div>
              )}
            </div>
            <button type="button" className="tr-btn icon" title={dark ? '밝은 화면' : '어두운 화면'} aria-label={dark ? '밝은 화면' : '어두운 화면'} onClick={() => setDark(!dark)}>{dark ? <Sun size={17} /> : <Moon size={17} />}</button>
            <button type="button" className="tr-btn icon" title="이 영역 다시 풀기" aria-label="이 영역 다시 풀기" disabled={!sec.items.some(x => progress[x.key])} onClick={() => setTab('reset')}><RotateCcw size={17} /></button>
            <button type="button" className="tr-btn" onClick={() => setTab('book')}><BookOpen size={16} />단어장</button>
          </div>
        </div>

        <div className="tr-sets" role="navigation" aria-label="영역">
          {sections.map(s => { const c = tally(s.items, progress); return (
            <button key={s.name} type="button" className="tr-set" aria-current={s === sec || undefined} onClick={() => open(s.name)}>
              <b>{s.name}<small>{KO[s.name]}</small></b><span><i>푼 문제 </i>{c.done}/{c.total}</span>
            </button>
          ); })}
        </div>
        <div className="tr-parts" role="navigation" aria-label="파트">
          {sec.twoModules && <div className="tr-mods" role="group" aria-label="모듈">
            {[...new Set(sec.parts.map(p => p.module))].map(m => <button key={m} type="button" className="tr-mod" aria-pressed={m === part.module} aria-label={`Module ${m}`} onClick={() => { if (m !== part.module) open(sec.name, sec.parts.find(p => p.module === m)!.items[0].key); }}>M{m}</button>)}
          </div>}
          {sec.parts.filter(p => p.module === part.module).map(p => { const c = tally(p.items, progress); return (
            <button key={p.id} type="button" className="tr-part" aria-current={p === part || undefined} onClick={() => open(sec.name, p.items[0].key)}>
              {p.type} {partRange(p.items)}<small aria-label={`푼 문제 ${c.done}/${c.total}`}>{c.done}/{c.total}</small>
            </button>
          ); })}
        </div>
        <div className="tr-chips" role="navigation" aria-label="문제 번호">
          {part.items.map(x => { const r = progress[x.key] || EMPTY, n = rightCount(x, r); return (
            <button key={x.key} type="button" className={`tr-chip${!r.done ? '' : n == null ? ' seen' : n === x.count ? ' ok' : ' bad'}`} aria-current={x === it || undefined}
              aria-label={`${x.label}번${!r.done ? '' : n == null ? ', 확인함' : n === x.count ? ', 맞힘' : ', 틀림'}`} onClick={() => open(sec.name, x.key)}>{x.label}</button>
          ); })}
        </div>

        <div className={`tr-board${pen || penLive || ink[it.key] ? ' inked' : ''}`}>
          <section className="tr-pane tr-left"><Material it={it} rec={rec} set={setRec} testId={`${bank}-${test.testNumber}-reading`} passageKey={`reading-m${it.module}-q${groupItems[0].q.questionNumber}`} /></section>
          <section className="tr-pane tr-right" key={`q-${it.key}`}>
            <div className="tr-qhead"><span className="tr-qnum">{it.label}</span><span className="tr-tag">{sec.twoModules ? `Module ${it.module} · ` : ''}{it.type}</span></div>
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
              {last && !nextSec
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
          {toolBtn('exp', '해설', Lightbulb)}{toolBtn('voc', '단어', BookOpen)}
        </>} />
      <ToeflAiWidget position="right" zIndex={86} showFab={false} open={tutorOpen} onOpenChange={setTutorOpen} pinnable initialQuestion={ask}
        contextLabel={`${it.section} · ${it.type}`} suggestedQuestions={tutorQuestionsFor(it.section, it.type)}
        questionData={{ ...it.q, passageText: it.passageText, scriptText: it.scriptText, userAnswer: rec.pick != null ? it.options[rec.pick] : rec.text }} />

      {tab && (
        <Modal title={{ exp: `해설 · ${it.label}번`, voc: `단어 · ${it.label}번`, book: `${sec.name} 단어장`, reset: `${sec.name} 다시 풀기` }[tab]} onClose={() => setTab(null)}
          nav={tab === 'exp' || tab === 'voc' ? { prev: at ? () => peek(sec.items[at - 1].key) : undefined, next: last ? undefined : () => peek(sec.items[at + 1].key) } : undefined}>
          {tab === 'reset' ? (
            <div className="tr-block"><p>{sec.name} 영역에서 푼 기록을 지우고 처음부터 다시 풀까요? 지운 기록은 되돌릴 수 없어요. 필기는 남아요.</p>
              <div className="tr-row tr-nav"><button type="button" className="tr-btn primary" onClick={() => { setProgress(p => { const n = { ...p }; sec.items.forEach(x => delete n[x.key]); return n; }); open(sec.name, sec.items[0].key); }}>기록 지우고 다시 풀기</button><button type="button" className="tr-btn" onClick={() => setTab(null)}>취소</button></div></div>
          ) : tab === 'book' ? <Words list={vocabOf(sec.items)} reading={sec.name === 'Reading'} />
            : tab === 'voc' ? <Words list={vocabOf(groupItems)} reading={sec.name === 'Reading'} />
            : !rec.done ? <div className="tr-block"><p>아직 풀지 않은 문제예요.</p><div className="tr-row tr-nav"><button type="button" className="tr-btn primary" onClick={() => setRec({ done: 1 })}>정답 보고 열기</button></div></div>
            : <Explain key={it.key} it={it} rec={rec} ask={askTutor} />}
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

/** AI 답의 "A (오답): 이유" 줄은 보기별 이유로, "전략:" 줄은 풀이 전략으로 나눈다. 보기 줄이 하나도 없으면 통째로 rest 로 돌려준다. */
export function splitAiReasons(text: string, n: number): { reasons: string[]; strategy: string; rest: string } {
  const reasons: string[] = Array(n).fill(''), other: string[] = [];
  let strategy = '';
  for (const line of text.split('\n').map(l => l.trim()).filter(Boolean)) {
    const m = /^[-•*]?\s*\(?([A-Z])\)?\s*(?:[([]?\s*(?:정답|오답)\s*[)\]]?)?\s*[:.)\-–]\s*(.+)$/.exec(line);
    const at = m ? LETTERS.indexOf(m[1]) : -1;
    if (m && at >= 0 && at < n) reasons[at] = (reasons[at] ? reasons[at] + ' ' : '') + m[2].replace(/^이유\s*(?:는|[-:：])\s*/, '').trim();
    else if (/^(풀이\s*)?전략\s*[:：]/.test(line)) strategy = line.replace(/^(풀이\s*)?전략\s*[:：]\s*/, '');
    else other.push(line);
  }
  return reasons.some(Boolean) ? { reasons, strategy, rest: other.join('\n') } : { reasons: [], strategy: '', rest: text };
}

const More = ({ head, children }: { head: string; children: ReactNode }) => (
  <details className="tr-more"><summary><ChevronDown size={16} />{head}</summary><div className="tr-morebody">{children}</div></details>
);

/** 해설 창 — SAT 사이트 해설 창과 같은 틀: 정답 띠 → 풀이 → 선택지별 판단 → 풀이 전략 → (눌러서 펼침) 문장 구조와 근거 · 전문해석 · 듣기 원문 */
export function Explain({ it, rec, ask }: { it: ReviewItem; rec: Rec; ask: (t: string) => void }) {
  const { note, samples } = splitExplanation(it.q);
  const plain = it.kind === 'sentence' && /^단어\s*은행/.test(note) ? '' : note;
  const cacheKey = `tpo-review-ai:${it.key}`;
  const [text, setText] = useState(() => localStorage.getItem(cacheKey) || ''), [busy, setBusy] = useState(false), [error, setError] = useState(false);
  const isChoice = it.kind === 'choice' && it.options.length > 0 && it.answer >= 0;
  const canAnalyse = isChoice || it.kind === 'sentence' && !!it.sentence;
  const run = async () => {
    setBusy(true); setError(false);
    try {
      const out = it.kind === 'sentence'
        ? await fetchBuildSentenceExplanation({ questionId: it.key, prompt: it.q.questionText, words: it.q.words || [], correctAnswer: it.answerText.replace(/[.?!]+$/, ''), sentenceEnding: it.q.sentenceEnding })
        : await callAi('당신은 TOEFL 강사입니다. 한국 학생에게 쉬운 한국어로, 마크다운 기호 없이 답하세요.',
          `지문/스크립트:\n${it.passageText || it.scriptText}\n\n문제: ${it.q.questionText}\n${it.options.map((o, i) => `${LETTERS[i]}. ${o} [${i === it.answer ? '정답' : '오답'}]`).join('\n')}\n\n[정답]/[오답] 표시는 확정된 사실이니 뒤집지 마세요. 보기마다 한 줄씩 "A (오답): 이유" 형식으로 쓰고, 오답은 왜 틀렸는지, 정답은 왜 맞는지 지문의 근거를 들어 두 문장 이내로 설명하세요. 마지막 줄에는 "전략: " 뒤에 이런 유형을 빨리 푸는 요령을 한 문장으로 쓰세요.`, readPreferredAiModel(), 1500);
      if (!out?.trim()) throw new Error('empty');
      const clean = out.replace(/\*\*/g, '').trim();
      setText(clean); try { localStorage.setItem(cacheKey, clean); } catch { /* 저장 공간 부족 */ }
    } catch { setError(true); }
    setBusy(false);
  };
  const ai = isChoice && text ? splitAiReasons(text, it.options.length) : { reasons: [] as string[], strategy: '', rest: text };
  const sentenceAi = it.kind === 'sentence' ? text : '';
  const answerLine = isChoice ? `정답 (${LETTERS[it.answer]}) · ${it.options[it.answer]}` : !isOpen(it) && it.answerText ? `정답 · ${it.answerText}` : '';
  const showButton = canAnalyse && !(isChoice ? ai.reasons.length : sentenceAi);
  return (
    <div className="tr-exp">
      {answerLine && <div className="tr-ansbar">{it.label}. {answerLine}</div>}
      {plain && (isOpen(it) ? <Block head="이렇게 답하세요"><p className="tr-text">{plain}</p></Block> : <p className="tr-text">{plain}</p>)}
      {isChoice && (
        <div>
          <div className="tr-lbl">선택지별 판단</div>
          <ul className="tr-judge">{it.options.map((o, i) => (
            <li key={i} className={i === it.answer ? 'is-ans' : ''}>
              <span className="l">{LETTERS[i]}</span>
              <span><span className="ct" lang="en">{o}</span>{i === rec.pick && <span className="mine">내가 고른 답</span>}{ai.reasons[i] && <span className="why">{ai.reasons[i]}</span>}</span>
            </li>
          ))}</ul>
        </div>
      )}
      {isChoice && ai.rest && <p className="tr-text">{ai.rest}</p>}
      {showButton && <div><button type="button" className="tr-btn primary" disabled={busy} onClick={run}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}{busy ? '분석하는 중' : it.kind === 'sentence' ? 'AI로 문장 구조 분석하기' : 'AI로 보기마다 이유 보기'}</button></div>}
      {error && <p className="tr-result bad" role="alert">분석하지 못했어요. 잠시 뒤 다시 눌러 주세요.</p>}
      {ai.strategy && <div><div className="tr-lbl">풀이 전략</div><p className="tr-text">{ai.strategy}</p></div>}
      {rec.score && <Block head="AI 채점"><ul className="tr-lines">{rec.score.lines.map((l, i) => <li key={i}>{l}</li>)}</ul></Block>}
      {samples.map((s, i) => <Block key={i} head={s.title}><p className="tr-sample">{s.text}</p></Block>)}
      {(it.q.analysisNote || sentenceAi) && <More head="문장 구조와 근거">
        {it.q.analysisNote && <p className="tr-text">{it.q.analysisNote}</p>}
        {sentenceAi && <p className="tr-text">{sentenceAi}</p>}
      </More>}
      {it.q.translationNote && <More head="전문해석"><p className="tr-text">{it.q.translationNote}</p></More>}
      {it.scriptText && <More head="듣기 원문"><Script text={it.scriptText} /></More>}
      {!plain && !samples.length && !canAnalyse && <p className="tr-note">등록된 풀이가 없어요. AI 튜터에게 물어보세요.</p>}
      <div><button type="button" className="tr-btn" onClick={() => ask('이 문제를 더 자세히 설명해 줘')}><MessageCircle size={16} />AI 튜터에게 더 물어보기</button></div>
    </div>
  );
}
