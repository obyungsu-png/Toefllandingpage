/** 관리자용: Build a Sentence 를 한 문장씩 넣고 고친다. 단어를 눌러 고정하고, 단어 사이를 눌러 한 조각으로 묶는다 */
import { Fragment, useEffect, useMemo, useState } from 'react';
import { Loader2, Pin, Plus, Scissors, Trash2 } from 'lucide-react';
import { Modal } from '../review/TpoReview';
import { capFirst, loose } from '../review/reviewModel';
import { itemsOf, loadSet, makeId, saveSet, type BankMeta, type BankQuestion, type BankSet } from './bankStore';

const TYPE = 'Build a Sentence';
type End = '.' | '?' | '!';
interface Row {
  /** 화면에서만 쓰는 번호 */
  uid: number;
  prompt: string;
  answer: string;
  /** joins[i]: i 번째 단어와 다음 단어가 한 조각 */
  joins: boolean[];
  /** 단어마다 고정 여부. 한 조각 안의 단어는 늘 같다 */
  fixed: boolean[];
  /** 정답에는 없고 단어 은행에만 넣는 헷갈리는 단어 */
  extra: string;
  explanation: string;
  /** 원래 문제의 다른 칸(사진 등)은 그대로 둔다 */
  base: Partial<BankQuestion>;
}

