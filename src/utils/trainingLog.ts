/**
 * 전문훈련에서 어떤 문제를 몇 번 풀었는지.
 * 로그인한 학생은 계정(user id)별로 서버에, 로그인하지 않았으면 이 기기에만 남긴다.
 * 서버는 학생별 진도를 담는 기존 경로(vocabulary-progress/{user id}/{이름})를 같이 쓴다.
 * 그래서 학생을 삭제하면 이 기록도 함께 지워진다.
 */
import { SERVER_BASE_URL, getServerHeaders } from './apiConfig';
import { supabase } from './supabase/client';

/** 1 맞음 · 0 틀림 · 2 자동 채점이 없는 문제 */
export type TrainingOutcome = 0 | 1 | 2;
/** 문제 열쇠 → [푼 횟수, 마지막 결과, 마지막으로 푼 날(YYYY-MM-DD)] */
export type TrainingLog = Record<string, [number, TrainingOutcome, string]>;
type Solved = [key: string, outcome: TrainingOutcome, day: string];

const read = <T,>(key: string, empty: T): T => { try { return JSON.parse(localStorage.getItem(key) || '') ?? empty; } catch { return empty; } };
const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 저장 공간이 없으면 서버 기록만 쓴다 */ } };

const add = (log: TrainingLog, solved: Solved[]): TrainingLog => {
  const out = { ...log };
  for (const [key, outcome, day] of solved) out[key] = [(out[key]?.[0] || 0) + 1, outcome, day];
  return out;
};
const userId = async () => (await supabase.auth.getSession()).data.session?.user.id || '';
const localKey = (uid: string, section: string) => `training-log:${uid || 'guest'}:${section}`;
const waitingKey = (uid: string, section: string) => `training-log-waiting:${uid}:${section}`;

// 저장이 겹치면 먼저 쓴 기록을 덮어쓰므로 한 번에 하나씩 한다
let queue: Promise<unknown> = Promise.resolve();
const inTurn = <T,>(job: () => Promise<T>): Promise<T> => {
  const run = queue.then(job, job);
  queue = run.catch(() => {});
  return run;
};

/** 서버 기록을 읽고, 아직 못 올린 것이 있으면 더해서 올린다 */
const sync = (uid: string, section: string) => inTurn(async () => {
  const url = `${SERVER_BASE_URL}/vocabulary-progress/${encodeURIComponent(uid)}/training-${section}`;
  const res = await fetch(url, { headers: getServerHeaders() });
  if (!res.ok) throw new Error(`training log ${res.status}`);
  const saved: TrainingLog = (await res.json())?.progress?.log || {};
  const waiting = read<Solved[]>(waitingKey(uid, section), []);
  const log = add(saved, waiting);
  if (waiting.length) {
    const put = await fetch(url, { method: 'POST', headers: { ...getServerHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify({ log }) });
    if (!put.ok) throw new Error(`training log ${put.status}`);
    // 올리는 사이에 더 푼 것은 남겨 둔다
    write(waitingKey(uid, section), read<Solved[]>(waitingKey(uid, section), []).slice(waiting.length));
  }
  write(localKey(uid, section), log);
  return add(log, read<Solved[]>(waitingKey(uid, section), []));
});

export async function loadTrainingLog(section: string): Promise<TrainingLog> {
  const uid = await userId();
  if (!uid) return read(localKey('', section), {});
  // 서버에 닿지 않으면 이 기기에 남은 기록을 보여준다. 못 올린 것은 다음에 다시 올린다
  return sync(uid, section).catch(() => add(read(localKey(uid, section), {}), read<Solved[]>(waitingKey(uid, section), [])));
}

export async function saveTrainingLog(section: string, solved: [key: string, outcome: TrainingOutcome][]): Promise<TrainingLog> {
  const now = new Date(), day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const list = solved.map(([key, outcome]): Solved => [key, outcome, day]);
  const uid = await userId();
  if (!uid) {
    const log = add(read(localKey('', section), {}), list);
    write(localKey('', section), log);
    return log;
  }
  write(waitingKey(uid, section), [...read<Solved[]>(waitingKey(uid, section), []), ...list]);
  return loadTrainingLog(section);
}
