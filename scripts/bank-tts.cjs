#!/usr/bin/env node
/**
 * 문제은행(Test 탭) 스피킹 음원을 화산엔진 TTS 로 만든다. 음원이 이미 있는 문제는 건드리지 않는다.
 *
 *   node scripts/bank-tts.cjs make [개수] [--type repeat|interview]   # 음원 만들기 (tts_samples/bank/). 최근 날짜부터, 이미 만든 것은 건너뜀
 *   node scripts/bank-tts.cjs check [--type …]                         # 빠진 것과 길이가 이상한 것 찾기
 *   node scripts/bank-tts.cjs link [--type …]                          # 저장소에 올리고 문제에 연결
 *
 * --type 을 빼면 Listen and Repeat 와 Take an Interview 를 둘 다 처리한다.
 * - Interview: 질문은 질문자 목소리 하나, 상황 안내는 안내 목소리
 * - Listen and Repeat: 묶음마다 따라 말할 문장 목소리를 하나 정한다 (안내문에 "what she/he says" 가 있으면 그 성별).
 *   같은 내용의 묶음은 날짜가 달라도 같은 목소리라 음원을 한 번만 만든다. 상황 안내는 안내 목소리
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { synth, ROLES } = require('./volc-tts.cjs');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'tts_samples', 'bank');
const info = fs.readFileSync(path.join(ROOT, 'src/utils/supabase/info.tsx'), 'utf8');
const URL_ = `https://${info.match(/projectId\s*=\s*"([^"]+)"/)[1]}.supabase.co`;
const ANON = info.match(/publicAnonKey\s*=\s*"([^"]+)"/)[1];
const H = { Authorization: `Bearer ${ANON}`, apikey: ANON };
const TABLE = `${URL_}/rest/v1/kv_store_e46cd33a`;
const TYPES = { interview: 'take-an-interview', repeat: 'listen-and-repeat' };
const STYLE = {
  ask: { context: 'A friendly university researcher interviewing a student. Warm, clear and natural, at an even pace.' },
  intro: {},
  repeat: { context: 'A friendly campus staff member training a new student assistant. Clear, natural and steady, saying one short sentence.' },
};
// Repeat 문장 목소리 후보. F1 은 안내 목소리라 뺀다
const WOMEN = ['F3', 'F6', 'F2', 'F5', 'F4'], MEN = ['M5', 'M1', 'M6', 'M2', 'M3'];

const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const sha = s => crypto.createHash('sha1').update(s).digest('hex');
const nameOf = (kind, voice, text) => `${kind}-${sha(voice + '|' + clean(text).toLowerCase()).slice(0, 16)}.mp3`;
const textOf = q => q.scriptText || q.questionText;

/** Listen and Repeat 묶음의 문장 목소리. 내용으로 정하므로 같은 묶음은 언제나 같은 목소리 */
function repeatVoice(s) {
  const n = parseInt(sha(s.questions.map(q => clean(textOf(q)).toLowerCase()).join('|')).slice(0, 8), 16);
  const says = /\b(she|he)\s+says\b/i.exec(s.context || '')?.[1]?.toLowerCase();
  const pool = says ? (says === 'she' ? WOMEN : MEN) : n % 2 ? MEN : WOMEN;
  return pool[Math.floor(n / 2) % pool.length];
}
const isRepeat = key => key.includes(`:${TYPES.repeat}:`);

function typesFromArgs(args) {
  const i = args.indexOf('--type');
  if (i < 0) return Object.values(TYPES);
  const t = TYPES[args[i + 1]];
  if (!t) { console.log('--type 은 repeat 또는 interview'); process.exit(1); }
  return [t];
}

async function loadSets(types) {
  const out = [];
  for (const type of types) {
    for (let from = 0; ; from += 200) {
      const r = await fetch(`${TABLE}?select=key,value&key=like.qbank:Speaking:*:${type}:*&order=key.desc&limit=200&offset=${from}`, { headers: H });
      if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
      const rows = await r.json();
      out.push(...rows);
      if (rows.length < 200) break;
    }
  }
  // 날짜 있는 묶음을 최근 것부터, 날짜 없는 묶음은 맨 뒤
  const dated = out.filter(x => /:\d{4}-/.test(x.key)).sort((a, b) => b.key.split(':')[2].localeCompare(a.key.split(':')[2]));
  return dated.concat(out.filter(x => !/:\d{4}-/.test(x.key)));
}
/** 묶음 하나에서 만들 음원: intro(상황 안내)와 문제마다 하나 */
function plan({ key, value: s }) {
  const repeat = isRepeat(key);
  const kind = repeat ? 'repeat' : 'ask', voice = repeat ? repeatVoice(s) : ROLES.interviewer;
  const job = (k, v, text) => (clean(text) ? { kind: k, voice: v, text: clean(text), file: nameOf(k, v, text) } : null);
  return {
    intro: s.introAudioUrl ? null : job('intro', ROLES.narrator, s.context),
    questions: s.questions.map(q => (q.audioUrl ? null : job(kind, voice, textOf(q)))),
  };
}
function jobsOf(sets) {
  const jobs = new Map();
  for (const set of sets) {
    const p = plan(set);
    for (const j of [p.intro, ...p.questions]) if (j) jobs.set(j.file, j);
  }
  return [...jobs.values()];
}
async function pool(list, n, fn) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) await fn(list[i++]); })); }
const has = j => fs.existsSync(path.join(OUT, j.file));

