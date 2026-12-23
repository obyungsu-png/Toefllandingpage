/** 복습 화면(TpoReview)용 데이터 정리 — CMS 문항을 영역 · 파트 · 문항으로 묶고 채점 기준을 만든다. */
import { withBuiltinPictures } from '../bank/builtinPictures';
import type { TPOTest } from '../ContentManagement';
import {
  isCompleteWordsType,
  isModule2Question,
  normalizeCompleteWordsPassage,
  parseQuestionRange,
  type NormalizedCompleteWordsPassage,
} from '../../utils/readingQuestionUtils';

export type SectionName = 'Reading' | 'Listening' | 'Writing' | 'Speaking';
export const SECTIONS: SectionName[] = ['Reading', 'Listening', 'Writing', 'Speaking'];
export type ItemKind = 'choice' | 'blanks' | 'sentence' | 'essay' | 'speak';

export interface SentencePart { text: string; fixed: boolean }

export interface ReviewItem {
  key: string;
  section: SectionName;
  module: 1 | 2;
  kind: ItemKind;
  /** 모듈 표기를 뺀 유형 이름 */
  type: string;
  /** 화면 표시 번호 — "7" 또는 "1–10" */
  label: string;
  start: number;
  /** 이 문항이 차지하는 문제 수 (빈칸 채우기는 빈칸 수) */
  count: number;
  q: any;
  options: string[];
  /** 정답 보기 번호. 정답 정보가 없으면 -1 */
  answer: number;
  answerText: string;
  cloze?: NormalizedCompleteWordsPassage;
  sentence?: { parts: SentencePart[]; bank: string[] };
  /** 같은 지문 · 녹음을 쓰는 문항들의 묶음 번호 */
  group: number;
  passageText: string;
  passageTitle: string;
  audioUrl: string;
  scriptText: string;
  imageUrl: string;
}

export interface ReviewPart { id: string; module: 1 | 2; type: string; items: ReviewItem[] }
export interface ReviewSectionData { name: SectionName; items: ReviewItem[]; parts: ReviewPart[]; twoModules: boolean }

/** 문항별 풀이 기록 (localStorage 저장) */
export interface Rec {
  pick?: number;
  text?: string;
  slots?: number[];
  blanks?: Record<number, string>;
  done?: 1;
  self?: 0 | 1;
  /** AI 채점 결과 요약 */
  score?: { band: number; lines: string[]; transcript?: string };
}
export type Progress = Record<string, Rec>;

const baseType = (t: string) => t.replace(/\s*\((module|모듈)\s*\d\)\s*/i, '').trim() || 'Question';
export const loose = (s: unknown) => String(s ?? '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^a-z0-9가-힣' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

function kindOf(section: SectionName, q: any, options: string[]): ItemKind {
  const t = String(q.questionType || '').toLowerCase();
  if (isCompleteWordsType(q.questionType)) return 'blanks';
  if (/build a? ?sentence/.test(t)) return 'sentence';
  if (/write an email|academic discussion/.test(t)) return 'essay';
  if (section === 'Speaking' || /listen and repeat|interview/.test(t)) return 'speak';
  if (section === 'Writing' && !options.length) return 'essay';
  return 'choice';
}

function answerIndex(options: string[], raw: unknown): number {
  const a = String(Array.isArray(raw) ? raw[0] ?? '' : raw ?? '').trim();
  if (!a) return -1;
  const exact = options.indexOf(a);
  if (exact >= 0) return exact;
  const near = options.findIndex(o => loose(o) === loose(a));
  if (near >= 0) return near;
  if (/^\(?[a-f]\)?[.)]?$/i.test(a)) {
    const i = a.replace(/[^a-z]/gi, '').toUpperCase().charCodeAt(0) - 65;
    return i < options.length ? i : -1;
  }
  return -1;
}

