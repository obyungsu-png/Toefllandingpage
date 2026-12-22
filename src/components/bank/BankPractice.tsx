/** 문제은행 묶음 하나를 푸는 화면 */
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Eye, EyeOff, Lightbulb, Pause, Pen, Play, RotateCcw, Search, Volume2 } from 'lucide-react';
import { ReviewAssistantPanel } from '../ReviewAssistantPanel';
import { ToeflAiWidget } from '../ToeflAiWidget';
import { tutorQuestionsFor } from '../../utils/tutorQuestions';
import { createCachedAudio, getGlobalAudioVolume } from '../../utils/mediaCache';
import { InkLayer, usePenLive, type InkPage } from '../review/InkLayer';
import { Analysis, Explain, GUIDE, Modal, Verdict, Words } from '../review/TpoReview';
import { Choices, Essay, interviewText, Material, Player, Ring, Script, Sentence, Speak, speakLimit } from '../review/ReviewParts';
import { speakWithBritishFemaleVoice } from '../../utils/tts';
import { isOpen, rightCount, splitExplanation, tally, vocabOf, type Progress, type Rec, type ReviewItem } from '../review/reviewModel';
import { itemsOf, loadSet, shownTitle, type BankMeta, type BankSet } from './bankStore';
import { applyNotes, useReviewNotes } from '../review/reviewNotes';

const EMPTY: Rec = {};
const TOOLS = [['exp', '해설', Lightbulb], ['ana', '분석', Search], ['voc', '단어', BookOpen]] as const;
type Tool = (typeof TOOLS)[number][0];
const read = <T extends object>(key: string): T => { try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch { return {} as T; } };
/** 빈 기록은 남기지 않는다 */
const write = (key: string, v: object) => { try { if (Object.keys(v).length) localStorage.setItem(key, JSON.stringify(v)); else localStorage.removeItem(key); } catch { /* 저장 공간 부족 */ } };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

interface Props { meta: BankMeta; startAt: 'first' | 'last'; before: number; total: number; onPrev?: () => void; onNext?: () => void; onDone: (n: number) => void }