async function make(limit, types) {
  fs.mkdirSync(OUT, { recursive: true });
  const all = jobsOf(await loadSets(types)), todo = all.filter(j => !has(j)).slice(0, limit || undefined);
  console.log(`전체 ${all.length} · 만들 것 ${todo.length} · ${todo.reduce((n, j) => n + j.text.length, 0)}자`);
  let ok = 0, streak = 0; const bad = [];
  await pool(todo, 5, async j => {
    if (streak >= 15) return; // 잔액 부족이나 키 오류면 계속 두드리지 않는다
    for (let k = 0; ; k++) {
      try {
        const buf = await synth(j.text, j.voice, STYLE[j.kind]);
        fs.writeFileSync(path.join(OUT, j.file + '.part'), buf); fs.renameSync(path.join(OUT, j.file + '.part'), path.join(OUT, j.file));
        streak = 0; if (++ok % 100 === 0) console.log(`${ok}/${todo.length}`);
        return;
      } catch (e) {
        if (k < 3) { await new Promise(r => setTimeout(r, 1500 * 2 ** k)); continue; }
        streak++; bad.push(`${j.file} ${String(e.message).slice(0, 160)}`); return;
      }
    }
  });
  console.log(`완료 ${ok} · 실패 ${bad.length}`, bad.slice(0, 5));
  if (streak >= 15) { console.log('연속 15번 실패해서 멈췄어요. 키와 잔액을 확인하세요.'); process.exitCode = 1; }
}

function odd(all) {
  const rate = all.filter(has).map(j => ({ ...j, sec: fs.statSync(path.join(OUT, j.file)).size / 8000 })).map(j => ({ ...j, cps: j.text.length / j.sec }));
  return { rate, odd: rate.filter(j => j.cps > 24 || j.cps < 8) };
}
async function check(types) {
  const all = jobsOf(await loadSets(types)), { rate, odd: o } = odd(all);
  const s = rate.map(r => r.cps).sort((a, b) => a - b);
  const byKind = Object.entries(all.reduce((m, j) => ({ ...m, [j.kind]: (m[j.kind] || 0) + 1 }), {})).map(([k, n]) => `${k} ${n}`).join(', ');
  console.log(`필요 ${all.length} (${byKind}) · ${all.reduce((n, j) => n + j.text.length, 0)}자`);
  console.log(`있음 ${rate.length}/${all.length}` + (s.length ? ` · 초당 글자 ${s[0].toFixed(1)}~${s[s.length >> 1].toFixed(1)}~${s.at(-1).toFixed(1)} · 이상 ${o.length}` : ''));
  o.slice(0, 15).forEach(j => console.log(j.file, j.sec.toFixed(1) + 's', j.text));
}

async function link(types) {
  const sets = await loadSets(types), all = jobsOf(sets), ready = all.filter(has), urls = new Map();
  const dir = 'qbank/tts/', pub = f => `${URL_}/storage/v1/object/public/listening-audio/${dir}${f}`;
  let up = 0; const bad = [];
  await pool(ready, 8, async j => {
    for (let k = 0; k < 4; k++) {
      const r = await fetch(`${URL_}/storage/v1/object/listening-audio/${dir}${j.file}`, { method: 'POST', headers: { ...H, 'Content-Type': 'audio/mpeg', 'cache-control': 'max-age=31536000' }, body: fs.readFileSync(path.join(OUT, j.file)) }).catch(e => ({ ok: false, text: async () => e.message }));
      const t = r.ok ? '' : await r.text();
      if (r.ok || /duplicate|already exists/i.test(t)) { urls.set(j.file, pub(j.file)); up++; return; }
      if (k === 3) bad.push(j.file + ' ' + t.slice(0, 120)); else await new Promise(s => setTimeout(s, 800 * 2 ** k));
    }
  });
  console.log(`올림 ${up}/${ready.length}`, bad.slice(0, 5));
  let n = 0, partial = 0;
  await pool(sets, 6, async ({ key }) => {
    // 그사이 고친 내용을 덮어쓰지 않도록 저장 직전에 다시 읽는다
    const get = await fetch(`${TABLE}?select=value&key=eq.${encodeURIComponent(key)}`, { headers: H });
    const s = (await get.json())[0]?.value; if (!s) return;
    const p = plan({ key, value: s });
    // 한 묶음 안에서 음원이 있다 없다 하지 않게, 빠진 음원이 다 준비된 묶음만 연결한다
    if ([p.intro, ...p.questions].some(j => j && !urls.has(j.file))) { partial++; return; }
    let hit = false;
    const intro = p.intro && urls.get(p.intro.file);
    if (intro) { s.introAudioUrl = intro; hit = true; }
    s.questions.forEach((q, i) => { const u = p.questions[i] && urls.get(p.questions[i].file); if (u) { q.audioUrl = u; hit = true; } });
    if (!hit) return;
    s.meta.updatedAt = new Date().toISOString();
    const r = await fetch(`${TABLE}?key=eq.${encodeURIComponent(key)}`, { method: 'PATCH', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ value: s }) });
    if (!r.ok) throw new Error(`${key}: ${r.status} ${await r.text()}`);
    n++;
  });
  console.log(`연결한 세트 ${n}` + (partial ? ` · 음원이 덜 만들어져 건너뛴 세트 ${partial} (make 를 마저 돌린 뒤 다시 link)` : ''));
}

const [cmd, ...args] = process.argv.slice(2);
const types = typesFromArgs(args), limit = Number(args.find(a => /^\d+$/.test(a)));
const run = { make: () => make(limit, types), check: () => check(types), link: () => link(types) }[cmd];
if (!run) { console.log('make [개수] | check | link   (--type repeat|interview)'); process.exit(1); }
run().catch(e => { console.error(e.message); process.exit(1); });