/** 문장 첫 글자를 대문자로 */
export const capFirst = (s: string) => s.replace(/^(\W*)(\p{Ll})/u, (_, a: string, b: string) => a + b.toUpperCase());
/** "The", "Do you" 처럼 평범한 첫 단어만 소문자로. I, I'm, 이름 속 대문자(McDonald)는 그대로 */
const lowerFirst = (s: string) => (/^(?!I\b)[A-Z][a-z]*(?=[\s,'\u2019]|$)/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

/** 정답 문장 순서대로 자리를 만들고, 학생이 놓을 단어 은행을 섞는다. */
function buildSentence(q: any, key: string): ReviewItem['sentence'] {
  const tokens = String(q.correctAnswer || '').trim().replace(/[.?!]+\s*$/, '').split(/\s+/).filter(Boolean);
  if (!tokens.length) return undefined;
  const words = (Array.isArray(q.words) ? q.words : []).map((w: unknown) => String(w).trim()).filter(Boolean)
    .map((w: string) => (/^\[.*\]$/.test(w) ? { text: w.slice(1, -1), fixed: true, used: false } : { text: w, fixed: false, used: false }));
  if (!words.length) words.push(...tokens.map(t => ({ text: t, fixed: false, used: false })));
  const parts: SentencePart[] = [];
  for (let i = 0; i < tokens.length;) {
    // 단어 은행에는 "the invitation" 같은 구가 있을 수 있어 긴 것부터 맞춘다
    let hit: (typeof words)[number] | undefined, len = 0;
    for (let n = Math.min(6, tokens.length - i); n > 0 && !hit; n--) {
      const chunk = loose(tokens.slice(i, i + n).join(' '));
      hit = words.find((w: any) => !w.used && loose(w.text) === chunk);
      len = n;
    }
    if (hit) { hit.used = true; parts.push({ text: hit.text, fixed: hit.fixed }); i += len; }
    else { parts.push({ text: tokens[i], fixed: true }); i += 1; }
  }
  // 맨 앞 단어가 대문자면 단어 은행에서 첫 자리가 드러나므로 소문자로 둔다. 화면에서는 첫 자리를 늘 대문자로 보인다
  if (parts[0] && !parts[0].fixed) parts[0] = { ...parts[0], text: lowerFirst(parts[0].text) };
  const bank = [...parts.filter(p => !p.fixed).map(p => p.text), ...words.filter((w: any) => !w.used && !w.fixed).map((w: any) => w.text)];
  if (!bank.length) return undefined;
  const mixed = bank.map((text, i) => ({ text, r: hash(key + i + text) })).sort((a, b) => a.r - b.r).map(x => x.text);
  return { parts, bank: mixed };
}

/** 스피킹 사진을 시험(Start) 화면과 똑같이 붙인다. 문항 → 사진 주소. 훈련은 여러 시험의 문제가 섞여 있고 사진도 미리 붙어 있어 하지 않는다 */
function speakingPictures(questions: any[]): Map<any, string> {
  const out = new Map<any, string>();
  for (const type of [/repeat/i, /interview/i]) {
    const list = questions.filter(q => type.test(String(q.questionType || '')));
    withBuiltinPictures(list).forEach((q, i) => { if (q.imageUrl) out.set(list[i], q.imageUrl); });
  }
  return out;
}

export function buildReview(test: TPOTest): ReviewSectionData[] {
  return SECTIONS.map(name => {
    // 예전 데이터에는 'reading' 과 'Reading' 이 함께 있는 시험이 있다 — 시험 화면과 똑같이 'Reading' 을 먼저 쓴다
    const all = test.sections || [];
    const raw = (all.find(s => s.sectionType === name) || all.find(s => String(s.sectionType).toLowerCase() === name.toLowerCase()))?.questions || [];
    const used = new Set<string>();
    const ordered = raw.map((q: any, i) => ({ q, i, module: (isModule2Question(q) ? 2 : 1) as 1 | 2, start: parseQuestionRange(q.questionNumber)?.start ?? i + 1 }))
      .sort((a, b) => a.module - b.module || a.start - b.start || a.i - b.i);
    const pictures = name === 'Speaking' && test.testType !== 'Training' ? speakingPictures(ordered.map(o => o.q)) : undefined;
    const items: ReviewItem[] = [];
    let group = 0;
    for (const { q, i, module, start } of ordered) {
      const options = (Array.isArray(q.options) ? q.options : []).map((o: any) => String(typeof o === 'object' && o ? o.text ?? '' : o ?? '').trim()).filter(Boolean);
      const kind = kindOf(name, q, options), type = baseType(String(q.questionType || ''));
      let key = `${name}-${module}-${q.id || q.questionNumber}`;
      if (used.has(key)) key += `-${i}`;
      used.add(key);
      const cloze = kind === 'blanks' ? normalizeCompleteWordsPassage(q.passageText || '', q.blanks) : undefined;
      const prev = items[items.length - 1];
      const shareable = kind === 'choice' && prev?.kind === 'choice' && prev.module === module && prev.type === type && !/listen and (response|choose)/i.test(type);
      const mine = name === 'Listening' ? q.scriptText || '' : q.passageText || '';
      const theirs = prev ? (name === 'Listening' ? prev.scriptText : prev.passageText) : '';
      const audio = q.audioUrl || q.passageAudioUrl || '';
      // 지문 · 녹음을 비워 둔 문항은 바로 앞 문항과 같은 자료를 쓴다
      const same = !!shareable && (mine ? mine === theirs : !(audio && audio !== prev!.audioUrl) && !!(theirs || prev!.audioUrl));
      if (!same) group++;
      const from = same ? prev : undefined;
      const answer = answerIndex(options, q.correctAnswer);
      const range = parseQuestionRange(q.questionNumber);
      const count = kind === 'blanks' ? Math.max(1, cloze?.blanks.length || (range ? range.end - range.start + 1 : 1)) : 1;
      const answerText = String(Array.isArray(q.correctAnswer) ? q.correctAnswer.join(', ') : q.correctAnswer ?? '').trim();
      items.push({
        key, section: name, module, kind, type, start, count, q, options, answer, cloze, group,
        label: count > 1 ? `${start}–${start + count - 1}` : String(start),
        answerText: kind === 'sentence' ? capFirst(answerText) : answerText,
        sentence: kind === 'sentence' ? buildSentence(q, key) : undefined,
        passageText: q.passageText || from?.passageText || '',
        passageTitle: q.passageTitle || from?.passageTitle || '',
        audioUrl: audio || from?.audioUrl || '',
        scriptText: q.scriptText || from?.scriptText || '',
        imageUrl: pictures?.get(q) || q.imageUrl || q.passageImageUrl || from?.imageUrl || '',
      });
    }
    const parts: ReviewPart[] = [];
    for (const it of items) {
      const same = parts.find(p => p.module === it.module && p.type === it.type);
      if (same) same.items.push(it);
      else parts.push({ id: `${it.module}-${parts.length}`, module: it.module, type: it.type, items: [it] });
    }
    return { name, items: parts.flatMap(p => p.items), parts, twoModules: new Set(items.map(x => x.module)).size > 1 };
  }).filter(s => s.items.length > 0);
}

export const isOpen = (it: ReviewItem) => it.kind === 'essay' || it.kind === 'speak' || (it.kind === 'sentence' && !it.sentence);
export const blankRight = (it: ReviewItem, r: Rec, id: number) =>
  loose(r.blanks?.[id]) !== '' && loose(r.blanks?.[id]) === loose(it.cloze?.blanks.find(b => b.id === id)?.answer);
export const sentenceOf = (it: ReviewItem, r: Rec): (string | null)[] => {
  let n = 0;
  return (it.sentence?.parts || []).map(p => (p.fixed ? p.text : it.sentence!.bank[r.slots?.[n++] ?? -1] ?? null));
};

/** 맞힌 문제 수. 채점할 수 없으면 null */
export function rightCount(it: ReviewItem, r: Rec): number | null {
  if (!r.done) return null;
  if (it.kind === 'blanks') return it.cloze?.blanks.length ? it.cloze.blanks.filter(b => blankRight(it, r, b.id)).length : null;
  if (isOpen(it)) return r.self ?? null;
  if (it.kind === 'sentence') return +(sentenceOf(it, r).every((w, i) => loose(w) === loose(it.sentence!.parts[i].text)));
  return it.answer < 0 ? null : +(r.pick === it.answer);
}

export function tally(items: ReviewItem[], p: Progress) {
  let done = 0, ok = 0, total = 0;
  for (const it of items) {
    const r = p[it.key] || {};
    total += it.count;
    if (r.done) done += it.count;
    ok += rightCount(it, r) || 0;
  }
  return { done, ok, total };
}

/** "단어=뜻" 줄 목록 */
export function vocabOf(items: ReviewItem[]): [string, string][] {
  const seen = new Map<string, string>();
  for (const it of items) for (const line of String(it.q.vocabularyNote || '').split(/\n/)) {
    const m = /^(.+?)\s*[=:：]\s*(.+)$/.exec(line.trim());
    if (m && !seen.has(m[1].toLowerCase())) seen.set(m[1].toLowerCase(), JSON.stringify([m[1].trim(), m[2].trim()]));
  }
  return [...seen.values()].map(v => JSON.parse(v));
}

/** 해설에서 모범 답안을 떼어낸다 */
export function splitExplanation(q: any): { note: string; samples: { title: string; text: string }[] } {
  const bits = String(q.explanation || '').split(/\[(모범\s*답안[^\]]*)\]/);
  const samples: { title: string; text: string }[] = [];
  for (let i = 1; i < bits.length; i += 2) if (bits[i + 1]?.trim()) samples.push({ title: bits[i].trim(), text: bits[i + 1].trim() });
  if (q.modelAnswer?.trim()) samples.unshift({ title: '모범 답안', text: q.modelAnswer.trim() });
  return { note: bits[0].trim(), samples };
}

/**
 * 해설 글 안에서 탭에 맞지 않는 줄을 나눈다.
 * '핵심 문법:' 은 분석의 문장 구조로, 따라 말하기의 발음 요령은 분석의 풀이 전략으로 보낸다.
 * 문장 만들기의 '정답 문장:' 은 맨 위 정답 줄과 같아서 뺀다.
 */
export function notesOf(it: ReviewItem) {
  const { note, samples } = splitExplanation(it.q);
  const bankNote = it.kind === 'sentence' && /^단어\s*은행/.test(note);
  const plain = bankNote ? '' : note;
  // '단어은행: ... (no는 미사용 오답 유인어)' — 단어 목록은 문제에 이미 보이니 괄호 속 설명만 분석으로
  const memo = bankNote ? [...note.matchAll(/\(([^()]+)\)/g)].map(m => m[1].trim()).join('\n') : '';
  const repeat = /repeat/i.test(it.type), grammar: string[] = [], tips: string[] = [], keep: string[] = [];
  for (const line of plain.split('\n')) {
    const t = line.trim();
    if (/^핵심\s*문법\s*[:：]/.test(t)) grammar.push(t.replace(/^핵심\s*문법\s*[:：]\s*/, ''));
    else if (it.kind === 'sentence' && it.answerText && /^정답\s*문장\s*[:：]/.test(t)) continue;
    else if (repeat && t && !/^핵심\s*표현\s*[:：]/.test(t)) tips.push(t);
    else keep.push(line);
  }
  return { reason: keep.join('\n').trim(), samples, grammar: grammar.join('\n'), tips, memo };
}
/** 빈칸 표시(requ[ires:4])를 채운 지문 — 번역할 때 쓴다 */
export const filled = (text: string) => text.replace(/\[([^\]:]+):\d+\]/g, '$1');
export const hashOf = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h.toString(36); };

