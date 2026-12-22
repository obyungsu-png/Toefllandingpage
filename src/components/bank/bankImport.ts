/** 올린 파일(폴더 · CSV)을 문제은행 묶음으로 바꾼다 */
import type { SectionName } from '../review/reviewModel';
import { loadSet, makeId, mergeSets, saveSet, TYPES, uploadMedia, type BankMeta, type BankQuestion, type BankSet } from './bankStore';

/** 아직 올리지 않은 파일은 File 로 들고 있다가 저장할 때 주소로 바꾼다 */
type Media = File | string | undefined;
type DraftQuestion = BankQuestion & { audioFile?: Media; imageFile?: Media };
export interface Draft { meta: BankMeta; context?: string; introAudio?: Media; audio?: Media; image?: Media; questions: DraftQuestion[] }
export interface Parsed { drafts: Draft[]; warnings: string[] }
export interface Picked { file: File; path: string }

const AUDIO = /\.(mp3|m4a|wav|ogg)$/i, IMAGE = /\.(jpe?g|png|webp|gif)$/i;
const pad = (n: string) => n.padStart(2, '0');

export function findDate(s: string): string {
  const m = /(20\d{2})[-./_](\d{1,2})[-./_](\d{1,2})(?!\d)/.exec(s) || /(?<!\d)(20\d{2})(\d{2})(\d{2})(?!\d)/.exec(s);
  return m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31 ? `${m[1]}-${pad(m[2])}-${pad(m[3])}` : '';
}

/** 유형 이름(또는 비슷한 이름)에서 영역과 정식 유형을 찾는다 */
export function findType(raw: string): { section: SectionName; type: string } | null {
  const t = raw.toLowerCase();
  const hit = (section: SectionName, i: number) => ({ section, type: TYPES[section][i] });
  if (/complete.*word|fill.*(word|blank)/.test(t)) return hit('Reading', 0);
  if (/daily/.test(t)) return hit('Reading', 1);
  if (/academic (passage|reading)|read an/.test(t)) return hit('Reading', 2);
  if (/repeat/.test(t)) return hit('Speaking', 0);
  if (/interview/.test(t)) return hit('Speaking', 1);
  if (/sentence/.test(t)) return hit('Writing', 0);
  if (/email/.test(t)) return hit('Writing', 1);
  if (/discussion/.test(t)) return hit('Writing', 2);
  if (/listen and|choose.*response/.test(t)) return hit('Listening', 0);
  if (/conversation/.test(t)) return hit('Listening', 1);
  if (/announcement/.test(t)) return hit('Listening', 2);
  if (/lecture|academic talk/.test(t)) return hit('Listening', 3);
  return null;
}

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, ''), rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}

const draft = (section: SectionName, type: string, date: string, title: string): Draft => {
  const base = { section, type, date, title: title.trim() };
  return { meta: { ...base, id: makeId(base), count: 0, updatedAt: '' }, questions: [] };
};

/** 그대로 옮겨 담는 칸 */
const PLAIN = ['passageTitle', 'passageText', 'scriptText', 'questionText', 'correctAnswer', 'explanation', 'context', 'vocabularyNote', 'analysisNote', 'translationNote', 'modelAnswer', 'difficulty',
  'emailScenario', 'emailInstruction', 'emailTo', 'emailSubject', 'avatar1ImageUrl', 'avatar2ImageUrl', 'sentenceEnding',
  'professorImageUrl', 'professorName', 'professorMessage', 'student1ImageUrl', 'student1Name', 'student1Message', 'student2ImageUrl', 'student2Name', 'student2Message'];

