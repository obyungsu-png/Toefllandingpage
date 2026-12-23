/** 복습 화면(TpoReview)의 조각들: 플레이어, 지문, 답안 입력 */
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Mic, Pause, Play, RotateCcw, Sparkles, Square, Volume2 } from 'lucide-react';
import { createCachedAudio, getGlobalAudioVolume, setGlobalAudioVolume } from '../../utils/mediaCache';
import { calculateTotalPause, calculateWpm, useStt } from '../../hooks/useStt';
import { scoreInterview, scoreListenRepeat } from '../../utils/speakingRater';
import { scoreWritingQuestion } from '../../utils/writingRater';
import { repeatSeconds } from '../../utils/speakingTiming';
import { useAudioRecorder } from '../useAudioRecorder';
import { ReadingReviewPassage } from '../ReadingReviewPassage';
import { renderDailyLifePassage } from '../ReadDailyLifeTemplates';
import { buildAcademicDiscussionProps, buildEmailWritingQuestion } from '../WritingSectionWrapper';
import { blankRight, capFirst, scriptLines, sentenceOf, type Rec, type ReviewItem } from './reviewModel';
import { discussionAvatars } from './discussionAvatars';

export const LETTERS = 'ABCDEFGH';
/** 인터뷰 질문 문장. '(Question 8 — audio only)' 같은 자리 표시 글이나 'Please answer the interviewer's question.' 같은 안내문은 질문으로 치지 않는다 */
export const interviewText = (it: ReviewItem) => (/audio only|^\s*(please )?answer the (interviewer|researcher)/i.test(it.q.questionText || '') ? it.scriptText : it.q.questionText || it.scriptText);
type SetRec = (patch: Partial<Rec>) => void;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* ---------- 듣기 플레이어 ---------- */
const PACE_KEY = 'tpo-review-pace';
const PACES: [number, string][] = [[0.75, '느리게'], [1, '보통'], [1.25, '빠르게']];

export function Player({ url, label }: { url: string; label: string }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const [t, setT] = useState({ now: 0, all: 0 });
  const [volume, setVolume] = useState(getGlobalAudioVolume);
  const [pace, setPace] = useState(() => { const v = Number(localStorage.getItem(PACE_KEY)); return PACES.some(p => p[0] === v) ? v : 1; });

  useEffect(() => {
    let gone = false;
    let el: HTMLAudioElement | null = null;
    createCachedAudio(url).then(a => {
      if (gone) { a.pause(); return; }
      el = audio.current = a;
      const tick = () => setT({ now: a.currentTime, all: Number.isFinite(a.duration) ? a.duration : 0 });
      a.ontimeupdate = tick; a.onloadedmetadata = tick;
      a.onplay = () => setPlaying(true); a.onpause = () => setPlaying(false); a.onended = () => setPlaying(false);
      a.onerror = () => setError(true);
      a.load();
    }).catch(() => !gone && setError(true));
    return () => { gone = true; if (el) { el.onplay = el.onpause = el.onended = el.ontimeupdate = el.onerror = null; el.pause(); } audio.current = null; };
  }, [url]);

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (!a.paused) { a.pause(); return; }
    a.playbackRate = pace;
    a.play().catch(e => { if (e?.name !== 'AbortError') setError(true); });
  };
  const choosePace = (v: number) => { setPace(v); localStorage.setItem(PACE_KEY, String(v)); if (audio.current) audio.current.playbackRate = v; };

  return (
    <div className="tr-player">
      <div className="tr-row">
        <button type="button" className="tr-btn primary" onClick={toggle}>
          {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}{playing ? '멈추기' : label}
        </button>
        <div className="tr-pace" role="group" aria-label="재생 속도">
          {PACES.map(([v, l]) => <button key={v} type="button" aria-pressed={pace === v} onClick={() => choosePace(v)}>{l}</button>)}
        </div>
        <label className="tr-vol" title="음량"><Volume2 size={17} />
          <input type="range" min={0} max={1} step={0.05} value={volume} aria-label="음량"
            onChange={e => { const v = Number(e.target.value); setVolume(v); setGlobalAudioVolume(v); if (audio.current) audio.current.volume = v; }} />
        </label>
      </div>
      <div className="tr-time">
        <span>{clock(t.now)}</span>
        <input type="range" min={0} max={t.all || 1} step={0.1} value={Math.min(t.now, t.all || 1)} disabled={!t.all} aria-label="재생 위치"
          onChange={e => { if (audio.current) audio.current.currentTime = Number(e.target.value); }} />
        <span>{clock(t.all)}</span>
      </div>
      {error && <p className="tr-note" role="alert">음원을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 열어 주세요.</p>}
    </div>
  );
}

