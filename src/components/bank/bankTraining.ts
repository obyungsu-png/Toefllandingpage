/**
 * 문제은행(Test 탭) 문제를 전문훈련(Training 탭)에서 쓰는 모양으로 바꾼다.
 * 저장된 자료는 고치지 않고, 읽어 온 뒤 화면에서만 바꾼다.
 */
import type { TPOQuestion } from '../ContentManagement';
import { itemsOf, type BankSet } from './bankStore';
import { buildReview, hashOf, loose, type ReviewItem, type SectionName } from '../review/reviewModel';
import { getCompleteWordsBlankCount, isCompleteWordsType, normalizeCompleteWordsPassage } from '../../utils/readingQuestionUtils';

export type Difficulty = '쉬움' | '보통' | '어려움';
export type TrainingQuestion = TPOQuestion & {
  /** YYYY-MM-DD. 날짜를 모르면 빈 값 */
  bankDate?: string;
  /** 문장 만들기에서 정답에 쓰이지 않는 단어 */
  extraWords?: string[];
  /** 하이라이트를 문제별로 따로 저장하는 열쇠 */
  highlightKey?: string;
  /** 미리 써 둔 해설을 찾는 곳 (예: tpo:3). 문제은행 문제는 id 로 찾는다 */
  noteScope?: string;
  /** 순서를 바꾸기 전, 등록된 그대로의 단어 은행 */
  sourceWords?: string[];
};

/** 훈련 유형 이름 → 문제은행 유형 이름 (나머지는 이름이 같다) */
const BANK_TYPE: Record<string, string> = { 'Short Conversation': 'Campus Conversation', 'Academic Talk': 'Academic Lecture' };
export const bankTypeOf = (trainingType: string) => BANK_TYPE[trainingType] || trainingType;

// ─── 난이도 ──────────────────────────────────────────────────────────────────