function questionFrom(get: (name: string) => string, type: string, n: number): DraftQuestion {
  const q: DraftQuestion = { id: '', questionNumber: get('questionNumber') || n, questionType: type };
  q.id = `q${q.questionNumber}`;
  for (const k of PLAIN) if (get(k)) q[k] = get(k);
  if (/module\s*2|모듈\s*2|^2$/i.test(get('module'))) q.module = 'Module 2';
  const options = ['A', 'B', 'C', 'D', 'E'].map(l => get(`option${l}`)).filter(Boolean);
  if (options.length) q.options = options;
  const bullets = [1, 2, 3, 4].map(i => get(`emailBullet${i}`)).filter(Boolean);
  if (bullets.length) q.emailBullets = bullets;
  if (Number(get('duration')) > 0) q.duration = Number(get('duration'));
  if (type === 'Complete Words' && q.passageText) {
    q.blanks = [];
    q.passageText = q.passageText.replace(/\[([A-Za-z][A-Za-z\s'-]*?)(?::(\d+))?\]/g, (_: string, a: string, len?: string) => {
      const answer = a.trim(), maxLength = Number(len) || answer.length;
      q.blanks.push({ answer, maxLength });
      return `[${answer}:${maxLength}]`;
    });
  }
  if (type === 'Build a Sentence') {
    const bank = /^\s*(?:단어\s*은행|word\s*bank)\s*[:：]\s*(.+)$/im.exec(get('explanation'))?.[1];
    const words = bank ? bank.split('|') : get('words').split(',');
    if (words.some(w => w.trim())) q.words = words.map(w => w.trim()).filter(Boolean);
    const end = /[?.!]$/.exec(get('correctAnswer').trim())?.[0];
    if (!q.sentenceEnding && end) q.sentenceEnding = end;
  }
  return q;
}

function fromCsv(text: string, name: string, fallbackDate: string, pool: Map<string, File>, warnings: string[]): Draft[] {
  const rows = parseCsv(text), head = (rows[0] || []).map(h => h.trim().toLowerCase());
  if (!head.includes('questiontype')) { warnings.push(`${name}: questionType 칸이 없어서 읽지 못했어요.`); return []; }
  const found = new Map<string, Draft>(), base = name.replace(/\.csv$/i, '').replace(/^csv[_ -]*/i, '').replace(/^\d{1,2}\.\d{1,2}(?!\d)[_ -]*/, '').replace(/_/g, ' ') || name;
  // csv_9.19_reading.csv 처럼 월.일만 있으면 고른 날짜의 연도를 붙인다
  const short = /(?<![\d.])(\d{1,2})\.(\d{1,2})(?![\d.])/.exec(name);
  const nameDate = findDate(name) || (short ? findDate(`${fallbackDate.slice(0, 4)}-${short[1]}-${short[2]}`) : '');
  let last: Draft | undefined;
  rows.slice(1).forEach((cells, i) => {
    const get = (k: string) => (cells[head.indexOf(k.toLowerCase())] || '').trim();
    const kind = findType(get('questionType'));
    if (!kind) { warnings.push(`${name} ${i + 2}번째 줄: 유형 “${get('questionType') || '빈칸'}”을 알 수 없어요.`); return; }
    const media = (v: string): Media => {
      if (!v || /^https?:|^\//.test(v)) return v || undefined;
      const f = pool.get(v.toLowerCase());
      if (!f) warnings.push(`${name} ${i + 2}번째 줄: ${v} 파일이 함께 올라오지 않았어요.`);
      return f;
    };
    const passage = /^listen to|^(academic|notice|email|text message)$/i.test(get('passageTitle')) ? '' : get('passageTitle').replace(/^(conversation|announcement|talk|lecture)\s*:\s*/i, '');
    const sameKind = last?.meta.type === kind.type ? last.meta : undefined;
    const date = findDate(get('date')) || (get('title') ? '' : sameKind?.date) || nameDate || fallbackDate;
    const d = draft(kind.section, kind.type, date, get('title') || passage || sameKind?.title || base);
    const set = found.get(d.meta.id) || d;
    found.set(d.meta.id, set); last = set;
    const seen = parseInt(get('seen')); if (seen > 0) set.meta.seen = seen;
    const q = questionFrom(get, kind.type, set.questions.length + 1);
    if (set.questions.some(x => String(x.questionNumber) === String(q.questionNumber))) {
      q.questionNumber = Math.max(...set.questions.map(x => parseInt(String(x.questionNumber).split('-').pop()!) || 0)) + 1;
      q.id = `q${q.questionNumber}`;
    }
    q.audioFile = media(get('audioFileName') || get('audioUrl')); q.imageFile = media(get('imageFileName') || get('imageUrl'));
    set.questions.push(q);
  });
  return [...found.values()];
}

/** "20260905-T1-001 - 2026-09-05 Computer Lab" · "T3_08_2026-09-05 Science Symposium" 같은 폴더 */
function fromFolder(path: string, files: File[], fallbackDate: string): Draft | null {
  const name = path.split('/').pop() || '';
  const task = Number(/(?:^|[-_ ])T([1-4])(?=[-_ ])/i.exec(name)?.[1]);
  if (!task) return null;
  const date = findDate(name) || findDate(path.split('/').reverse().join('/')) || fallbackDate;
  const code = /-m(\d)-.*?-(q\d+)(?:-(q\d+))?-/i.exec(name);
  const title = /\d{4}-\d{2}-\d{2}\s+(.+)$/.exec(name)?.[1] || (code ? `Module ${code[1]} ${[code[2], code[3]].filter(Boolean).join('–').toUpperCase()}` : name);
  const pick = (re: RegExp, kind: RegExp) => files.find(f => re.test(f.name) && kind.test(f.name));
  const nums = [...new Set(files.map(f => /^Q(\d+)/i.exec(f.name)?.[1]).filter(Boolean) as string[])].sort((a, b) => +a - +b);
  if (nums.length && files.some(f => /^Q\d+/i.test(f.name) && AUDIO.test(f.name))) {
    if (task > 2) return null;
    const d = draft('Speaking', TYPES.Speaking[task - 1], date, title);
    d.introAudio = pick(/intro/i, AUDIO); d.image = pick(/intro/i, IMAGE);
    d.questions = nums.map(n => ({ id: `q${+n}`, questionNumber: +n, questionType: d.meta.type, audioFile: pick(new RegExp(`^Q${n}(?!\\d)`, 'i'), AUDIO), imageFile: pick(new RegExp(`^Q${n}(?!\\d)`, 'i'), IMAGE) }));
    return d;
  }
  const audio = files.find(f => AUDIO.test(f.name));
  if (!audio) return null;
  const d = draft('Listening', TYPES.Listening[task - 1], date, title);
  d.audio = audio; d.image = files.find(f => IMAGE.test(f.name));
  // 문제가 아직 없는 음원. 나중에 같은 제목의 CSV 를 올리면 진짜 문제로 바뀐다
  d.questions = [{ id: 'q1', questionNumber: 1, questionType: d.meta.type, placeholder: true }];
  return d;
}

export async function parseFiles(picked: Picked[], fallbackDate: string): Promise<Parsed> {
  const warnings: string[] = [], drafts: Draft[] = [], used = new Set<File>();
  const dirs = new Map<string, File[]>(), pool = new Map<string, File>();
  for (const { file, path } of picked) {
    const dir = path.split('/').slice(0, -1).join('/');
    dirs.set(dir, [...(dirs.get(dir) || []), file]);
    pool.set(file.name.toLowerCase(), file); pool.set(path.toLowerCase(), file);
  }
  const add = (d: Draft, separate: boolean) => {
    // 같은 날 같은 제목이 여러 폴더면 (2), (3) 을 붙여 따로 둔다
    const title = d.meta.title;
    for (let n = 2; separate && drafts.some(x => x.meta.id === d.meta.id); n++) { d.meta.title = `${title} (${n})`; d.meta.id = makeId(d.meta); }
    const at = drafts.findIndex(x => x.meta.id === d.meta.id);
    if (at < 0) drafts.push(d); else drafts[at] = mergeSets(drafts[at] as unknown as BankSet, d as unknown as BankSet) as unknown as Draft;
  };
  for (const [dir, files] of [...dirs].sort((a, b) => a[0].localeCompare(b[0]))) {
    const d = fromFolder(dir, files, fallbackDate);
    if (d) { add(d, true); files.forEach(f => used.add(f)); }
  }
  for (const { file, path } of picked) if (/\.csv$/i.test(file.name)) {
    used.add(file);
    for (const d of fromCsv(await file.text(), file.name, findDate(path) || fallbackDate, pool, warnings)) {
      add(d, false);
      d.questions.forEach(q => [q.audioFile, q.imageFile].forEach(m => m instanceof File && used.add(m)));
    }
  }
  const left = picked.map(p => p.file).filter(f => !used.has(f) && !f.name.startsWith('.'));
  const pdf = left.filter(f => /\.pdf$/i.test(f.name)).length;
  if (pdf) warnings.push(`PDF ${pdf}개는 바로 읽을 수 없어요. CSV로 바꿔서 올려 주세요.`);
  if (left.length - pdf) warnings.push(`알아볼 수 없는 파일 ${left.length - pdf}개는 빼고 올려요.`);
  return { drafts, warnings };
}

export const mediaCount = (d: Draft) => [d.introAudio, d.audio, d.image, ...d.questions.flatMap(q => [q.audioFile, q.imageFile])].filter(m => m instanceof File).length;

/** 파일을 올리고, 이미 있는 묶음이면 합쳐서 저장한다 */
export async function saveDraft(d: Draft): Promise<BankMeta> {
  const sent = new Map<File, Promise<string>>();
  const url = async (m: Media) => {
    if (!(m instanceof File)) return m || undefined;
    if (!sent.has(m)) sent.set(m, uploadMedia(m));
    return sent.get(m);
  };
  const { introAudio, audio, image, questions, ...rest } = d;
  const [introAudioUrl, audioUrl, imageUrl, qs] = await Promise.all([url(introAudio), url(audio), url(image),
    Promise.all(questions.map(async ({ audioFile, imageFile, ...q }) => ({ ...q, audioUrl: await url(audioFile), imageUrl: await url(imageFile) }) as BankQuestion))]);
  const next: BankSet = { ...rest, introAudioUrl, audioUrl, imageUrl, questions: qs };
  const old = await loadSet(d.meta.id);
  return (await saveSet(old ? mergeSets(old, next) : next)).meta;
}

/** 드래그한 폴더 안까지 파일을 모은다 */
export async function filesFromDrop(dt: DataTransfer): Promise<Picked[]> {
  const entries = [...dt.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean) as any[];
  if (!entries.length) return [...dt.files].map(file => ({ file, path: file.name }));
  const out: Picked[] = [];
  const walk = async (e: any, prefix: string): Promise<void> => {
    if (e.isFile) { out.push({ file: await new Promise<File>((ok, no) => e.file(ok, no)), path: prefix + e.name }); return; }
    const reader = e.createReader();
    for (;;) {
      const batch: any[] = await new Promise((ok, no) => reader.readEntries(ok, no));
      if (!batch.length) break;
      for (const child of batch) await walk(child, `${prefix}${e.name}/`);
    }
  };
  for (const e of entries) await walk(e, '');
  return out;
}

const COLUMNS = ['title', 'date', 'seen', 'questionNumber', 'questionType', 'passageTitle', 'passageText', 'scriptText', 'context', 'questionText', 'optionA', 'optionB', 'optionC', 'optionD', 'correctAnswer', 'explanation', 'modelAnswer', 'audioFileName', 'imageFileName',
  'emailScenario', 'emailInstruction', 'emailBullet1', 'emailBullet2', 'emailBullet3', 'emailTo', 'emailSubject', 'professorName', 'professorMessage', 'student1Name', 'student1Message', 'student2Name', 'student2Message', 'vocabularyNote', 'translationNote'];
const LIB = 'The library will close early on Friday. Please return laptops to the front desk by four.';
const SAMPLE: Record<SectionName, Record<string, string>[]> = {
  Reading: [
    { title: 'City Trees', questionNumber: '1-3', questionType: 'Complete Words', passageText: 'City trees cool the st[reets] and give birds a pl[ace] to nest. They also cl[ean] the air.' },
    { title: 'Library Notice', questionNumber: '1', questionType: 'Read in Daily Life', passageText: LIB, questionText: 'What should students do by four?', optionA: 'Reserve a room', optionB: 'Return laptops', optionC: 'Buy a card', optionD: 'Call the front desk', correctAnswer: 'B', explanation: '노트북을 4시까지 반납하라고 했습니다.' },
  ],
  Listening: [
    { title: 'Library Closing', questionNumber: '1', questionType: 'Announcements', scriptText: LIB, questionText: 'Why will the library close early?', optionA: 'For repairs', optionB: 'For a holiday', optionC: 'The reason is not given', optionD: 'For an exam', correctAnswer: 'C', audioFileName: 'library.mp3' },
    { title: 'Library Closing', questionNumber: '2', questionType: 'Announcements', scriptText: LIB, questionText: 'What must be returned?', optionA: 'Books', optionB: 'Keys', optionC: 'Laptops', optionD: 'Cards', correctAnswer: 'C', audioFileName: 'library.mp3' },
  ],
  Writing: [
    { title: 'Campus Talk', questionNumber: '1', questionType: 'Build a Sentence', questionText: 'What did she ask you?', correctAnswer: 'She wants to know when the show starts.', explanation: '단어은행: she | wants to | know | when | the show | starts' },
    { title: 'Lost Book', questionNumber: '1', questionType: 'Write an Email', emailScenario: 'You lost a library book.', emailInstruction: 'Write an email to the librarian.', emailBullet1: 'Explain what happened', emailBullet2: 'Ask about the fee', emailTo: 'librarian@example.edu', emailSubject: 'Lost book' },
  ],
  Speaking: [
    { title: 'University Art Gallery', questionNumber: '1', questionType: 'Listen and Repeat', context: 'You are being trained to assist visitors at a university art gallery. Listen to the guide and repeat what the guide says. Repeat only once.', scriptText: 'Welcome to the gallery.', audioFileName: 'gallery_q01.mp3' },
    { title: 'Books and Reading', questionNumber: '1', questionType: 'Take an Interview', questionText: 'What kind of books do you enjoy reading?', modelAnswer: 'I enjoy mystery novels because they keep me guessing.', audioFileName: 'reading_q01.mp3' },
  ],
};
export function sampleCsv(section: SectionName, date: string): string {
  const cell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return '\uFEFF' + [COLUMNS, ...SAMPLE[section].map(r => COLUMNS.map(c => (c === 'date' ? date : r[c] || '')))].map(r => r.map(cell).join(',')).join('\r\n');
}