export function Script({ text }: { text: string }) {
  return (
    <div className="tr-script"><h3>듣기 원문</h3>
      {scriptLines(text).map((l, i) => <p key={i}>{l.who && <b>{l.who}</b>}{l.text}</p>)}
    </div>
  );
}

/* ---------- 읽기 지문 ----------
   하이라이트가 DOM 을 직접 고치므로, 지문이 바뀔 때만 다시 그리도록 memo 로 감싼다. */
const Passage = memo(function Passage({ text, title, image, testId, passageKey }: { text: string; title: string; image: string; testId: string; passageKey: string }) {
  const body = useMemo(() => renderDailyLifePassage(text) || <div className="tr-text">{text}</div>, [text]);
  return (
    <div className="tr-passage">
      {title && <h2 className="tr-title">{title}</h2>}
      {image && <img className="tr-photo" src={image} alt="" />}
      <ReadingReviewPassage passageText={text} testId={testId} passageKey={passageKey} maxHeight="none" language="ko">{body}</ReadingReviewPassage>
    </div>
  );
});

function Cloze({ it, rec, set }: { it: ReviewItem; rec: Rec; set: SetRec }) {
  const box = useRef<HTMLDivElement>(null);
  const { normalizedPassage, blanks } = it.cloze!;
  // 줄이 바뀌어도 빈칸이 든 단어가 갈라지지 않게 단어 단위로 묶는다
  const words = normalizedPassage.split(/(\s+)/);
  const move = (id: number, step: number) => {
    const list = [...(box.current?.querySelectorAll<HTMLInputElement>('input') || [])];
    list[list.findIndex(e => e.dataset.id === String(id)) + step]?.focus();
  };
  return (
    <div className="tr-cloze" ref={box}>
      {words.map((w, i) => !/\[\d+\]/.test(w) ? w : (
        <span className="tr-word" key={i}>
          {w.split(/(\[\d+\])/).map((bit, j) => {
            const id = /^\[(\d+)\]$/.exec(bit)?.[1];
            const b = id != null ? blanks.find(x => x.id === Number(id)) : undefined;
            if (!b) return bit;
            const ok = blankRight(it, rec, b.id), val = rec.blanks?.[b.id] || '';
            return (
              <span key={j}>
                <input data-id={b.id} className={`tr-blank${rec.done ? (ok ? ' ok' : ' bad') : ''}`} style={{ width: `${b.maxLength + 1.2}ch` }} maxLength={b.maxLength}
                  value={val} readOnly={!!rec.done} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-label={`${it.start + b.id}번 빈칸, ${b.maxLength}글자`}
                  onChange={e => { const v = e.target.value; set({ blanks: { ...rec.blanks, [b.id]: v } }); if (v.length === b.maxLength) move(b.id, 1); }}
                  onKeyDown={e => { if (e.key === 'Backspace' && !val) { e.preventDefault(); move(b.id, -1); } if (e.key === 'Enter') { e.preventDefault(); move(b.id, 1); } }} />
                {rec.done && !ok && <span className="tr-fix">{b.answer}</span>}
              </span>
            );
          })}
        </span>
      ))}
    </div>
  );
}

function Post({ image, name, text }: { image?: string; name: string; text: string }) {
  if (!text) return null;
  return <div className="tr-post stack"><div className="tr-who">{image && <img src={image} alt="" />}<b>{name}</b></div><p>{text}</p></div>;
}

