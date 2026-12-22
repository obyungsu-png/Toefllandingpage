#!/usr/bin/env node
/**
 * 문제은행(Test 탭) 인터뷰 음원을 화산엔진 TTS 로 만든다. 음원이 이미 있는 문제는 건드리지 않는다.
 *
 *   node scripts/bank-tts.cjs make [개수]   # 음원 만들기 (tts_samples/bank/). 최근 날짜부터, 이미 만든 것은 건너뜀
 *   node scripts/bank-tts.cjs check         # 빠진 것과 길이가 이상한 것 찾기
 *   node scripts/bank-tts.cjs link          # 저장소에 올리고 문제에 연결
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
const VOICE = {
  ask: { voice: ROLES.interviewer, opts: { context: 'A friendly university researcher interviewing a student. Warm, clear and natural, at an even pace.' } },
  intro: { voice: ROLES.narrator, opts: {} },
};

const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const nameOf = (kind, text) => `${kind}-${crypto.createHash('sha1').update(VOICE[kind].voice + '|' + clean(text).toLowerCase()).digest('hex').slice(0, 16)}.mp3`;

async function loadSets() {
  const out = [];
  for (let from = 0; ; from += 200) {
    const r = await fetch(`${TABLE}?select=key,value&key=like.qbank:Speaking:*:take-an-interview:*&order=key.desc&limit=200&offset=${from}`, { headers: H });
    if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
    const rows = await r.json();
    out.push(...rows);
    if (rows.length < 200) return out.filter(x => /:\d{4}-/.test(x.key)).concat(out.filter(x => !/:\d{4}-/.test(x.key)));
  }
}
function jobsOf(sets) {
  const jobs = new Map();
  const add = (kind, text) => { if (clean(text)) jobs.set(nameOf(kind, text), { kind, text: clean(text), file: nameOf(kind, text) }); };
  for (const { value: s } of sets) {
    if (!s.introAudioUrl) add('intro', s.context);
    for (const q of s.questions) if (!q.audioUrl) add('ask', q.scriptText || q.questionText);
  }
  return [...jobs.values()];
}
async function pool(list, n, fn) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) await fn(list[i++]); })); }
const has = j => fs.existsSync(path.join(OUT, j.file));

async function make(limit) {
  fs.mkdirSync(OUT, { recursive: true });
  const all = jobsOf(await loadSets()), todo = all.filter(j => !has(j)).slice(0, limit || undefined);
  console.log(`전체 ${all.length} · 만들 것 ${todo.length} · ${todo.reduce((n, j) => n + j.text.length, 0)}자`);
  let ok = 0, streak = 0; const bad = [];
  await pool(todo, 5, async j => {
    if (streak >= 15) return; // 잔액 부족이나 키 오류면 계속 두드리지 않는다
    for (let k = 0; ; k++) {
      try {
        const buf = await synth(j.text, VOICE[j.kind].voice, VOICE[j.kind].opts);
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
}

function odd(all) {
  const rate = all.filter(has).map(j => ({ ...j, sec: fs.statSync(path.join(OUT, j.file)).size / 8000 })).map(j => ({ ...j, cps: j.text.length / j.sec }));
  return { rate, odd: rate.filter(j => j.cps > 24 || j.cps < 8) };
}
async function check() {
  const all = jobsOf(await loadSets()), { rate, odd: o } = odd(all);
  const s = rate.map(r => r.cps).sort((a, b) => a - b);
  console.log(`있음 ${rate.length}/${all.length} · 초당 글자 ${s[0]?.toFixed(1)}~${s[s.length >> 1]?.toFixed(1)}~${s.at(-1)?.toFixed(1)} · 이상 ${o.length}`);
  o.slice(0, 15).forEach(j => console.log(j.file, j.sec.toFixed(1) + 's', j.text));
}

async function link() {
  const sets = await loadSets(), all = jobsOf(sets), ready = all.filter(has), urls = new Map();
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
  let n = 0;
  await pool(sets, 6, async ({ key }) => {
    // 그사이 고친 내용을 덮어쓰지 않도록 저장 직전에 다시 읽는다
    const get = await fetch(`${TABLE}?select=value&key=eq.${encodeURIComponent(key)}`, { headers: H });
    const s = (await get.json())[0]?.value; if (!s) return;
    let hit = false;
    const intro = !s.introAudioUrl && urls.get(nameOf('intro', s.context));
    if (intro) { s.introAudioUrl = intro; hit = true; }
    for (const q of s.questions) { const u = !q.audioUrl && urls.get(nameOf('ask', q.scriptText || q.questionText)); if (u) { q.audioUrl = u; hit = true; } }
    if (!hit) return;
    s.meta.updatedAt = new Date().toISOString();
    const r = await fetch(`${TABLE}?key=eq.${encodeURIComponent(key)}`, { method: 'PATCH', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ value: s }) });
    if (!r.ok) throw new Error(`${key}: ${r.status} ${await r.text()}`);
    n++;
  });
  console.log(`연결한 세트 ${n}`);
}

const [cmd, arg] = process.argv.slice(2);
const run = { make: () => make(Number(arg)), check, link }[cmd];
if (!run) { console.log('make | check | link'); process.exit(1); }
run().catch(e => { console.error(e.message); process.exit(1); });
