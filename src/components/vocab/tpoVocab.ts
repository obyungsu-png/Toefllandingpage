/**
 * 기출단어 — TPO 문제에 등록된 단어(vocabularyNote)를 시험별 DAY 로 묶는다.
 * DAY 번호는 화면의 TPO 번호(시행 순서)와 같다. 시험이 늘거나 단어가 바뀌면 그대로 따라간다.
 */
import type { TPOTest } from '../ContentManagement';
import type { SATWord } from '../vocaWordSets';
import { computeChronoDisplayNumbers, effectiveDay } from '../../utils/testLabel';

export type DayWord = SATWord & { dayNumber: number };
export interface VocabDay { id: number; name: string; note?: string; date?: string; month?: string }

// 문장 만들기 문항의 단어 조각으로 들어온 기능어 — 외울 단어가 아니다
const SKIP = new Set('a an the it to of in on at by for from and or but as is are was were be i you he she we they this that'.split(' '));

const dateOf = (t: TPOTest) => {
  const memo = (t.dateMemo || '').trim(), day = effectiveDay(t);
  return /^\d{1,2}\/\d{1,2}/.test(memo) ? memo : t.month && day ? `${t.month}/${day}` : '';
};

export function buildTpoVocab(tests: TPOTest[]): { days: VocabDay[]; words: DayWord[] } {
  const numbers = computeChronoDisplayNumbers(tests, 'TPO');
  const years = new Set(tests.filter(t => t.testType === 'TPO').map(t => t.year));
  const days: VocabDay[] = [], words: DayWord[] = [], lower = new Set<string>();
  for (const t of tests) {
    const id = t.testType === 'TPO' ? numbers.get(t.testNumber) : undefined;
    if (!id) continue;
    days.push({
      id, name: `DAY ${id}`, note: `TPO ${id}`, date: dateOf(t),
      month: t.month ? `${years.size > 1 && t.year ? `${t.year}년 ` : ''}${t.month}월` : '날짜 없음',
    });
    const seen = new Set<string>();
    for (const s of t.sections || []) for (const q of s.questions || []) for (const line of String((q as any).vocabularyNote || '').split('\n')) {
      const m = /^(.+?)\s*[=:：]\s*(.+)$/.exec(line.trim());
      if (!m) continue;
      const english = m[1].trim(), key = english.toLowerCase();
      if (seen.has(key) || SKIP.has(key)) continue;
      seen.add(key);
      if (english === key) lower.add(key);
      words.push({ english, korean: m[2].trim(), definition: '', synonyms: '', dayNumber: id });
    }
  }
  // 문장 첫머리에서 가져와 대문자로 적힌 단어는 다른 곳에 소문자로도 있으면 소문자로 맞춘다
  for (const w of words) if (w.english !== w.english.toLowerCase() && lower.has(w.english.toLowerCase())) w.english = w.english.toLowerCase();
  return { days: days.sort((a, b) => a.id - b.id), words };
}

/** 뜻에서 견줄 낱말만 남긴다: "추천하다, 권하다" → [추천, 권] */
const stems = (s: string) => (s.replace(/\([^)]*\)/g, ' ').match(/[가-힣]+/g) || []).map(w => w.replace(/(.)(하다|되다|시키다|스러운|적인|적으로|하는|한|된|의|히|게|다)$/, '$1'));
const near = (a: string, b: string) => {
  const y = stems(b);
  return stems(a).some(x => y.some(z => x === z || (x.length > 1 && z.length > 1 && (x.includes(z) || z.includes(x)))));
};

export type DefinitionIndex = Map<string, SATWord[]>;
export function indexDefinitions(books: SATWord[][]): DefinitionIndex {
  const out: DefinitionIndex = new Map();
  for (const book of books) for (const w of book) {
    if (!w.definition || !w.english) continue;
    const k = w.english.trim().toLowerCase();
    out.set(k, [...(out.get(k) || []), w]);
  }
  return out;
}

/** 영영풀이 · 동의어를 붙인다. 한글 뜻이 함께 적힌 출처는 뜻이 통할 때만 쓴다 (뜻이 여러 개인 단어에 엉뚱한 풀이가 붙지 않게) */
export function withDefinitions(words: DayWord[], index: DefinitionIndex): DayWord[] {
  if (!index.size) return words;
  return words.map(w => {
    const hit = index.get(w.english.toLowerCase())?.find(x => !x.korean || near(w.korean, x.korean));
    return hit ? { ...w, definition: hit.definition, synonyms: hit.synonyms || '' } : w;
  });
}
