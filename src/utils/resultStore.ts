/**
 * 학생 결과를 한 건에 한 줄씩 저장한다 (kv key: result:{종류}:{결과 id}).
 * 예전에는 모든 학생의 결과를 목록 하나에 담고 기기마다 통째로 다시 올려서, 비슷한 때 저장하면 남의 결과가 사라졌다.
 * 예전 목록은 고치지 않고 읽기만 하며, 새 줄과 합쳐서 보여준다.
 */
import { SERVER_BASE_URL, getServerHeaders } from './apiConfig';
import { supabase } from './supabase/client';

export type ResultKind = 'test-results' | 'training-results' | 'question-types-results';
type Row = { id: string; date?: string; savedAt?: string };

const TABLE = 'kv_store_e46cd33a';
const keyOf = (kind: ResultKind, id: string) => `result:${kind}:${id}`;

/** 여러 기기에서 같은 순간에 끝내도 겹치지 않는 id. '__' 는 History 가 묶음 표시로 쓰므로 넣지 않는다 */
export const newResultId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

// 아직 서버에 올리지 못한 결과. 창을 닫거나 인터넷이 끊겨도 남고, 다음에 읽거나 저장할 때 다시 올린다.
// 탭을 여러 개 열어도 서로 지우지 않게 기기에도 한 건씩 따로 둔다
const waitingPrefix = (kind: ResultKind) => `amx_result_waiting:${kind}:`;
const memory = new Map<string, Row>();
function waitingOf(kind: ResultKind): Row[] {
  const prefix = waitingPrefix(kind), found = new Map<string, Row>();
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(prefix)) {
      try { found.set(key, JSON.parse(localStorage.getItem(key)!)); } catch { /* 깨진 기록 */ }
    }
  } catch { /* 저장소를 쓸 수 없는 브라우저 */ }
  for (const [key, row] of memory) if (key.startsWith(prefix)) found.set(key, row);
  return [...found.values()];
}
function keepWaiting(kind: ResultKind, row: Row) {
  const key = waitingPrefix(kind) + row.id;
  memory.set(key, row);
  try { localStorage.setItem(key, JSON.stringify(row)); } catch { /* 공간이 없으면 이 창이 열린 동안만 둔다 */ }
}
function dropWaiting(kind: ResultKind, id: string) {
  const key = waitingPrefix(kind) + id;
  memory.delete(key);
  try { localStorage.removeItem(key); } catch { /* 저장소를 쓸 수 없는 브라우저 */ }
}

// 같은 결과를 연달아 고칠 때 옛 내용이 나중에 도착하지 않도록 저장과 삭제는 한 번에 하나씩 한다
let queue: Promise<unknown> = Promise.resolve();
const inTurn = <T,>(job: () => Promise<T>): Promise<T> => {
  const run = queue.then(job, job);
  queue = run.catch(() => {});
  return run;
};

const uploadWaiting = (kind: ResultKind) => inTurn(async () => {
  const list = waitingOf(kind);
  if (!list.length) return;
  const { error } = await supabase.from(TABLE).upsert(list.map(value => ({ key: keyOf(kind, value.id), value })), { onConflict: 'key' });
  if (error) throw new Error(error.message);
  // 올리는 사이에 바뀐 결과는 남겨 두었다가 다시 올린다
  const now = new Map(waitingOf(kind).map(r => [r.id, JSON.stringify(r)]));
  for (const row of list) if (now.get(row.id) === JSON.stringify(row)) dropWaiting(kind, row.id);
});

/** 결과 한 건을 새로 넣거나 고친다. 다른 결과는 건드리지 않는다 */
export async function saveResult(kind: ResultKind, result: Row): Promise<void> {
  keepWaiting(kind, result);
  try { await uploadWaiting(kind); }
  catch (e) { console.error(`❌ 결과를 서버에 저장하지 못해 이 기기에 보관합니다 (${kind}):`, e); }
}

async function oldList(kind: ResultKind): Promise<Row[]> {
  const res = await fetch(`${SERVER_BASE_URL}/${kind}`, { headers: getServerHeaders() });
  if (!res.ok) throw new Error(`${kind}: ${res.status}`);
  const list = await res.json();
  if (!Array.isArray(list)) throw new Error(`${kind}: 목록이 아닙니다`);
  return list;
}

/** 예전 목록 + 한 줄씩 저장된 결과, 최신순. 하나라도 읽지 못하면 오류를 낸다 (일부만 보이면 지워진 것처럼 보인다) */
export async function loadResults<T = any>(kind: ResultKind): Promise<T[]> {
  await uploadWaiting(kind).catch(() => {});
  const waiting = waitingOf(kind); // 읽는 사이에 올라간 결과도 빠지지 않게 미리 담아 둔다
  const readRows = async () => {
    const out: Row[] = [];
    for (let from = 0; ; from += 500) {
      const { data, error } = await supabase.from(TABLE).select('value').like('key', `result:${kind}:%`).order('key').range(from, from + 499);
      if (error) throw new Error(error.message);
      out.push(...(data || []).map(d => d.value as Row));
      if ((data || []).length < 500) return out;
    }
  };
  const [old, rows] = await Promise.all([oldList(kind), readRows()]);
  const byId = new Map<string, Row>();
  for (const r of [...old, ...rows, ...waiting, ...waitingOf(kind)]) if (r?.id) byId.set(String(r.id), r);
  const when = (r: Row) => String(r.date || r.savedAt || '');
  return [...byId.values()].sort((a, b) => when(b).localeCompare(when(a))) as T[];
}

/** 고른 결과만 지운다. 예전 목록에 있는 것은 목록을 새로 읽어 그것만 빼고 저장한다 */
export const removeResults = (kind: ResultKind, ids: string[]): Promise<void> => inTurn(async () => {
  if (!ids.length) return;
  const gone = new Set(ids);
  ids.forEach(id => dropWaiting(kind, id));
  for (let i = 0; i < ids.length; i += 100) {
    const { error } = await supabase.from(TABLE).delete().in('key', ids.slice(i, i + 100).map(id => keyOf(kind, id)));
    if (error) throw new Error(error.message);
  }
  const old = await oldList(kind), left = old.filter(r => !gone.has(String(r.id)));
  if (left.length === old.length) return;
  const res = await fetch(`${SERVER_BASE_URL}/${kind}`, { method: 'POST', headers: { ...getServerHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(left) });
  if (!res.ok) throw new Error(`${kind}: ${res.status}`);
});