const plain = (s: unknown) => String(s ?? '').replace(/\[([^\]:]+)(?::\d+)?\]/g, '$1');
const wordsOf = (s: unknown): string[] => plain(s).match(/[A-Za-z0-9'\u2019]+/g) || [];
const syllables = (w: string) => Math.max(1, (w.toLowerCase().replace(/[^a-z]/g, '').replace(/e$/, '').match(/[aeiouy]+/g) || []).length);
/** 글의 학년 수준(Flesch-Kincaid). 문장이 길고 긴 단어가 많을수록 높다 */
export function gradeOf(text: string): number {
  const words = wordsOf(text), sentences = Math.max(1, (plain(text).match(/[.!?]+(\s|$)/g) || []).length);
  if (!words.length) return 0;
  return 0.39 * words.length / sentences + 11.8 * words.reduce((n, w) => n + syllables(w), 0) / words.length - 15.59;
}
/** 값이 easy 이하면 쉬움, normal 이하면 보통, 그보다 크면 어려움 */
const level = (n: number, easy: number, normal: number): Difficulty => (n <= easy ? '쉬움' : n <= normal ? '보통' : '어려움');

/** 객관식 질문이 묻는 것. 어휘 · 주제는 쉽고, 추론 · 문장 넣기 · 말한 의도는 어렵다 */
function stemLevel(section: SectionName, type: string, stem: string): Difficulty {
  const s = stem.toLowerCase();
  if (/could be added|best fit|following sentence/.test(s)) return '어려움';
  if (/closest in meaning|\b(word|phrase|term)\b.*\b(mean|refer)/.test(s)) return '쉬움';
  if (/\bNOT\b|\bEXCEPT\b/.test(stem)) return '보통';
  if (/infer|\bimpl(y|ies|ied)\b|suggest|likely|probably|conclude|attitude/.test(s)) return '어려움';
  if (/\bmain(ly)?\b|\bprimar(y|ily)\b|purpose of (the|this) (email|message|notice|post|announcement|talk|conversation|article|letter|text)/.test(s)) return type === 'Read an Academic Passage' ? '보통' : '쉬움';
  if (section === 'Listening' && /^why (does|did) .*\b(mention|refer|say|talk about|bring up|describe|compare|ask)\b|\bmean when\b/.test(s)) return '어려움';
  return '보통';
}

/**
 * 난이도 규칙 (자료에 난이도가 적혀 있으면 그 값을 쓴다)
 * - 지문 · 대화 · 공지 · 강의: 질문이 묻는 것 (stemLevel)
 * - Listen and Response: 들려주는 말의 단어 수 7 / 9
 * - Build a Sentence: 정답 문장의 단어 수 8 / 10
 * - Complete Words · Email · Discussion: 글의 학년 수준
 * - Listen and Repeat: 1–2번 쉬움, 3–5번 보통, 6–7번 어려움 / Interview: 1번 쉬움, 2번 보통, 3–4번 어려움 (TPO 와 같은 기준)
 */
export function difficultyOf(section: SectionName, type: string, q: any): Difficulty {
  if (q.difficulty === '쉬움' || q.difficulty === '보통' || q.difficulty === '어려움') return q.difficulty;
  const n = parseInt(String(q.questionNumber), 10) || 1;
  switch (type) {
    case 'Complete Words': return level(gradeOf(q.passageText), 13.5, 15.5);
    case 'Write an Email': return level(gradeOf([q.emailScenario, ...(q.emailBullets || [])].join('. ')), 7.5, 9);
    case 'Academic Discussion': return level(gradeOf([q.professorMessage, q.student1Message, q.student2Message].join(' ')), 11, 12.7);
    case 'Build a Sentence': return level(wordsOf(q.correctAnswer).length, 8, 10);
    case 'Listen and Response': return level(wordsOf(q.scriptText).length, 7, 9);
    case 'Listen and Repeat': return level(n, 2, 5);
    case 'Take an Interview': return level(n, 1, 2);
    default: return stemLevel(section, type, String(q.questionText || ''));
  }
}

// ─── 변환 ────────────────────────────────────────────────────────────────────

function convert(set: BankSet, it: ReviewItem): TrainingQuestion | null {
  const { q } = it, { section, type, id, date } = set.meta;
  if (q.placeholder) return null;
  if (section === 'Listening' && !it.audioUrl) return null;
  const out: TrainingQuestion = {
    ...q,
    id: `${id}#${q.id || q.questionNumber}`,
    questionText: q.questionText || '',
    difficulty: difficultyOf(section, type, q),
    passageText: it.passageText || undefined, passageTitle: it.passageTitle || undefined,
    scriptText: it.scriptText || undefined, audioUrl: it.audioUrl || undefined, imageUrl: it.imageUrl || undefined,
    bankDate: /^\d{4}-\d{2}/.test(date) ? date : '',
  };
  if (it.kind === 'choice') {
    if (it.answer < 0) return null;
    out.options = it.options;
    out.correctAnswer = it.options[it.answer];
  } else if (it.kind === 'blanks') {
    if (!it.cloze?.blanks.length) return null;
  } else if (it.kind === 'sentence') {
    if (!it.sentence) return null;
    out.sentenceEnding = q.sentenceEnding || (/\?\s*$/.test(String(q.correctAnswer)) ? '?' : '.');
  } else if (it.kind === 'speak') {
    if (!it.audioUrl) return null;
    // 따라 말하기의 첫 화면은 이 음원이 없으면 기계 음성으로 문장을 읽는다
    if (type === 'Listen and Repeat') { out.questionText = it.scriptText || out.questionText; out.introAudioUrl = q.introAudioUrl || it.audioUrl; }
    else out.questionText = out.questionText || it.scriptText;
  }
  return out;
}
export const toTraining = (set: BankSet): TrainingQuestion[] => itemsOf(set).map(it => convert(set, it)).filter((q): q is TrainingQuestion => !!q);

// ─── 겹치는 문제 빼기 ─────────────────────────────────────────────────────────

/** 'Woman:' · 'Professor Gupta:' 같은 말하는 사람 표시를 뗀 글 */
const speech = (s: unknown) => loose(String(s ?? '').replace(/^\s*\[?(?:man|woman|m|w|speaker|narrator|lecturer|professor|announcer|host)\]?\s*[:：]\s*/gim, '')).replace(/\s/g, '');
const tight = (s: unknown) => loose(plain(s)).replace(/\s/g, '');
const keyCache = new WeakMap<object, string[]>();

/** 문장 넣기 문제에서 넣을 문장 */
function insertedSentence(q: TPOQuestion): string | undefined {
  const stem = q.questionText || '';
  return (/could be added(?: to the passage)?\s*[.:]\s*(.+?)\s*(?:Where would|$)/is.exec(stem) || /sentence best fit.*?["\u201c](.+?)["\u201d]\s*$/is.exec(stem))?.[1];
}

/** 같은 문제인지 가리는 열쇠. 하나라도 같으면 같은 문제로 본다 */
function keysOf(q: TPOQuestion): string[] {
  let keys = keyCache.get(q);
  if (keys) return keys;
  const t = (q.questionType || '').toLowerCase();
  keys = [];
  const add = (kind: string, text: string) => { if (text) keys!.push(`${kind}|${text}`); };
  if (isCompleteWordsType(q.questionType)) add('cw', tight(normalizeCompleteWordsPassage(q.passageText || '', q.blanks).blanks.length ? filledPassage(q) : q.passageText));
  else if (/sentence/.test(t) && !q.options?.length) add('bs', tight(q.correctAnswer));
  else if (/write an email/.test(t)) add('email', tight(q.emailScenario || q.context || q.passageText || q.questionText));
  else if (/discussion/.test(t)) {
    const talk = String(q.professorMessage || q.passageText || '').replace(/^\s*(?:교수\([^)]*\)|(?:professor|dr\.?|mr\.?|ms\.?)?\s*[\w.'-]+(?:\s[\w.'-]+)?)\s*[:：]\s*/i, '');
    add('ad', tight(talk).slice(0, 90));
  } else if (/repeat/.test(t)) add('lr', tight(q.scriptText || q.questionText));
  else if (/interview/.test(t)) add('iv', tight(q.scriptText || q.questionText));
  else if (q.options?.length) {
    add('mc', tight(q.questionText) + '|' + q.options.map(tight).sort().join('|'));
    if (/respon/.test(t)) add('re', speech(q.scriptText));
    // 문장 넣기는 보기 표기([A] · Before sentence …)가 자료마다 달라 넣을 문장으로 가린다
    const inserted = insertedSentence(q);
    if (inserted) add('in', tight(inserted));
  }
  keyCache.set(q, keys);
  return keys;
}
/** 풀이 기록에 쓰는 열쇠. 문제 내용으로 만들어서, 문제은행 문제가 나중에 TPO 에 실려도 기록이 이어진다 */
export const solvedKey = (q: TPOQuestion): string => hashOf(keysOf(q)[0] || String(q.id));

