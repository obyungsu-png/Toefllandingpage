/** 서버에 저장된 단어장(어휘 vol.1 · vol.2 · 참고서 · vol.5)을 읽는다. 한 번 읽은 것은 1시간 동안 브라우저에 둔다 */
import type { SATWord } from '../vocaWordSets';
import { SERVER_BASE_URL, getServerHeaders } from '../../utils/apiConfig';
import type { DayWord, VocabDay } from './tpoVocab';

export type BookId = 'toefl-easy' | 'toefl-hard' | 'custom' | 'junior';
export interface Book { days: VocabDay[]; words: DayWord[] }

const TTL = 60 * 60 * 1000;
const keyOf = (id: string) => `vocab_cache_v1_${id}`;

export function cachedBook(id: string): (Book & { fresh: boolean }) | null {
  try {
    const d = JSON.parse(localStorage.getItem(keyOf(id)) || 'null');
    return d?.words?.length ? { days: d.days || [], words: d.words, fresh: Date.now() - d.timestamp < TTL } : null;
  } catch { return null; }
}

async function getJson(path: string) {
  for (let i = 1; ; i++) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 30000);
    try {
      const res = await fetch(`${SERVER_BASE_URL}/${path}`, { headers: getServerHeaders(), signal: stop.signal });
      if (!res.ok) throw new Error(`${path}: ${res.status}`);
      return await res.json();
    } catch (e) {
      if (i >= 3) throw e;
      await new Promise(r => setTimeout(r, 1500 * i));
    } finally { clearTimeout(timer); }
  }
}

export async function fetchBook(id: string): Promise<Book> {
  const [w, d] = await Promise.all([getJson(`vocabulary/${id}`), getJson(`vocabulary-days/${id}`)]);
  const book: Book = { days: d.days || [], words: w.words || [] };
  try { localStorage.setItem(keyOf(id), JSON.stringify({ ...book, timestamp: Date.now() })); } catch { /* 저장 공간이 차면 다음에 다시 읽는다 */ }
  return book;
}

// 복습 단어장의 풀이 사전(TPO 단어 전체) — 파일이 없는 빌드에서도 문제없게 glob 으로 찾는다
const extraFiles = import.meta.glob('../review/wordExtra.json');

/** 기출단어에 붙일 영영풀이 · 동의어. 풀이 사전이 있으면 그것만 쓰고, 없으면 저장된 단어장들에서 찾는다 */
export async function definitionSources(): Promise<SATWord[][]> {
  const load = Object.values(extraFiles)[0];
  const extra: any = load && await load().then((m: any) => m.default).catch(() => null);
  if (extra) return [Object.entries<any>(extra).map(([english, x]) => ({ english, korean: x.k || '', definition: x.d || '', synonyms: (x.s || []).join(', ') }))];
  const got = await Promise.allSettled(['toefl-hard', 'toefl-easy', 'custom', 'etymology'].map(async id => {
    const c = cachedBook(id);
    return c?.fresh ? c.words : (await fetchBook(id)).words;
  }));
  return got.map(r => (r.status === 'fulfilled' ? r.value : []));
}
