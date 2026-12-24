import type { SATWord } from '../vocaWordSets';

/** 뜻에서 견줄 낱말만 남긴다: "추천하다, 권하다" → [추천, 권] */
const stems = (s: string) => ((s || '').replace(/\([^)]*\)/g, ' ').match(/[가-힣]+/g) || []).map(w => w.replace(/(?<=.)(하다|되다|시키다|스러운|적인|적으로|하는|한|된|의|히|게|다)$/, ''));
const near = (a: string, b: string) => { const y = stems(b); return stems(a).some(x => y.some(z => x === z || (x.length > 1 && z.length > 1 && (x.includes(z) || z.includes(x))))); };
const family = (w: SATWord) => [w.english, ...(w.synonyms || '').split(',')].map(s => s.trim().toLowerCase()).filter(Boolean);

/** 뜻이 겹치거나 동의어가 같은 두 단어 — 객관식 보기에 같이 두면 답이 둘이 된다 */
export const sameSense = (a: SATWord, b: SATWord): boolean => { if (near(a.korean, b.korean)) return true; const y = family(b); return family(a).some(x => y.includes(x)); };
