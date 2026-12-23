/**
 * 문제은행(Test 탭) 저장소.
 * 묶음(세트) 하나 = kv_store 한 줄. key 는 `qbank:영역:날짜:제목` 이라 영역별로 최신순 목록을 바로 뽑는다.
 * 목록은 value.meta 만 읽고, 문제 내용은 묶음을 열 때 읽는다.
 */
import { supabase } from '../../utils/supabase/client';
import { idbCacheGet, idbCacheSet } from '../../utils/listCache';
import type { TPOTest } from '../ContentManagement';
import { buildReview, type ReviewItem, type SectionName } from '../review/reviewModel';
import { withBuiltinPictures } from './builtinPictures';

const TABLE = 'kv_store_e46cd33a';

export const TYPES: Record<SectionName, string[]> = {
  Reading: ['Complete Words', 'Read in Daily Life', 'Read an Academic Passage'],
  Listening: ['Listen and Response', 'Campus Conversation', 'Announcements', 'Academic Lecture'],
  Writing: ['Build a Sentence', 'Write an Email', 'Academic Discussion'],
  Speaking: ['Listen and Repeat', 'Take an Interview'],
};
/** 좁은 목록 칸에서 한 줄에 다 보이도록 줄인 유형 이름 (TYPES 와 같은 순서) */
export const SHORT_TYPES: Record<SectionName, string[]> = {
  Reading: ['빈칸', '실생활', '학술 지문'],
  Listening: ['응답', '대화', '공지', '강의'],
  Writing: ['문장', '이메일', '토론'],
  Speaking: ['따라 말하기', '인터뷰'],
};

export interface BankMeta {
  id: string;
  section: SectionName;
  type: string;
  /** YYYY-MM-DD */
  date: string;
  title: string;
  /** 문제 수 */
  count: number;
  /** 시험에 나온 횟수. 비워 두면 같은 제목의 묶음 수로 센다 */
  seen?: number;
  updatedAt: string;
}
export type BankQuestion = Record<string, any> & { questionNumber: number | string; questionType: string };
export interface BankSet {
  meta: BankMeta;
  /** 묶음 전체에 쓰는 자료 */
  context?: string;
  introAudioUrl?: string;
  audioUrl?: string;
  imageUrl?: string;
  questions: BankQuestion[];
}

/** 화면에 보일 제목. 원본 자료의 출처 번호('TTM 39 - ')는 학생에게 뜻이 없어 떼고 보인다. 저장된 제목(key)은 그대로 */
export const shownTitle = (title: string) => title.replace(/^TTM\s*\d+\s*[-\u2013\u2014:]\s*/i, '').trim() || title;

const slug = (s: string) => {
  let h = 7;
  for (const c of s.trim().toLowerCase()) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  const ascii = s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
  return /[^\x20-\x7e]/.test(s) || !ascii ? `${ascii}-${h.toString(36)}` : ascii;
};
export const makeId = (m: Pick<BankMeta, 'section' | 'type' | 'date' | 'title'>) => `qbank:${m.section}:${m.date}:${slug(m.type)}:${slug(m.title)}`;

/** 저장된 묶음을 연습 화면이 쓰는 문항으로 바꾼다 */
export function itemsOf(set: Omit<BankSet, 'meta'> & { meta: Pick<BankMeta, 'section' | 'id'> }): ReviewItem[] {
  // 상황 문장은 보통 첫 문제에만 적는다
  const context = set.meta.section === 'Speaking' ? set.context || set.questions.find(q => q.context)?.context : undefined;
  // 사진이 저장되지 않은 스피킹 묶음은 사이트에 함께 넣어 둔 사진을 붙인다
  const stored = set.meta.section === 'Speaking' && !set.imageUrl ? withBuiltinPictures(set.questions, context) : set.questions;
  const questions = stored.map(q => ({
    ...q,
    audioUrl: q.audioUrl || q.passageAudioUrl || (set.meta.section === 'Listening' ? set.audioUrl : undefined),
    imageUrl: q.imageUrl || q.passageImageUrl || set.imageUrl,
    context: q.context || context,
  }));
  const test = { sections: [{ sectionType: set.meta.section, questions }] } as unknown as TPOTest;
  return buildReview(test)[0]?.items || [];
}

/** 문제 수. 빈칸 채우기는 빈칸마다 한 문제로 센다 */
export const countOf = (set: Parameters<typeof itemsOf>[0]) => itemsOf(set).reduce((n, x) => n + x.count, 0);

/** 같은 묶음을 다시 올리면 새로 넣은 칸만 바꾸고, 비워 둔 칸(음원 등)은 그대로 둔다 */
export function mergeSets(old: BankSet, next: BankSet): BankSet {
  const filled = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)));
  const real = [old, next].flatMap(s => s.questions).filter(q => !q.placeholder);
  const byNumber = new Map<string, BankQuestion>();
  for (const q of real) byNumber.set(String(q.questionNumber), { ...byNumber.get(String(q.questionNumber)), ...filled(q) } as BankQuestion);
  const questions = real.length ? [...byNumber.values()].sort((a, b) => parseInt(String(a.questionNumber)) - parseInt(String(b.questionNumber))) : next.questions;
  const merged = { ...old, ...filled(next), questions } as BankSet;
  merged.meta = { ...old.meta, ...filled(next.meta), id: next.meta.id } as BankMeta;
  return merged;
}

const cacheKey = (section: SectionName) => `qbank-index-${section}`;
export const cachedIndex = (section: SectionName) => idbCacheGet<BankMeta[]>(cacheKey(section));