/* ---------- 왼쪽: 읽거나 들을 자료 ---------- */
export function Material({ it, rec, set, testId, passageKey }: { it: ReviewItem; rec: Rec; set: SetRec; testId: string; passageKey: string }) {
  const { q } = it;
  const said = /interview/i.test(it.type) ? interviewText(it) : it.scriptText || q.questionText;
  if (it.kind === 'blanks') return (
    <>
      {it.passageTitle && <h2 className="tr-title">{it.passageTitle}</h2>}
      {it.cloze?.blanks.length ? <Cloze it={it} rec={rec} set={set} /> : <p className="tr-text">{it.passageText || '지문이 아직 등록되지 않았어요.'}</p>}
    </>
  );
  if (it.kind === 'sentence') return (
    <>
      <h2 className="tr-title">Make an appropriate sentence.</h2>
      {q.context && <p className="tr-context">{q.context}</p>}
      <Post image={q.avatar1ImageUrl} name="Question" text={q.questionText} />
      {q.avatar2ImageUrl && <div className="tr-post stack"><div className="tr-who"><img src={q.avatar2ImageUrl} alt="" /><b>Answer</b></div><p className="tr-note">단어를 놓아 대답을 완성하세요.</p></div>}
    </>
  );
  if (it.kind === 'essay') {
    if (/email/i.test(it.type)) {
      const e = buildEmailWritingQuestion(q)!;
      return (
        <>
          {e.emailScenario && <p className="tr-context">{e.emailScenario}</p>}
          <p className="tr-stem">{e.emailInstruction || 'Write an email.'}</p>
          {!!e.emailBullets.length && <ul className="tr-bullets">{e.emailBullets.map((b: string, i: number) => <li key={i}>{b}</li>)}</ul>}
          <dl className="tr-mail">{e.emailTo && <><dt>To</dt><dd>{e.emailTo}</dd></>}{e.emailSubject && <><dt>Subject</dt><dd>{e.emailSubject}</dd></>}</dl>
        </>
      );
    }
    const d = buildAcademicDiscussionProps(q);
    const people = [
      { name: d.professorName || 'Professor', image: q.professorImageUrl, text: d.professorMessage },
      { name: d.student1Name || 'Student 1', image: q.student1ImageUrl, text: d.student1Message },
      { name: d.student2Name || 'Student 2', image: q.student2ImageUrl, text: d.student2Message },
    ];
    const faces = discussionAvatars(people);
    return (
      <>
        {(q.context || q.questionText) && <p className="tr-context">{q.context || q.questionText}</p>}
        {people.map((p, i) => <Post key={i} image={faces[i]} name={p.name} text={p.text} />)}
      </>
    );
  }
  if (it.kind === 'speak') return (
    <>
      {q.context && <p className="tr-context">{q.context}</p>}
      {/* 진행자 영상이 있어도 사진이 있으면 다른 시험과 똑같이 사진과 [문제 듣기]로 보이고, 소리는 영상에서 낸다 */}
      {it.imageUrl ? <img className="tr-photo" src={it.imageUrl} alt="" /> : q.videoUrl && <video key={q.videoUrl} className="tr-video" src={q.videoUrl} controls playsInline preload="metadata" />}
      {(it.imageUrl || !q.videoUrl) && (it.audioUrl || q.videoUrl ? <Player key={it.audioUrl || q.videoUrl} url={it.audioUrl || q.videoUrl} label="문제 듣기" /> : <p className="tr-note">이 문제에는 음원이 없어요.</p>)}
      {rec.done ? said && <Script text={said} /> : <p className="tr-note">[예시 답안 보기]를 누르면 문장이 나와요.</p>}
    </>
  );
  if (it.section === 'Listening') return (
    <>
      {it.imageUrl && <img className="tr-photo" src={it.imageUrl} alt="" />}
      {it.audioUrl ? <Player key={it.audioUrl} url={it.audioUrl} label="문제 듣기" /> : <p className="tr-context tr-note">이 문제에는 음원이 없어요.{it.scriptText ? ' 원문을 읽고 풀어 보세요.' : ''}</p>}
      {rec.done || !it.audioUrl ? it.scriptText && <Script text={it.scriptText} /> : <p className="tr-note">답을 고르면 듣기 원문이 나와요.</p>}
    </>
  );
  return it.passageText
    ? <Passage key={passageKey} text={it.passageText} title={it.passageTitle} image={it.imageUrl} testId={testId} passageKey={passageKey} />
    : <p className="tr-note">지문이 아직 등록되지 않았어요.</p>;
}