/** 빈칸을 채운 지문. TPO 와 문제은행은 빈칸 표기가 달라도 채우면 같다 */
function filledPassage(q: TPOQuestion): string {
  const { normalizedPassage, blanks } = normalizeCompleteWordsPassage(q.passageText || '', q.blanks);
  return normalizedPassage.replace(/\[(\d+)\]/g, (_, id) => blanks.find(b => b.id === Number(id))?.answer || '');
}
/** 단어의 80% 이상이 같으면 같은 문제로 본다. 자료마다 단어 하나씩 다르게 옮겨 적은 문제를 가린다 */
const ALIKE = 0.8;
const wordCache = new WeakMap<object, string[]>();
/** 거의 같은 문제인지 견줄 단어들. 여러 문제에 똑같이 들어가는 안내문은 빼고 견준다 */
function comparable(q: TPOQuestion): string[] {
  let words = wordCache.get(q);
  if (words) return words;
  const t = (q.questionType || '').toLowerCase();
  const text = isCompleteWordsType(q.questionType) ? filledPassage(q)
    : /sentence/.test(t) && !q.options?.length ? q.correctAnswer
    : /write an email/.test(t) ? q.emailScenario || q.context || q.passageText
    : /discussion/.test(t) ? q.professorMessage || q.passageText
    : /repeat|interview/.test(t) ? q.scriptText || q.questionText
    : insertedSentence(q) || [/respon/.test(t) ? q.scriptText : '', q.questionText, ...(q.options || [])].join(' ');
  words = [...new Set(wordsOf(String(text ?? '').toLowerCase().replace(/[\u2018\u2019]/g, "'")))];
  // 단어가 너무 적으면 다른 문제도 비슷해 보인다
  if (words.length < 5) words = [];
  wordCache.set(q, words);
  return words;
}

/** 앞에 있는 문제를 남기고 겹치는 뒤 문제를 뺀다 */
export function dropRepeats<T extends TPOQuestion>(list: T[]): T[] {
  const seen = new Set<string>();
  const exact = list.filter(q => {
    const keys = keysOf(q);
    if (keys.some(k => seen.has(k))) return false;
    keys.forEach(k => seen.add(k));
    return true;
  });
  // 80% 이상 같은 두 문제는 각자의 드문 단어 20% 안에서 적어도 하나를 함께 쓴다. 그 단어가 겹치는 문제끼리만 견준다
  const freq = new Map<string, number>();
  for (const q of exact) for (const w of comparable(q)) freq.set(w, (freq.get(w) || 0) + 1);
  const byRareWord = new Map<string, Set<string>[]>();
  return exact.filter(q => {
    const words = [...comparable(q)].sort((a, b) => freq.get(a)! - freq.get(b)! || (a < b ? -1 : 1));
    if (!words.length) return true;
    const rare = words.slice(0, words.length - Math.ceil(ALIKE * words.length) + 1), mine = new Set(words);
    for (const other of new Set(rare.flatMap(w => byRareWord.get(w) || []))) {
      const both = words.filter(w => other.has(w)).length;
      if (both / (mine.size + other.size - both) >= ALIKE) return false;
    }
    for (const w of rare) byRareWord.set(w, [...(byRareWord.get(w) || []), mine]);
    return true;
  });
}