/** 미리 써 둔 AI 해설(review-notes)을 찾는 열쇠 — 지문이나 문항이 바뀌면 열쇠도 바뀌어 옛 해설은 쓰지 않는다 */
export const noteSourceOf = (it: ReviewItem) => (it.section === 'Reading' || it.section === 'Listening') ? filled(it.passageText || it.scriptText || '').trim() : '';
export const noteItemHash = (it: ReviewItem) => it.kind === 'sentence'
  ? hashOf(`s|${it.answerText}|${(it.q.words || []).join('|')}`)
  : it.kind === 'choice'
  ? hashOf(`c|${it.q.questionText || ''}|${it.options.join('|')}|${it.answer}`)
  // 말하기 · 쓰기 · 빈칸은 질문 문장이 모두 같을 수 있어 내용까지 넣는다
  : hashOf(`${it.kind}|${it.q.questionText || ''}|${it.scriptText || ''}|${it.passageText || ''}|${it.q.correctAnswer || ''}|${it.q.emailScenario || ''}|${it.q.modelAnswer || ''}`);

export const scriptLines = (script: string): { who: string; text: string }[] =>
  script.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const m = /^([A-Z][A-Za-z.' ]{0,24}):\s*(.+)$/.exec(l);
    return m ? { who: m[1], text: m[2] } : { who: '', text: l };
  });