/* ---------- 오른쪽: 답 ---------- */
export function Choices({ it, rec, set }: { it: ReviewItem; rec: Rec; set: SetRec }) {
  if (!it.options.length) return <p className="tr-note">보기가 아직 등록되지 않은 문제예요.</p>;
  return (
    <div className="tr-opts" role="group" aria-label="보기">
      {it.options.map((o, i) => {
        const cls = !rec.done || it.answer < 0 ? '' : i === it.answer ? ' correct' : i === rec.pick ? ' wrong' : '';
        return (
          <button key={i} type="button" className={`tr-opt${cls}`} aria-disabled={rec.done ? true : undefined} aria-pressed={rec.pick === i}
            onClick={() => { if (!rec.done) set({ pick: i, done: 1 }); }}>
            <span className="tr-letter">{LETTERS[i]}</span><span>{o}</span>{cls === ' correct' && <span className="sr-only">정답</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Sentence({ it, rec, set }: { it: ReviewItem; rec: Rec; set: SetRec }) {
  const { parts, bank } = it.sentence!;
  const need = parts.filter(p => !p.fixed).length;
  const slots = Array.from({ length: need }, (_, i) => rec.slots?.[i] ?? -1);
  const shown = sentenceOf(it, rec);
  const put = (w: number) => { const i = slots.indexOf(-1); if (i >= 0) set({ slots: slots.map((s, j) => (j === i ? w : s)) }); };
  let n = 0;
  return (
    <>
      <div className="tr-slots" aria-label="문장">
        {parts.map((p, i) => {
          // 문장 맨 앞 글자는 무엇을 놓든 대문자로 보인다
          if (p.fixed) return <span key={i}>{i ? p.text : capFirst(p.text)}</span>;
          const at = n++, ok = shown[i]?.toLowerCase() === p.text.toLowerCase();
          return (
            <button key={i} type="button" className={`tr-slot${rec.done ? (ok ? ' ok' : ' bad') : ''}`} disabled={!!rec.done || slots[at] < 0}
              aria-label={shown[i] ? `${at + 1}번째 자리: ${shown[i]}, 누르면 빼기` : `${at + 1}번째 빈자리`} onClick={() => set({ slots: slots.map((s, j) => (j === at ? -1 : s)) })}>
              {(i ? shown[i] : shown[i] && capFirst(shown[i]!)) || '\u00a0'}
            </button>
          );
        })}
        <span>{it.q.sentenceEnding || /[?.!]$/.exec(it.answerText)?.[0] || '.'}</span>
      </div>
      <div className="tr-bank" role="group" aria-label="단어">
        {bank.map((w, i) => <button key={i} type="button" className="tr-token" disabled={!!rec.done || slots.includes(i)} onClick={() => put(i)}>{w}</button>)}
      </div>
    </>
  );
}

function Score({ score }: { score: NonNullable<Rec['score']> }) {
  return (
    <div className="tr-result">
      <p className="tr-band">AI 채점 <b>{score.band.toFixed(1)}</b> / 6</p>
      {score.transcript && <p className="tr-note">인식된 말: “{score.transcript}”</p>}
      <ul className="tr-lines">{score.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
    </div>
  );
}

export function Essay({ it, rec, set }: { it: ReviewItem; rec: Rec; set: SetRec }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const text = rec.text || '', words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const discussion = /discussion/i.test(it.type), scorable = discussion || /email/i.test(it.type);
  const grade = async () => {
    setBusy(true); setError('');
    try {
      const r = await scoreWritingQuestion(it.start, discussion ? 'Academic Discussion' : 'Write an Email', it.q, text, it.q.modelAnswer);
      if (r.unavailableReason) throw new Error(r.unavailableReason);
      set({ done: 1, score: { band: r.band, lines: [r.feedback, ...r.dimensions.map(d => d.feedback)].filter(Boolean) } });
    } catch (e: any) { setError(e?.message || '잠시 뒤 다시 시도해 주세요.'); }
    setBusy(false);
  };
  return (
    <>
      <textarea className="tr-area" value={text} spellCheck={false} aria-label={`${it.label}번 답`} placeholder="여기에 답을 쓰세요." onChange={e => set({ text: e.target.value })} />
      <p className="tr-count">{words}단어{discussion ? ' / 100단어 이상' : ''}</p>
      {scorable && <button type="button" className="tr-btn" disabled={busy || words < 5} onClick={grade}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}{busy ? '채점하는 중' : 'AI 채점'}</button>}
      {error && <p className="tr-result bad" role="alert">채점하지 못했어요. {error}</p>}
      {rec.score && <Score score={rec.score} />}
    </>
  );
}

/** 말하는 시간(초). 실전 화면과 같이 문제에 적힌 값이 없으면 인터뷰 45초, 따라 말하기는 문장 길이에 따라 8 · 10 · 12초 */
export const speakLimit = (it: ReviewItem) => Number(it.q.duration) || (/interview/i.test(it.type) ? 45 : repeatSeconds(it.scriptText || it.q.questionText));
const RING = 2 * Math.PI * 62;
export function Ring({ left, limit, label }: { left: number; limit: number; label?: string }) {
  return (
    <div className="tr-ring" role="timer" aria-label={`남은 시간 ${Math.ceil(left)}초`}>
      <svg viewBox="0 0 140 140" aria-hidden="true"><circle cx="70" cy="70" r={62} /><circle className="on" cx="70" cy="70" r={62} strokeDasharray={RING} strokeDashoffset={RING * (1 - left / limit)} /></svg>
      <div><b>{Math.ceil(left)}</b>{label && <span>{label}</span>}</div>
    </div>
  );
}

/** onTime 을 주면 남은 시간을 부모가 그리고(문제은행의 큰 타이머), 없으면 녹음 버튼 옆에 작게 그린다 */
export function Speak({ it, rec, set, onTime }: { it: ReviewItem; rec: Rec; set: SetRec; onTime?: (left: number) => void }) {
  const mic = useAudioRecorder(), { transcribe } = useStt();
  const [sec, setSec] = useState(0), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const interview = /interview/i.test(it.type), limit = speakLimit(it), left = Math.max(0, limit - sec);
  const stop = useRef(mic.stopRecording); stop.current = mic.stopRecording;
  const tell = useRef(onTime); tell.current = onTime;
  useEffect(() => {
    if (!mic.isRecording) return;
    setSec(0);
    const from = Date.now(), id = setInterval(() => setSec((Date.now() - from) / 1000), 100);
    return () => { clearInterval(id); setSec(0); }; // 다음 녹음이 0초부터 시작하게 한다
  }, [mic.isRecording]);
  useEffect(() => {
    if (!mic.isRecording) return;
    tell.current?.(left);
    if (!left) stop.current();
  }, [mic.isRecording, left]);

  const grade = async () => {
    if (!mic.audioBlob) return;
    setBusy(true); setError('');
    try {
      if (!(interview ? interviewText(it) : it.scriptText || it.q.questionText)) throw new Error('이 문제는 원문이 아직 없어서 채점할 수 없어요.');
      const heard = await transcribe(mic.audioBlob);
      if (!heard?.text?.trim()) throw new Error('목소리를 알아듣지 못했어요. 조금 더 크게 다시 녹음해 보세요.');
      if (interview) {
        const r = await scoreInterview(it.start, interviewText(it) || it.q.questionText, heard.text, { wpm: calculateWpm(heard.words || [], heard.duration), totalPauseSec: calculateTotalPause(heard.words || []), durationSec: heard.duration });
        if (r.unavailableReason) throw new Error(r.unavailableReason);
        const d = r.dimensions;
        set({ done: 1, score: { band: r.band, transcript: heard.text, lines: [r.feedback, d.delivery.feedback, d.fluency.feedback, d.topicDevelopment.feedback].filter(Boolean) } });
      } else {
        const r = scoreListenRepeat(it.start, it.scriptText || it.q.questionText, heard.text);
        if (r.unavailableReason) throw new Error(r.unavailableReason);
        set({ done: 1, score: { band: r.band, transcript: heard.text, lines: [`문장을 ${Math.round(r.accuracy <= 1 ? r.accuracy * 100 : r.accuracy)}% 정확하게 따라 했어요.`] } });
      }
    } catch (e: any) { setError(e?.message || '잠시 뒤 다시 시도해 주세요.'); }
    setBusy(false);
  };
  return (
    <div className="tr-rec">
      <div className="tr-row">
        {!onTime && <Ring left={mic.isRecording ? left : limit} limit={limit} />}
        {mic.isRecording
          ? <><button type="button" className="tr-btn primary" onClick={mic.stopRecording}><Square size={14} fill="currentColor" />녹음 끝내기</button><span className="tr-live"><i />녹음 중</span></>
          : <button type="button" className="tr-btn primary" disabled={mic.status === 'requesting'} onClick={mic.startRecording}>{mic.audioUrl ? <RotateCcw size={16} /> : <Mic size={16} />}{mic.audioUrl ? '다시 녹음' : '녹음 시작'}</button>}
        {mic.audioBlob && !mic.isRecording && <button type="button" className="tr-btn" disabled={busy} onClick={grade}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}{busy ? '채점하는 중' : 'AI 채점'}</button>}
      </div>
      {mic.audioUrl && !mic.isRecording && <audio controls src={mic.audioUrl} />}
      {(mic.error || error) && <p className="tr-result bad" role="alert">{mic.error || error}</p>}
      {rec.score && <Score score={rec.score} />}
    </div>
  );
}