let next = 1;
/** 소문자로 친 'i', "i'm" 은 'I' 로 */
const fixI = (s: string) => s.replace(/(^|\s)i(?=$|\s|['\u2019])/g, '$1I');
const tokensOf = (answer: string) => fixI(answer.trim().replace(/[.?!]+$/, '')).split(/\s+/).filter(Boolean);
const endOf = (answer: string): End => (/[?!.]$/.exec(answer.trim())?.[0] as End) || '.';
const blank = (): Row => ({ uid: next++, prompt: '', answer: '', joins: [], fixed: [], extra: '', explanation: '', base: {} });

/** 저장된 문제를 편집 줄로. 정답 문장을 단어 은행 조각과 맞춰 묶음과 고정을 되살린다 (연습 화면과 같은 방식) */
function rowOf(q: BankQuestion): Row {
  const answer = String(q.correctAnswer || '').trim(), tokens = tokensOf(answer);
  const words = (Array.isArray(q.words) ? q.words : []).map((w: unknown) => String(w).trim()).filter(Boolean)
    .map((w: string) => (/^\[.*\]$/.test(w) ? { text: w.slice(1, -1), fixed: true, used: false } : { text: w, fixed: false, used: false }));
  const joins = tokens.slice(1).map(() => false), fixed = tokens.map(() => false);
  for (let i = 0; i < tokens.length;) {
    let hit: (typeof words)[number] | undefined, len = 1;
    for (let n = Math.min(6, tokens.length - i); n > 0 && !hit; n--) {
      const chunk = loose(tokens.slice(i, i + n).join(' '));
      hit = words.find(w => !w.used && loose(w.text) === chunk);
      len = n;
    }
    if (hit) hit.used = true;
    // 단어 은행에 없는 단어는 연습 화면에서 고정으로 나온다
    for (let k = 0; k < len; k++) { fixed[i + k] = hit ? hit.fixed : true; if (k) joins[i + k - 1] = true; }
    i += len;
  }
  const extra = words.filter(w => !w.used && !w.fixed).map(w => w.text).join(', ');
  return { uid: next++, prompt: String(q.questionText || ''), answer, joins, fixed, extra, explanation: String(q.explanation || ''), base: q };
}

/** 단어 사이 묶음을 조각 목록으로 */
function chunksOf(r: Row) {
  const tokens = tokensOf(r.answer), out: { start: number; words: string[]; fixed: boolean }[] = [];
  tokens.forEach((w, i) => {
    if (i && r.joins[i - 1]) out[out.length - 1].words.push(w);
    else out.push({ start: i, words: [w], fixed: false });
  });
  for (const c of out) c.fixed = c.words.every((_, k) => r.fixed[c.start + k]);
  return out;
}

/** 정답 문장을 고치면 같은 단어의 고정 · 묶음은 그대로 둔다 */
function retype(r: Row, answer: string): Row {
  const old = tokensOf(r.answer), now = tokensOf(answer), low = (s: string) => s.toLowerCase();
  const pinned = new Set(old.filter((_, i) => r.fixed[i]).map(low));
  const tied = new Set(old.slice(1).map((w, i) => (r.joins[i] ? `${low(old[i])} ${low(w)}` : '')).filter(Boolean));
  return { ...r, answer, fixed: now.map(w => pinned.has(low(w))), joins: now.slice(1).map((w, i) => tied.has(`${low(now[i])} ${low(w)}`)) };
}

function questionOf(r: Row, n: number, id: string): BankQuestion {
  const end = endOf(r.answer), body = tokensOf(r.answer).join(' ');
  const words = [...chunksOf(r).map(c => (c.fixed ? `[${c.words.join(' ')}]` : c.words.join(' '))), ...r.extra.split(',').map(w => w.trim()).filter(Boolean)];
  return {
    ...r.base, id, questionNumber: n, questionType: TYPE,
    questionText: r.prompt.trim(), correctAnswer: capFirst(body) + end, words,
    sentenceEnding: end === '!' ? undefined : end,
    explanation: r.explanation.trim() || undefined,
  } as BankQuestion;
}

/** 학생 화면 미리 보기 — 연습 화면과 같은 계산을 쓴다 */
function Preview({ q }: { q: BankQuestion }) {
  const it = useMemo(() => itemsOf({ meta: { section: 'Writing', id: 'preview' }, questions: [q] })[0], [q]);
  if (!it?.sentence) return <p className="tr-note">옮길 단어가 하나 이상 있어야 해요.</p>;
  return (
    <div className="qb-ed-preview" aria-label="학생 화면 미리 보기">
      <p>{it.sentence.parts.map((p, i) => <Fragment key={i}>{i > 0 && ' '}{p.fixed ? <b>{i ? p.text : capFirst(p.text)}</b> : <span className="qb-ed-gap" />}</Fragment>)}{/[?!.]$/.exec(it.answerText)?.[0] || '.'}</p>
      <div>{it.sentence.bank.map((w, i) => <span key={i} className="qb-ed-token">{w}</span>)}</div>
    </div>
  );
}

export function SentenceEditor({ meta, date, onClose, onSaved }: { meta?: BankMeta; date?: string; onClose: () => void; onSaved: (m: BankMeta) => void }) {
  const [set, setSet] = useState<BankSet | null>(null);
  const [rows, setRows] = useState<Row[] | null>(meta ? null : [blank()]);
  const [title, setTitle] = useState(''), [day, setDay] = useState(date || new Date().toLocaleDateString('sv'));
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!meta) return;
    loadSet(meta.id).then(s => {
      if (!s) { setError('자료를 찾지 못했어요.'); return; }
      setSet(s); setRows(s.questions.length ? s.questions.map(rowOf) : [blank()]);
    }).catch(() => setError('문제를 불러오지 못했어요.'));
  }, [meta]);

  const edit = (uid: number, f: (r: Row) => Row) => { setDirty(true); setRows(rs => rs!.map(r => (r.uid === uid ? f(r) : r))); };
  const close = () => { if (busy) return; if (dirty && !window.confirm('저장하지 않은 내용이 있어요. 닫을까요?')) return; onClose(); };

  const save = async () => {
    if (!rows) return;
    const used = rows.filter(r => r.prompt.trim() || r.answer.trim());
    const bad = used.findIndex(r => tokensOf(r.answer).length < 2 || chunksOf(r).every(c => c.fixed));
    if (!used.length) { setError('문장을 하나 이상 넣어 주세요.'); return; }
    if (bad >= 0) { setError(`${bad + 1}번: 정답 문장을 두 단어 이상 넣고, 학생이 옮길 단어를 하나 이상 남겨 주세요.`); return; }
    if (!meta && !title.trim()) { setError('묶음 제목을 넣어 주세요.'); return; }
    setBusy(true); setError('');
    try {
      const taken = new Set(used.map(r => String(r.base.id || '')).filter(Boolean));
      let n = 0;
      const fresh = () => { do n++; while (taken.has(`q${n}`)); taken.add(`q${n}`); return `q${n}`; };
      const questions = used.map((r, i) => questionOf(r, i + 1, String(r.base.id || '') || fresh()));
      let base: BankSet;
      if (set) base = set;
      else {
        const m = { section: 'Writing' as const, type: TYPE, date: day, title: title.trim() };
        const id = makeId(m);
        if (await loadSet(id)) throw new Error('같은 날짜와 제목의 Build a Sentence 묶음이 이미 있어요. 제목을 바꿔 주세요.');
        base = { meta: { ...m, id, count: 0, updatedAt: '' }, questions: [] };
      }
      const saved = await saveSet({ ...base, questions });
      onSaved(saved.meta);
    } catch (e: any) { setError(e?.message || '저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); setBusy(false); }
  };

  return (
    <Modal title={meta ? `${meta.title} · 문장 고치기` : 'Build a Sentence 새 묶음'} onClose={close}>
      {!meta && <div className="qb-ed-meta">
        <label className="qb-field">제목<input value={title} placeholder="예: Campus Sentence Practice 12" onChange={e => { setTitle(e.target.value); setDirty(true); }} /></label>
        <label className="qb-field">날짜<input type="date" value={day} onChange={e => e.target.value && setDay(e.target.value)} /></label>
      </div>}
      <ul className="tr-lines qb-help">
        <li>정답 문장을 쓰면 단어 조각이 생겨요. 맨 앞 글자는 학생 화면에서 늘 대문자로 보여요.</li>
        <li>단어를 누르면 <b>고정</b>돼서 학생이 옮길 필요 없이 제자리에 보여요. 다시 누르면 풀려요.</li>
        <li>단어 사이의 <Plus size={12} style={{ display: 'inline', verticalAlign: '-1px' }} /> 를 누르면 두 단어가 한 조각(예: do you)이 되고, <Scissors size={12} style={{ display: 'inline', verticalAlign: '-1px' }} /> 를 누르면 다시 나뉘어요.</li>
      </ul>
      {!rows ? <p className="qb-empty">{error || '문제를 불러오는 중이에요.'}</p> : <>
        {rows.map((r, ri) => {
          const chunks = chunksOf(r), q = questionOf(r, ri + 1, String(r.base.id || `q${ri + 1}`)), end = endOf(r.answer);
          return (
            <section key={r.uid} className="qb-ed-row" aria-label={`${ri + 1}번 문장`}>
              <header><span className="tr-qnum">{ri + 1}</span>
                <button type="button" className="tr-btn icon" aria-label={`${ri + 1}번 문장 지우기`} title="이 문장 지우기" onClick={() => { setDirty(true); setRows(rows.length > 1 ? rows.filter(x => x.uid !== r.uid) : [blank()]); }}><Trash2 size={16} /></button>
              </header>
              <label className="qb-field">상대방이 하는 말
                <input value={r.prompt} placeholder="예: The opening event of the new library is next month." onChange={e => edit(r.uid, x => ({ ...x, prompt: e.target.value }))} />
              </label>
              <label className="qb-field">정답 문장
                <input value={r.answer} placeholder="예: Do you know if there will be food at the event?" onChange={e => edit(r.uid, x => retype(x, e.target.value))} />
              </label>
              <div className="qb-ed-end" role="group" aria-label="끝 부호">
                {(['.', '?', '!'] as const).map(p => <button key={p} type="button" aria-pressed={end === p} disabled={!r.answer.trim()}
                  onClick={() => edit(r.uid, x => ({ ...x, answer: x.answer.trim().replace(/[.?!]+$/, '') + p }))}>{p === '.' ? '마침표 .' : p === '?' ? '물음표 ?' : '느낌표 !'}</button>)}
              </div>
              {!!chunks.length && <div className="qb-ed-chips" aria-label="단어 조각">
                {chunks.map((c, ci) => (
                  <Fragment key={c.start}>
                    {ci > 0 && <button type="button" className="qb-ed-link" title="앞 조각과 묶기" aria-label={`${chunks[ci - 1].words.join(' ')} 와 ${c.words.join(' ')} 묶기`}
                      onClick={() => edit(r.uid, x => { const joins = [...x.joins]; joins[c.start - 1] = true; const all = chunks[ci - 1].fixed && c.fixed; const fixed = x.fixed.map((f, i) => (i >= chunks[ci - 1].start && i < c.start + c.words.length ? all : f)); return { ...x, joins, fixed }; })}><Plus size={13} /></button>}
                    <span className={`qb-ed-chunk${c.fixed ? ' pinned' : ''}`}>
                      {c.words.map((w, k) => (
                        <Fragment key={k}>
                          {k > 0 && <button type="button" className="qb-ed-link on" title="여기서 나누기" aria-label={`${c.words[k - 1]} 와 ${w} 나누기`}
                            onClick={() => edit(r.uid, x => { const joins = [...x.joins]; joins[c.start + k - 1] = false; return { ...x, joins }; })}><Scissors size={13} /></button>}
                          <button type="button" className="qb-ed-word" aria-pressed={c.fixed} title={c.fixed ? '고정 풀기' : '고정하기'}
                            onClick={() => edit(r.uid, x => ({ ...x, fixed: x.fixed.map((f, i) => (i >= c.start && i < c.start + c.words.length ? !c.fixed : f)) }))}>
                            {c.fixed && k === 0 && <Pin size={12} />}{ci === 0 && k === 0 ? capFirst(w) : w}
                          </button>
                        </Fragment>
                      ))}
                    </span>
                  </Fragment>
                ))}
              </div>}
              <label className="qb-field">헷갈리게 넣을 단어 <small>선택 · 쉼표로 구분, 정답에는 쓰이지 않아요</small>
                <input value={r.extra} placeholder="예: did, when" onChange={e => edit(r.uid, x => ({ ...x, extra: e.target.value }))} />
              </label>
              <details className="qb-intro"><summary>해설 {r.explanation ? '고치기' : '넣기'} (선택)</summary>
                <textarea className="tr-area qb-ed-exp" value={r.explanation} onChange={e => edit(r.uid, x => ({ ...x, explanation: e.target.value }))} />
              </details>
              {tokensOf(r.answer).length > 1 && <Preview q={q} />}
            </section>
          );
        })}
        <button type="button" className="tr-btn" onClick={() => { setDirty(true); setRows([...rows, blank()]); }}><Plus size={16} />문장 추가</button>
        {error && <p className="tr-result bad" role="alert">{error}</p>}
        <div className="tr-row">
          <button type="button" className="tr-btn primary" disabled={busy} onClick={save}>{busy && <Loader2 size={16} className="animate-spin" />}{busy ? '저장하는 중' : `${rows.filter(r => r.prompt.trim() || r.answer.trim()).length}문장 저장`}</button>
          <button type="button" className="tr-btn" disabled={busy} onClick={close}>닫기</button>
        </div>
      </>}
    </Modal>
  );
}