export function BankPractice({ meta, startAt, before, total, onPrev, onNext, onDone }: Props) {
  const key = `qbank-p:${meta.id}`, inkKey = `qbank-ink:${meta.id}`;
  const notes = useReviewNotes(meta.id);
  const [set, setSet] = useState<BankSet | null>(null);
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [at, setAt] = useState(0);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<Progress>(() => read<Progress>(key));
  const [ink, setInk] = useState(() => read<Record<string, InkPage>>(inkKey)), [pen, setPen] = useState(false), penLive = usePenLive();
  useEffect(() => write(inkKey, ink), [inkKey, ink]);
  const [tries, setTries] = useState(0);
  const [tool, setTool] = useState<Tool | null>(null), [tutor, setTutor] = useState(false), [ask, setAsk] = useState<string>();
  useEffect(() => setTool(null), [at]);

  useEffect(() => {
    let gone = false;
    setError('');
    loadSet(meta.id).then(s => {
      if (gone) return;
      const list = s ? itemsOf(s) : [];
      if (!list.length) { setError('이 묶음에는 아직 문제가 없어요.'); return; }
      setSet(s); setItems(list); setAt(startAt === 'last' ? list.length - 1 : 0);
    }).catch(() => !gone && setError('문제를 불러오지 못했어요.'));
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta.id, meta.updatedAt, tries]);

  useEffect(() => {
    if (!items.length) return;
    write(key, progress);
    onDone(items.filter(x => progress[x.key]?.done).reduce((n, x) => n + x.count, 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress, items]);

  const prev = at > 0 ? () => setAt(at - 1) : onPrev, next = at < items.length - 1 ? () => setAt(at + 1) : onNext;
  const keys = useRef({ prev, next }); keys.current = { prev, next };
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || t.closest?.('input,textarea,select,[contenteditable],[role="dialog"]') || document.querySelector('.tr-shade,.review-panel-modal')) return;
      if (e.key === 'ArrowLeft') keys.current.prev?.();
      else if (e.key === 'ArrowRight') keys.current.next?.();
      else if (e.key === ' ' && !t.closest?.('button,a,audio,video')) {
        const play = document.querySelector<HTMLButtonElement>('.qb-main [data-play], .qb-main .tr-player .tr-btn.primary');
        if (play) { e.preventDefault(); play.click(); }
      }
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);

  if (error) return <div className="qb-blank"><p role="alert">{error}</p><button type="button" className="tr-btn" onClick={() => setTries(tries + 1)}>다시 불러오기</button></div>;
  const it = items[at];
  if (!it || !set) return <p className="qb-empty">문제를 불러오는 중이에요.</p>;

  const rec = progress[it.key] || EMPTY;
  const setRec = (patch: Partial<Rec>) => setProgress(p => ({ ...p, [it.key]: { ...p[it.key], ...patch } }));
  const retry = () => setProgress(p => { const n = { ...p }; delete n[it.key]; return n; });
  const ready = it.kind === 'blanks' ? Object.values(rec.blanks || {}).some(Boolean) : it.kind === 'sentence' && !!it.sentence && (rec.slots || []).filter(s => s >= 0).length === it.sentence.parts.filter(p => !p.fixed).length;
  const position = before + items.slice(0, at).reduce((n, x) => n + x.count, 0) + 1;
  const score = tally(items, progress), graded = items.some(x => !isOpen(x));

  /** 문항 id 는 묶음마다 q1, q2 로 같으므로 AI 분석을 묶음별로 따로 저장하게 한다 */
  const unique = { ...it, key: `${meta.id}|${meta.updatedAt}|${it.key}` };
  const askTutor = (text: string) => { setTool(null); setAsk(text); setTutor(true); };
  const variant = it.section === 'Reading' ? 'reading' : it.section === 'Listening' ? 'listening' : it.section === 'Writing' ? 'writing-basic' : /repeat/i.test(it.type) ? 'speaking-repeat' : 'speaking-interview';

  const layer = (
    <InkLayer key={`ink-${it.key}`} page={ink[it.key]} open={pen} onClose={() => setPen(false)}
      onChange={page => setInk(all => { const n = { ...all }; if (page) n[it.key] = page; else delete n[it.key]; return n; })} />
  );
  const controls = (
    <div className="tr-row tr-nav">
      <button type="button" className="tr-btn" disabled={!prev} onClick={prev}><ArrowLeft size={15} />이전</button>
      <span className="qb-count">{position}{it.count > 1 ? `–${position + it.count - 1}` : ''} / {total}</span>
      {it.kind !== 'speak' && <button type="button" className="tr-btn" disabled={!!rec.done} onClick={() => setRec({ done: 1 })}>{ready ? '답 확인' : isOpen(it) ? '예시 답안 보기' : '정답 보기'}</button>}
      <button type="button" className="tr-btn" disabled={!progress[it.key]} onClick={retry}>다시 풀기</button>
      <button type="button" className="tr-btn primary" disabled={!next} onClick={next}>다음<ArrowRight size={15} /></button>
    </div>
  );

  return (
    <>
      <div className="qb-head">
        <p className="qb-crumb"><b>{meta.type}</b> · {meta.date} · {shownTitle(meta.title)}</p>
        <span className="tr-score">{graded ? <>맞힌 문제 <b>{score.ok}</b> / {score.total} (푼 문제 {score.done})</> : <>푼 문제 <b>{score.done}</b> / {score.total}</>}</span>
      </div>
      {items.length > 1 && <div className="tr-chips" role="navigation" aria-label="문제 번호">
        {items.map((x, i) => { const r = progress[x.key] || EMPTY, n = rightCount(x, r); return (
          <button key={x.key} type="button" className={`tr-chip${!r.done ? '' : n == null ? ' seen' : n === x.count ? ' ok' : ' bad'}`} aria-current={i === at || undefined}
            aria-label={`${x.label}번${!r.done ? '' : n == null ? ', 풀었음' : n === x.count ? ', 맞힘' : ', 틀림'}`} onClick={() => setAt(i)}>{x.label}</button>
        ); })}
      </div>}
      {it.kind === 'speak' ? (
        <div className="qb-card" key={it.key}>
          <SpeakCard it={it} set={set} rec={rec} setRec={setRec} />
          {controls}
          {layer}
        </div>
      ) : (
        <div className={`tr-board${pen || ink[it.key] ? ' inked' : ''}`}>
          <section className="tr-pane tr-left"><Material it={it} rec={rec} set={setRec} testId={meta.id} passageKey={`${meta.id}-${it.group}`} /></section>
          <section className="tr-pane tr-right" key={it.key}>
            <div className="tr-qhead"><span className="tr-qnum">{it.label}</span><span className="tr-tag">{it.type}</span></div>
            {(it.sentence || it.kind !== 'sentence') && <p className="tr-guide">{GUIDE[it.kind]}</p>}
            {it.kind === 'choice' && it.q.questionText && <p className="tr-stem">{it.q.questionText}</p>}
            {it.kind === 'choice' && <Choices it={it} rec={rec} set={setRec} />}
            {it.kind === 'sentence' && (it.sentence ? <Sentence it={it} rec={rec} set={setRec} /> : <Essay it={it} rec={rec} set={setRec} />)}
            {it.kind === 'essay' && <Essay it={it} rec={rec} set={setRec} />}
            <Verdict it={it} rec={rec} set={setRec} />
            {controls}
          </section>
          {layer}
        </div>
      )}
      <div className="qb-tools">
        <ReviewAssistantPanel section={it.section} variant={variant} contentKey={unique.key} questionType={it.type} onStartTraining={() => {}} hidePlay
          onOpenAiTutor={() => { setAsk(undefined); setTutor(true); }} audioUrl={it.audioUrl || undefined} scriptText={it.scriptText || undefined}
          sentenceTimestamps={it.q.sentenceTimestamps} translationNote={it.q.translationNote} vocabularyNote={it.q.vocabularyNote}
          extraTools={[['pen', '펜', Pen] as const, ...TOOLS].map(([id, label, Icon]) => { const on = id === 'pen' ? pen : tool === id; return (
            <button key={id} type="button" className="review-widget-card" data-active={on || undefined} data-pen-live={(id === 'pen' && penLive && !pen) || undefined} aria-pressed={on}
              style={{ ['--w-accent' as string]: 'var(--accent)', ['--w-soft' as string]: 'var(--soft)', ['--w-border' as string]: 'var(--accent)' }} onClick={() => (id === 'pen' ? setPen(!pen) : setTool(on ? null : id))}>
              <Icon size={20} /><span className="review-widget-label">{label}</span>
            </button>
          ); })} />
      </div>
      <ToeflAiWidget position="right" zIndex={86} showFab={false} open={tutor} onOpenChange={setTutor} pinnable initialQuestion={ask}
        contextLabel={`${it.section} · ${it.type}`} suggestedQuestions={tutorQuestionsFor(it.section, it.type)}
        questionData={{ ...applyNotes(it, notes).q, passageText: it.passageText, scriptText: it.scriptText, userAnswer: rec.pick != null ? it.options[rec.pick] : rec.text }} />
      {tool && (
        <Modal title={`${it.label}번 ${TOOLS.find(t => t[0] === tool)![1]}`} onClose={() => setTool(null)}>
          {tool === 'voc' ? <Words list={vocabOf(items.filter(x => x.group === it.group).map(x => applyNotes(x, notes)))} reading={it.section === 'Reading'} />
            : !rec.done ? <div className="tr-block"><p>아직 풀지 않은 문제예요.</p><div className="tr-row tr-nav"><button type="button" className="tr-btn primary" onClick={() => setRec({ done: 1 })}>{isOpen(it) ? '바로 보기' : '정답 보고 열기'}</button></div></div>
            : tool === 'exp' ? <Explain key={unique.key} it={applyNotes(unique, notes)} rec={rec} ask={askTutor} /> : <Analysis key={unique.key} it={applyNotes(unique, notes)} rec={rec} ask={askTutor} />}
        </Modal>
      )}
      <p className="qb-tip">스페이스 키로 듣고, ← → 키로 문제를 넘길 수 있어요.</p>
    </>
  );
}