/**
 * TPO 듣기는 같은 녹음을 쓰는 문제 가운데 첫 문제에만 음원이 적혀 있다. 난이도로 나누면 첫 문제가 빠질 수 있어
 * 한 시험 안에서 대본이 같은 문제끼리 음원과 사진을 나눠 갖게 하고, 그래도 음원이 없는 문제는 뺀다.
 */
export function shareAudio(list: TPOQuestion[]): TPOQuestion[] {
  const byScript = new Map<string, TPOQuestion[]>();
  for (const q of list) if (q.scriptText?.trim()) byScript.set(q.scriptText.trim(), [...(byScript.get(q.scriptText.trim()) || []), q]);
  return list.map(q => {
    const mates = byScript.get(q.scriptText?.trim() || '') || [];
    const from = (k: 'introAudioUrl' | 'audioUrl' | 'introImageUrl' | 'imageUrl') => q[k] || mates.find(m => m[k])?.[k];
    return { ...q, introAudioUrl: from('introAudioUrl'), audioUrl: from('audioUrl'), introImageUrl: from('introImageUrl'), imageUrl: from('imageUrl') };
  }).filter(q => q.audioUrl || q.introAudioUrl);
}

// ─── 고르기 · 번호 매기기 ─────────────────────────────────────────────────────

const shuffled = <T,>(list: T[]): T[] => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

/** 같은 지문 · 녹음을 쓰는 문제끼리 묶는다 */
function byPassage(list: TPOQuestion[]): TPOQuestion[][] {
  const groups = new Map<string, TPOQuestion[]>();
  list.forEach((q, i) => {
    const t = (q.questionType || '').toLowerCase();
    const shared = !isCompleteWordsType(q.questionType) && !!q.options?.length && !/respon/.test(t) ? tight(q.scriptText || q.passageText) || q.introAudioUrl || q.audioUrl : '';
    const key = shared || `#${i}`;
    groups.set(key, [...(groups.get(key) || []), q]);
  });
  return [...groups.values()];
}
/** 문제 수. 빈칸 채우기는 한 지문이 빈칸 수만큼의 문제다 */
const countOf = (q: TPOQuestion) => (isCompleteWordsType(q.questionType) ? Math.max(1, getCompleteWordsBlankCount(q)) : 1);

/** 먼저 낼 문제(first)에서 고르고, 모자라면 나머지(rest)에서 채운다 */
export function sampleFirst(first: TPOQuestion[], rest: TPOQuestion[], wanted: number): TPOQuestion[] {
  const chosen = sample(first, wanted), left = wanted - chosen.reduce((n, q) => n + countOf(q), 0);
  return left > 0 && rest.length ? byPassage([...chosen, ...sample(rest, left)]).flat() : chosen;
}

/** 무작위로 고르되 같은 지문 · 녹음을 쓰는 문제는 붙여 둔다 */
export function sample(pool: TPOQuestion[], wanted: number): TPOQuestion[] {
  const out: TPOQuestion[] = [];
  let n = 0;
  for (const q of shuffled(byPassage(pool)).flat()) {
    if (n >= wanted) break;
    out.push(q);
    n += countOf(q);
  }
  return out;
}

/** 문장 만들기 한 문제를 정답 순서의 단어(고정 단어는 [ ])와 남는 단어로 나눈다 */
function arrangeSentence(q: TPOQuestion): Pick<TrainingQuestion, 'words' | 'extraWords'> | null {
  const it = buildReview({ sections: [{ sectionType: 'Writing', questions: [q] }] } as any)[0]?.items[0];
  if (!it?.sentence) return null;
  const { parts, bank } = it.sentence, left = [...bank];
  for (const p of parts) if (!p.fixed) left.splice(left.indexOf(p.text), 1);
  return { words: parts.map(p => (p.fixed ? `[${p.text}]` : p.text)), extraWords: left };
}

/**
 * 고른 문제에 1번부터 새 번호를 붙인다. 여러 시험에서 모은 문제는 번호가 겹치는데,
 * 시험 화면이 번호로 답을 저장하므로 그대로 두면 다른 문제의 답으로 채점된다.
 */
export function renumber(list: TPOQuestion[]): TrainingQuestion[] {
  let next = 1;
  return list.map((q, i) => {
    const count = countOf(q), start = next;
    next += count;
    const sentence = /build a? ?sentence/i.test(q.questionType || '') ? arrangeSentence(q) : null;
    return { ...q, ...(sentence && { ...sentence, sourceWords: q.words }), id: q.id || `t${i + 1}`, highlightKey: q.id || undefined, questionNumber: count > 1 ? `${start}-${start + count - 1}` : start };
  });
}