export async function loadIndex(section: SectionName): Promise<BankMeta[]> {
  const out: BankMeta[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(TABLE).select('key, meta:value->meta').like('key', `qbank:${section}:%`).order('key', { ascending: false }).range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const row of (data || []) as any[]) if (row.meta?.title) out.push({ ...row.meta, id: row.key });
    if (!data || data.length < 1000) break;
  }
  out.sort((a, b) => b.date.localeCompare(a.date) || TYPES[section].indexOf(a.type) - TYPES[section].indexOf(b.type) || shownTitle(a.title).localeCompare(shownTitle(b.title), 'en', { numeric: true }));
  void idbCacheSet(cacheKey(section), out);
  return out;
}

/** 잠깐 막힌 요청은 조금 쉬었다가 두 번까지 다시 한다 */
async function rows(ask: () => PromiseLike<{ data: any; error: { message: string } | null }>): Promise<any[]> {
  for (let n = 0; ; n++) {
    const { data, error } = await ask();
    if (!error) return data || [];
    if (n >= 2) throw new Error(error.message);
    await new Promise(r => setTimeout(r, 600 * (n + 1)));
  }
}

/**
 * 한 유형의 묶음 전체. 전문훈련에서 유형을 고를 때 읽는다. 최신순.
 * 한 번에 다 받으면(수 MB) 서버 시간 제한에 걸리므로, 가벼운 목록을 먼저 받고 내용은 나눠 받는다.
 * 받은 묶음은 이 기기에 두었다가, 다음에는 새로 생기거나 고친 묶음만 다시 받는다.
 */
export async function loadType(section: SectionName, type: string): Promise<BankSet[]> {
  const cache = `qbank-sets-${section}-${type}`;
  const list: { key: string; updatedAt: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const page = await rows(() => {
      const query = supabase.from(TABLE).select('key, updatedAt:value->meta->>updatedAt').like('key', `qbank:${section}:%:${slug(type)}:%`);
      // 음원이 없는 듣기 묶음은 풀 수 없으므로 내려받지 않는다
      return (section === 'Listening' ? query.or('value->questions->0->>audioUrl.not.is.null,value->>audioUrl.not.is.null') : query)
        .order('key', { ascending: false }).range(from, from + 999);
    });
    list.push(...page);
    if (page.length < 1000) break;
  }
  const found = new Map<string, BankSet>(Object.entries(await idbCacheGet<Record<string, BankSet>>(cache) || {}));
  const keys = list.filter(x => !x.updatedAt || found.get(x.key)?.meta?.updatedAt !== x.updatedAt).map(x => x.key);
  const size = 80, chunks = Array.from({ length: Math.ceil(keys.length / size) }, (_, i) => keys.slice(i * size, (i + 1) * size));
  let next = 0;
  await Promise.all([0, 1, 2, 3].map(async () => {
    while (next < chunks.length) {
      const chunk = chunks[next++];
      for (const row of await rows(() => supabase.from(TABLE).select('key,value').in('key', chunk))) found.set(row.key, row.value);
    }
  }));
  const sets = list.map(x => [x.key, found.get(x.key)] as const).filter((x): x is readonly [string, BankSet] => !!x[1]?.meta && !!x[1].questions?.length);
  if (keys.length || sets.length !== found.size) void idbCacheSet(cache, Object.fromEntries(sets));
  return sets.map(x => x[1]);
}

export async function loadSet(id: string): Promise<BankSet | null> {
  const { data, error } = await supabase.from(TABLE).select('value').eq('key', id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.value as BankSet) ?? null;
}

export async function saveSet(set: BankSet): Promise<BankSet> {
  const value: BankSet = { ...set, meta: { ...set.meta, count: countOf(set), updatedAt: new Date().toISOString() } };
  const { error } = await supabase.from(TABLE).upsert({ key: value.meta.id, value }, { onConflict: 'key' });
  if (error) throw new Error(error.message);
  return value;
}

export async function removeSet(id: string) {
  if (!id.startsWith('qbank:')) throw new Error('문제은행 자료가 아닙니다.');
  const { data, error } = await supabase.from(TABLE).delete().eq('key', id).select('key');
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error('지워지지 않았어요. 이미 없거나 권한이 없습니다.');
}

/** 제목 · 날짜 · 유형을 고친다. 셋 중 하나라도 바뀌면 key 가 달라지므로 새로 저장하고 옛 줄을 지운다 */
export async function editMeta(old: BankMeta, patch: Pick<BankMeta, 'title' | 'date' | 'type' | 'seen'>): Promise<BankMeta> {
  const set = await loadSet(old.id);
  if (!set) throw new Error('자료를 찾지 못했어요.');
  const id = makeId({ ...old, ...patch });
  if (id !== old.id && await loadSet(id)) throw new Error('같은 날짜, 제목, 유형의 묶음이 이미 있어요.');
  const questions = patch.type === old.type ? set.questions : set.questions.map(q => ({ ...q, questionType: patch.type }));
  const saved = await saveSet({ ...set, questions, meta: { ...set.meta, ...patch, id } });
  if (id !== old.id) await removeSet(old.id);
  return saved.meta;
}

/** 음원 저장소는 사진을 받지 않는다 */
const bucketOf = (file: File) => (/\.(jpe?g|png|webp|gif)$/i.test(file.name) ? 'listening-images' : 'listening-audio');
export async function uploadMedia(file: File): Promise<string> {
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase();
  const bucket = bucketOf(file);
  let last = '';
  for (let i = 0; i < 3; i++) {
    const path = `qbank/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await supabase.storage.from(bucket).upload(path, file, { cacheControl: '31536000', contentType: file.type || undefined });
    if (!error) return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
    last = error.message;
    await new Promise(r => setTimeout(r, 500 * (i + 1)));
  }
  throw new Error(`${file.name}: ${last}`);
}