function SpeakCard({ it, set, rec, setRec }: { it: ReviewItem; set: BankSet; rec: Rec; setRec: (p: Partial<Rec>) => void }) {
  const interview = /interview/i.test(it.type), limit = speakLimit(it);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false), [t, setT] = useState({ now: 0, all: 0 }), [failed, setFailed] = useState(false);
  const [script, setScript] = useState(false);
  /** 남은 시간. null 이면 아직 시작 전 */
  const [until, setUntil] = useState<number | null>(null), [left, setLeft] = useState(limit);
  const text = it.scriptText || it.q.questionText || '';
  const sample = it.q.modelAnswer || splitExplanation(it.q).samples[0]?.text;
  /** 음원 파일이 아직 없으면 같은 문장을 기계 음성으로 읽어 준다 */
  const said = (interview ? interviewText(it) : it.scriptText || it.q.questionText || '').trim();
  const voice = !it.audioUrl && !it.q.videoUrl && !!said;
  const intro = set.context || it.q.context || '';
  const [reading, setReading] = useState<'q' | 'intro' | null>(null);
  const run = useRef(0), stop = useRef<(() => void) | null>(null);
  const hush = () => { run.current++; stop.current?.(); stop.current = null; setReading(null); };
  useEffect(() => () => { run.current++; stop.current?.(); }, []);

  const start = () => { setLeft(limit); setUntil(Date.now() + limit * 1000); };
  const say = (what: 'q' | 'intro') => {
    hush();
    const mine = run.current, line = what === 'q' ? said : intro;
    if (what === 'q') { setUntil(null); setLeft(limit); }
    setReading(what);
    // 일부 휴대폰은 다 읽고도 끝났다는 신호를 주지 않는다
    const safety = setTimeout(() => end(), Math.max(8000, line.length * 130));
    const end = () => { clearTimeout(safety); if (run.current !== mine) return; stop.current = null; setReading(null); if (what === 'q') start(); };
    const cancel = speakWithBritishFemaleVoice({ text: line, delay: 0, onend: end });
    stop.current = () => { clearTimeout(safety); cancel(); };
  };
  useEffect(() => {
    if (!it.audioUrl) return;
    let gone = false, el: HTMLAudioElement | null = null;
    createCachedAudio(it.audioUrl).then(a => {
      if (gone) { a.pause(); return; }
      el = audio.current = a;
      const tick = () => setT({ now: a.currentTime, all: Number.isFinite(a.duration) ? a.duration : 0 });
      a.ontimeupdate = tick; a.onloadedmetadata = tick;
      a.onplay = () => { setPlaying(true); setUntil(null); setLeft(limit); };
      a.onpause = () => setPlaying(false);
      a.onended = () => { setPlaying(false); start(); };
      a.onerror = () => setFailed(true);
      a.volume = getGlobalAudioVolume(); a.load();
    }).catch(() => !gone && setFailed(true));
    return () => { gone = true; if (el) { el.onplay = el.onpause = el.onended = el.ontimeupdate = el.onerror = el.onloadedmetadata = null; el.pause(); } audio.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [it.audioUrl]);
  useEffect(() => {
    if (until == null) return;
    const id = setInterval(() => { const s = Math.max(0, (until - Date.now()) / 1000); setLeft(s); if (!s) setUntil(null); }, 100);
    return () => clearInterval(id);
  }, [until]);

  const play = () => { hush(); const a = audio.current; if (a) a.play().catch(e => { if (e?.name !== 'AbortError') setFailed(true); }); };
  const toggle = () => { const a = audio.current; if (a && !a.paused) a.pause(); else play(); };
  const again = () => { if (voice) { say('q'); return; } if (audio.current) audio.current.currentTime = 0; play(); };
  /** 녹음하는 동안에는 녹음 시간이 타이머를 움직인다 */
  const onTime = (s: number) => { if (audio.current && !audio.current.paused) audio.current.pause(); if (stop.current) hush(); setUntil(null); setLeft(s); };

  const media = it.q.videoUrl ? <video className="tr-video" src={it.q.videoUrl} controls playsInline preload="metadata" /> : it.imageUrl ? <img className="qb-photo" src={it.imageUrl} alt="" /> : null;
  const busy = reading === 'q';
  return (
    <>
      <div className="qb-task"><span className="tr-tag">{it.type}</span><p>{it.q.context || (interview ? 'Listen to the question and answer it.' : 'Listen and repeat only once.')}</p></div>
      {set.introAudioUrl ? <details className="qb-intro"><summary>상황 안내 듣기</summary><Player url={set.introAudioUrl} label="안내 듣기" /></details>
        : intro && <button type="button" className="qb-link" aria-pressed={reading === 'intro'} onClick={() => (reading === 'intro' ? hush() : say('intro'))}>{reading === 'intro' ? <Pause size={15} /> : <Volume2 size={15} />}{reading === 'intro' ? '안내 멈추기' : '상황 안내 듣기'}</button>}
      {/* 사진이나 영상이 있으면 실제 시험처럼 왼쪽에 크게, 없으면 한 줄로 가운데 */}
      <div className={`qb-speak${media ? '' : ' solo'}`}>
        {media && <div className="qb-left">{media}</div>}
        <div className="qb-right">
          {it.audioUrl ? (
            <div className="qb-play">
              <button type="button" data-play className="qb-round" aria-label={playing ? '멈추기' : '문제 듣기'} onClick={toggle}>{playing ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" />}</button>
              <input type="range" min={0} max={t.all || 1} step={0.1} value={Math.min(t.now, t.all || 1)} disabled={!t.all} aria-label="재생 위치" onChange={e => { if (audio.current) audio.current.currentTime = Number(e.target.value); }} />
              <span>{clock(t.now)} / {clock(t.all)}</span>
            </div>
          ) : voice ? (
            <div className="qb-play">
              <button type="button" data-play className="qb-round" aria-label={busy ? '멈추기' : '문제 듣기'} onClick={() => (busy ? hush() : say('q'))}>{busy ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" />}</button>
              <span className="qb-voice">{busy ? '읽는 중이에요' : '녹음 파일이 준비되기 전이라 기계 음성으로 읽어요'}</span>
            </div>
          ) : !it.q.videoUrl && <p className="tr-note">이 문제에는 음원이 없어요.</p>}
          {failed && <p className="tr-note" role="alert">음원을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 열어 주세요.</p>}
          <div className="qb-timer">
            <Ring left={left} limit={limit} label={interview ? '답하는 시간' : '따라 말하기'} />
            <div className="tr-row">
              <button type="button" className="tr-btn" disabled={!it.audioUrl && !voice} onClick={again}><RotateCcw size={15} />다시 듣기</button>
              <button type="button" className="tr-btn" onClick={start}><RotateCcw size={15} />시간 다시 재기</button>
            </div>
          </div>
          <Speak it={it} rec={rec} set={p => setRec({ ...p, done: 1 })} onTime={onTime} />
          {interview && sample && <details className="qb-intro"><summary>예시 답안 보기</summary><p className="tr-sample">{sample}</p></details>}
          {!rec.done && <button type="button" className="tr-btn" onClick={() => setRec({ done: 1 })}>연습했어요</button>}
          <div className="qb-script">
            <button type="button" className="tr-btn" aria-expanded={script} disabled={!text} onClick={() => setScript(!script)}>{script ? <EyeOff size={16} /> : <Eye size={16} />}{!text ? '원문 없음' : script ? '원문 숨기기' : '원문 보기'}</button>
            {script && <Script text={text} />}
          </div>
        </div>
      </div>
    </>
  );
}
