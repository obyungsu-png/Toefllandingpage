#!/usr/bin/env node
/**
 * 문제은행 CSV → kv_store (관리자 업로드 화면과 같은 방식으로 묶음을 만든다)
 *
 *   node scripts/bank-upload-csv.cjs bank_import/listening_*.csv          # 미리보기 (저장 안 함)
 *   node scripts/bank-upload-csv.cjs bank_import/listening_*.csv --apply  # 저장
 *
 * - 날짜·유형·제목이 같은 줄은 한 묶음 (id = qbank:영역:날짜:유형:제목, bankStore.makeId 와 같음)
 * - 날짜가 없으면 다른 영역처럼 "(날짜 없음)"
 * - 이미 같은 id 의 묶음이 있으면 덮어쓰지 않고 건너뜀 (--overwrite 로 덮어씀)
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const info = fs.readFileSync(path.join(ROOT, 'src/utils/supabase/info.tsx'), 'utf8');
const P = info.match(/projectId\s*=\s*"([^"]+)"/)[1];
const A = info.match(/publicAnonKey\s*=\s*"([^"]+)"/)[1];
const REST = `https://${P}.supabase.co/rest/v1/kv_store_e46cd33a`;
const H = { apikey: A, Authorization: `Bearer ${A}`, 'Content-Type': 'application/json' };

const args = process.argv.slice(2);
const apply = args.includes('--apply'), overwrite = args.includes('--overwrite');
const files = args.filter(a => !a.startsWith('--'));

const TYPES = {
  Listening: ['Listen and Response', 'Campus Conversation', 'Announcements', 'Academic Lecture'],
};
const sectionOf = (type) => Object.keys(TYPES).find(s => TYPES[s].includes(type));

// bankStore.ts slug / makeId 와 똑같이
const slug = (s) => {
  let h = 7;
  for (const c of s.trim().toLowerCase()) h = (h * 31 + c.codePointAt(0)) >>> 0;
  const ascii = s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
  return /[^\x20-\x7e]/.test(s) || !ascii ? `${ascii}-${h.toString(36)}` : ascii;
};
const makeId = (m) => `qbank:${m.section}:${m.date}:${slug(m.type)}:${slug(m.title)}`;

function parseCsv(text) {
  const t = text.replace(/^\uFEFF/, ''), rows = [];
  let r = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { r.push(c); c = ''; }
    else if (ch === '\n') { r.push(c.replace(/\r$/, '')); rows.push(r); r = []; c = ''; }
    else c += ch;
  }
  if (c || r.length) { r.push(c); rows.push(r); }
  return rows;
}

const sets = new Map();
const lastAlias = {};
const now = new Date().toISOString();
for (const f of files) {
  const rows = parseCsv(fs.readFileSync(f, 'utf8'));
  const head = rows[0].map(h => h.trim());
  for (const cells of rows.slice(1)) {
    if (!cells.some(Boolean)) continue;
    const get = (k) => (cells[head.indexOf(k)] || '').trim();
    const type = get('questionType'), section = sectionOf(type);
    if (!section) throw new Error(`${f}: 알 수 없는 유형 ${type}`);
    const meta = { section, type, date: get('date') || '(날짜 없음)', title: get('title') };
    meta.id = makeId(meta);
    // 같은 날짜·제목의 다른 묶음(문제 번호가 1부터 다시 시작) → 제목 뒤에 (2), (3)…
    const qn = Number(get('questionNumber'));
    if (qn === 1 && sets.get(meta.id)?.questions.some(q => q.questionNumber === 1)) {
      let k = 2; const base = meta.title;
      do { meta.title = `${base} (${k++})`; meta.id = makeId(meta); } while (sets.has(meta.id));
      lastAlias[`${type}|${meta.date}|${base}`] = meta.title;
    } else if (qn !== 1 && lastAlias[`${type}|${meta.date}|${meta.title}`]) {
      meta.title = lastAlias[`${type}|${meta.date}|${meta.title}`]; meta.id = makeId(meta);
    }
    if (qn === 1 && !sets.has(meta.id)) delete lastAlias[`${type}|${meta.date}|${get('title')}`];
    const set = sets.get(meta.id) || { meta: { ...meta, count: 0, updatedAt: now }, questions: [] };
    sets.set(meta.id, set);
    let n = Number(get('questionNumber')) || set.questions.length + 1;
    if (set.questions.some(q => q.questionNumber === n)) n = Math.max(...set.questions.map(q => q.questionNumber)) + 1;
    const q = { id: `q${n}`, questionNumber: n, questionType: type };
    for (const k of ['scriptText', 'questionText', 'correctAnswer', 'explanation']) if (get(k)) q[k] = get(k);
    const options = ['A', 'B', 'C', 'D', 'E'].map(l => get(`option${l}`)).filter(Boolean);
    if (options.length) q.options = options;
    set.questions.push(q);
  }
}
for (const s of sets.values()) { s.questions.sort((a, b) => a.questionNumber - b.questionNumber); s.meta.count = s.questions.length; }

async function existingIds() {
  const ids = new Set();
  for (let from = 0; ; from += 1000) {
    const r = await fetch(`${REST}?select=key&key=like.qbank:Listening:*`, { headers: { ...H, Range: `${from}-${from + 999}` } });
    if (!r.ok) throw new Error(`목록 읽기 실패 ${r.status}`);
    const j = await r.json(); j.forEach(x => ids.add(x.key));
    if (j.length < 1000) break;
  }
  return ids;
}

(async () => {
  const byType = {};
  for (const s of sets.values()) { const b = byType[s.meta.type] ??= { sets: 0, qs: 0 }; b.sets++; b.qs += s.questions.length; }
  console.log('묶음', sets.size, byType);
  const have = await existingIds();
  const todo = [...sets.values()].filter(s => overwrite || !have.has(s.meta.id));
  console.log(`이미 있음 ${have.size}, 저장할 묶음 ${todo.length}`);
  if (!apply) { console.log('미리보기 — 저장하려면 --apply'); console.log(JSON.stringify(todo[0]).slice(0, 600)); return; }
  let done = 0;
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50).map(s => ({ key: s.meta.id, value: s }));
    const r = await fetch(`${REST}?on_conflict=key`, { method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(batch) });
    if (!r.ok) throw new Error(`저장 실패 (${done}개 저장 후) ${r.status} ${(await r.text()).slice(0, 300)}`);
    done += batch.length;
    process.stdout.write(`\r저장 ${done}/${todo.length}`);
  }
  console.log(`\n완료: ${done}개 묶음 저장`);
})().catch(e => { console.error('❌', e.message); process.exit(1); });
