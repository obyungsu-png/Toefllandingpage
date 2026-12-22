import { SERVER_BASE_URL, getServerHeaders } from './apiConfig';
import { projectId, publicAnonKey } from './supabase/info';

/**
 * 큰 목록 데이터(tpo-tests ~2MB) 전용 IndexedDB 캐시.
 * localStorage 는 5MB 한도라 다른 캐시와 합쳐지면 쓰기가 조용히 실패할 수 있어
 * IndexedDB 에도 저장해 두고, 다음 방문 때 즉시 목록을 그린다.
 */
const DB_NAME = 'amx_list_cache';
const STORE = 'lists';

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => { req.result.createObjectStore(STORE); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function idbCacheGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function idbCacheSet(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

const KV_URL = `https://${projectId}.supabase.co/rest/v1/kv_store_e46cd33a`;
const CHUNK_SIZE = 4;
const CONCURRENCY = 6;

async function kvRows<T>(query: string, attempts = 3): Promise<T[]> {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(`${KV_URL}?${query}`, {
        headers: { apikey: publicAnonKey, Authorization: `Bearer ${publicAnonKey}` },
      });
      if (!res.ok) throw new Error(`kv: ${res.status}`);
      return await res.json();
    } catch (e) {
      if (i >= attempts) throw e;
      await new Promise((r) => setTimeout(r, 400 * i));
    }
  }
}

/**
 * TPO 전체를 몇 개씩 나눠 동시에 읽는다.
 * 서버의 /tpo-tests 는 전부를 쿼리 하나로 읽어서, 시험이 늘면 DB 제한 시간에 걸려 500 이 난다.
 * 하나라도 빠지면 불완전한 목록을 돌려주지 않고 기존 주소로 넘어간다.
 */
export async function fetchTpoTests(): Promise<unknown> {
  try {
    const keys = (await kvRows<{ key: string }>('select=key&key=like.tpo:*'))
      .map((r) => r.key)
      .filter((k) => /^tpo:\d+$/.test(k));
    if (keys.length === 0) throw new Error('kv: no tpo keys');
    const chunks: string[][] = [];
    for (let i = 0; i < keys.length; i += CHUNK_SIZE) chunks.push(keys.slice(i, i + CHUNK_SIZE));
    const tests: any[] = [];
    let next = 0;
    await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
      while (next < chunks.length) {
        const list = chunks[next++].map((k) => `"${k}"`).join(',');
        const rows = await kvRows<{ value: any }>(`select=value&key=in.(${encodeURIComponent(list)})`);
        tests.push(...rows.map((r) => r.value));
      }
    }));
    if (tests.length !== keys.length) throw new Error('kv: incomplete tpo list');
    return tests
      .filter((t) => t && typeof t === 'object' && !Array.isArray(t) && typeof t.testNumber !== 'undefined')
      .sort((a, b) => Number(a.testNumber) - Number(b.testNumber));
  } catch (e) {
    console.warn('TPO 나눠 읽기 실패, 서버 목록으로 다시 시도:', e);
    const res = await fetch(`${SERVER_BASE_URL}/tpo-tests`, { headers: getServerHeaders() });
    if (!res.ok) throw new Error(`tpo-tests: ${res.status}`);
    return res.json();
  }
}

/**
 * 앱 번들이 로드되자마자(React 마운트 전) tpo-tests 요청을 먼저 시작해 둔다.
 * App 의 첫 데이터 로딩에서 이 Promise 를 한 번 재사용한다.
 */
let tpoPrefetch: Promise<unknown> | null = null;

export function startTpoPrefetch() {
  if (tpoPrefetch) return;
  tpoPrefetch = fetchTpoTests();
  // 미사용 시 unhandled rejection 방지
  tpoPrefetch.catch(() => {});
}

/** 프리패치 결과를 한 번만 넘겨준다 (이후 재로딩은 새 요청). */
export function takeTpoPrefetch(): Promise<unknown> | null {
  const p = tpoPrefetch;
  tpoPrefetch = null;
  return p;
}
