import { SERVER_BASE_URL, getServerHeaders } from './apiConfig';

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

/**
 * 앱 번들이 로드되자마자(React 마운트 전) tpo-tests 요청을 먼저 시작해 둔다.
 * App 의 첫 데이터 로딩에서 이 Promise 를 한 번 재사용한다.
 */
let tpoPrefetch: Promise<unknown> | null = null;

export function startTpoPrefetch() {
  if (tpoPrefetch) return;
  tpoPrefetch = fetch(`${SERVER_BASE_URL}/tpo-tests`, { headers: getServerHeaders() })
    .then((res) => {
      if (!res.ok) throw new Error(`tpo-tests: ${res.status}`);
      return res.json();
    });
  // 미사용 시 unhandled rejection 방지
  tpoPrefetch.catch(() => {});
}

/** 프리패치 결과를 한 번만 넘겨준다 (이후 재로딩은 새 요청). */
export function takeTpoPrefetch(): Promise<unknown> | null {
  const p = tpoPrefetch;
  tpoPrefetch = null;
  return p;
}
