#!/usr/bin/env node
/**
 * 문제은행(Test 탭) 리스닝 음원을 화산엔진 TTS 로 만든다. 돈이 드므로 먼저 check 로 글자 수를 본다 (1만 자 = 약 3위안).
 *
 *   node scripts/listening-tts.cjs check 2026-10 2026-11          # 남은 글자 수와 예상 비용
 *   node scripts/listening-tts.cjs make  2026-10 --max 50000      # 이 글자 수까지만 만들기 (--max 필수)
 *        --type response|announcement|conversation|lecture  ·  --limit 3
 *   node scripts/listening-tts.cjs link  2026-10                  # 올리고 문제에 연결 (백업 후)
 *
 *   node scripts/listening-tts.cjs tpo 64 65 [--apply]           # TPO 의 빈 음원을 이미 산 음원으로 채우기 (무료, 새로 만들지 않음)
 *
 * 대화의 화자는 listening-speakers.json (문장 번호로 바뀌는 곳을 적은 표). 표에 없는 대화는 만들지 않는다.
 * 같은 대본은 날짜가 달라도 한 번만 만들고, 문제은행이나 TPO 에 이미 있는 음원은 그대로 쓴다 (link 는 무료). 날짜 없는 세트는 none. 만든 파일: tts_samples/listening/
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { synth } = require('./volc-tts.cjs');
const { styleFor, joinWithPauses } = require('./tpo-to-tts.cjs');
const { loadPaid, textKey } = require('./paid-audio.cjs');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'tts_samples', 'listening');
const info = fs.readFileSync(path.join(ROOT, 'src/utils/supabase/info.tsx'), 'utf8');
const URL_ = `https://${info.match(/projectId\s*=\s*"([^"]+)"/)[1]}.supabase.co`, ANON = info.match(/publicAnonKey\s*=\s*"([^"]+)"/)[1];
const H = { Authorization: `Bearer ${ANON}`, apikey: ANON }, TABLE = `${URL_}/rest/v1/kv_store_e46cd33a`, DIR = 'qbank/tts/';
const WOMEN = ['F2', 'F3', 'F4', 'F5', 'F6'], MEN = ['M1', 'M2', 'M3', 'M5', 'M6']; // F1 은 안내 목소리
const SPEAKERS = path.join(__dirname, 'listening-speakers.json');

const clean = s => String(s || '').replace(/\s+/g, ' ').replace(/(\.m\.) ,/g, '$1,').trim();
const sha = s => crypto.createHash('sha1').update(s).digest('hex');

/** 문장으로 자른다. Dr. / p.m. / 3.5 / 이름 머리글자에서는 자르지 않는다 */
function sentences(t) {
  const D = '\u0001';
  return (clean(t).replace(/\b(Mr|Mrs|Ms|Dr|Prof|St|Mt|vs|etc)\.(?=\s)/g, `$1${D}`).replace(/\b([ap])\.m\.(?=,|\s+[a-z0-9])/gi, `$1${D}m${D}`).replace(/\b([ap])\.m\./gi, `$1${D}m.`)
    .replace(/\b([A-Z])\.(?=[A-Z]\.|\s[A-Z])/g, `$1${D}`).replace(/(\d)\.(?=\d)/g, `$1${D}`).match(/[^.!?]+[.!?]+["”’')]*|[^.!?]+$/g) || [t])
    .map(s => s.trim().split(D).join('.')).filter(Boolean);
}
/** 아주 짧은 문장("Yes.")은 옆 문장에 붙여 억양이 자연스럽게 */
function merge(list) {
  const out = [];
  for (const s of list) { const l = out[out.length - 1]; if (l && (s.length < 12 || l.length < 12) && l.length + s.length < 160) out[out.length - 1] = `${l} ${s}`; else out.push(s); }
  return out;
}
const pick = (list, n) => list[n % list.length];
/** 해설에서 교수를 she/he 로 부르면 그 성별을 따른다 */
function gender(s) {
  const t = s.questions.map(q => q.explanation || '').join(' ');
  const w = (t.match(/\b(she|her)\b/gi) || []).length, m = (t.match(/\b(he|his|him)\b/gi) || []).length;
  return w > m * 2 ? 'W' : m > w * 2 ? 'M' : null;
}
let table; const speakers = () => (table ??= JSON.parse(fs.readFileSync(SPEAKERS, 'utf8')));

function build(type, text, set) {
  const k = textKey(text), n = parseInt(k.slice(0, 8), 16), st = styleFor(type), w = pick(WOMEN, n >>> 3), m = pick(MEN, n >>> 7);
  let turns;
  if (/conversation/i.test(type)) {
    const sp = speakers()[k]; if (!sp) return { k, type, missing: true, text: clean(text), chars: 0 };
    let g = sp.first; turns = [];
    sentences(text).forEach((s, i) => { if (sp.turns.includes(i)) g = g === 'W' ? 'M' : 'W'; const v = g === 'W' ? w : m, l = turns[turns.length - 1]; if (l && l[0] === v) l[1].push(s); else turns.push([v, [s]]); });
  } else {
    const g = (/lecture/i.test(type) && gender(set)) || (n % 2 ? 'M' : 'W');
    turns = [[g === 'W' ? w : m, sentences(text)]];
  }
  const pieces = [];
  turns.forEach(([voice, list]) => { const p = merge(list); p.forEach((t, i) => pieces.push({ voice, text: t, opts: { speechRate: st.speechRate, context: st.context }, gap: i < p.length - 1 ? st.sentGap : st.turnGap })); });
  return { k, type, pieces, chars: pieces.reduce((a, p) => a + p.text.length, 0), file: `lis-${sha(JSON.stringify(pieces)).slice(0, 16)}.mp3`, text: clean(text) };
}
async function getJson(q) { for (let t = 0; ; t++) { try { const r = await fetch(TABLE + q, { headers: H }); if (r.ok) return await r.json(); throw new Error(`${r.status}`); } catch (e) { if (t >= 4) throw e; await new Promise(r => setTimeout(r, 800 * 2 ** t)); } } }
async function load(months) {
  const out = [];
  for (const m of months) for (let f = 0; ; f += 100) { const j = await getJson(`?select=key,value&key=like.${encodeURIComponent(`qbank:Listening:${m}${m[0] === '(' ? ':' : '-'}`)}*&order=key&limit=100&offset=${f}`); out.push(...j); if (j.length < 100) break; }
  return out;
}
function jobsOf(rows, all) {
  const by = new Map();
  for (const { value: s } of rows) for (const q of s.questions) { if (!clean(q.scriptText) || (!all && q.audioUrl)) continue; const k = textKey(q.scriptText); if (!by.has(k)) by.set(k, build(s.meta.type, q.scriptText, s)); }
  return by;
}
/** 이미 돈을 내고 만든 음원: 문제은행 전체와 TPO 에 연결된 주소를 대본으로 찾는다 */
let paid = new Map();
const done = j => paid.has(j.k) || onDisk(j);
const onDisk = j => !j.missing && fs.existsSync(path.join(OUT, j.file));
async function pool(list, n, fn) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) await fn(list[i++]); })); }

function report(jobs) {
  const miss = jobs.filter(j => j.missing && !done(j)), todo = jobs.filter(j => !j.missing && !done(j)), n = todo.reduce((a, j) => a + j.chars, 0);
  console.log(`대본 ${jobs.length} · 만들어 둔 것 ${jobs.filter(done).length} · 만들 것 ${todo.length} (${n}자, 약 ${(n * 0.0003).toFixed(1)}위안)` + (miss.length ? ` · 화자를 아직 안 나눈 대화 ${miss.length}` : ''));
  const odd = jobs.filter(onDisk).map(j => ({ j, cps: j.chars / (fs.statSync(path.join(OUT, j.file)).size / 8000) })).filter(x => x.cps > 21 || x.cps < 8);
  odd.forEach(x => console.log('  길이 이상', x.j.file, x.cps.toFixed(1), x.j.text.slice(0, 60)));
}
async function make(jobs, max, limit) {
  fs.mkdirSync(path.join(OUT, '_parts'), { recursive: true });
  let sum = 0; const todo = [];
  for (const j of jobs.filter(j => !j.missing && !done(j))) { if (sum + j.chars > max || (limit && todo.length >= limit)) continue; sum += j.chars; todo.push(j); }
  console.log(`만들 것 ${todo.length} · ${sum}자 · 약 ${(sum * 0.0003).toFixed(1)}위안`);
  let ok = 0, stop = false; const bad = [];
  await pool(todo, 5, async j => {
    if (stop) return;
    const files = [];
    try {
      for (const [i, p] of j.pieces.entries()) {
        const f = path.join(OUT, '_parts', `${j.file.slice(0, -4)}-${sha(p.voice + p.text).slice(0, 8)}-${i}.mp3`); files.push(f);
        if (fs.existsSync(f)) continue; // 중간에 멈췄다가 다시 해도 돈이 두 번 들지 않게
        for (let t = 0; ; t++) { try { const b = await synth(p.text, p.voice, p.opts); if (!b.length) throw new Error('빈 음성'); fs.writeFileSync(f, b); break; } catch (e) { if (/not granted|403/i.test(e.message)) stop = true; if (stop || t >= 8) throw e; await new Promise(r => setTimeout(r, 1200 * 2 ** t)); } }
      }
      joinWithPauses(files, j.pieces.map(p => p.gap), path.join(OUT, j.file));
      files.forEach(f => fs.unlinkSync(f)); if (++ok % 50 === 0) console.log(`${ok}/${todo.length}`);
    } catch (e) { bad.push(`${j.file} ${String(e.message).slice(0, 140)}`); }
  });
  console.log(`완료 ${ok} · 실패 ${bad.length}`, bad.slice(0, 4)); if (stop) console.log('권한·잔액 오류라 멈췄어요. 비용 센터에서 잔액을 확인하세요.');
}
async function link(rows, jobs) {
  const ready = jobs.filter(j => !paid.has(j.k) && onDisk(j)), url = new Map(paid);
  await pool(ready, 8, async j => { for (let t = 0; t < 4; t++) {
    const r = await fetch(`${URL_}/storage/v1/object/listening-audio/${DIR}${j.file}`, { method: 'POST', headers: { ...H, 'Content-Type': 'audio/mpeg', 'cache-control': 'max-age=31536000' }, body: fs.readFileSync(path.join(OUT, j.file)) }).catch(e => ({ ok: false, text: async () => e.message }));
    if (r.ok || /duplicate|already exists/i.test(await r.text())) { url.set(j.k, `${URL_}/storage/v1/object/public/listening-audio/${DIR}${j.file}`); return; }
    await new Promise(s => setTimeout(s, 800 * 2 ** t));
  } });
  console.log(`새로 올림 ${ready.length}, 이미 있던 음원 ${jobs.filter(j => paid.has(j.k)).length}`);
  fs.mkdirSync(path.join(ROOT, 'backups'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'backups', `qbank-listening-before-link-${Date.now()}.json`), JSON.stringify(rows));
  let n = 0, wait = 0;
  await pool(rows, 6, async ({ key }) => {
    const s = (await getJson(`?select=value&key=eq.${encodeURIComponent(key)}`))[0]?.value; if (!s) return;
    const need = s.questions.filter(q => clean(q.scriptText) && !q.audioUrl); if (!need.length) return;
    if (need.some(q => !url.has(textKey(q.scriptText)))) { wait++; return; } // 한 세트가 반만 나오지 않게
    need.forEach(q => { q.audioUrl = url.get(textKey(q.scriptText)); }); s.meta.updatedAt = new Date().toISOString();
    const r = await fetch(`${TABLE}?key=eq.${encodeURIComponent(key)}`, { method: 'PATCH', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ value: s }) });
    if (!r.ok) throw new Error(`${key}: ${r.status}`); n++;
  });
  console.log(`연결한 세트 ${n} · 아직 음원을 기다리는 세트 ${wait}`);
}
/** TPO 의 빈 음원을 이미 산 음원으로 채운다. 새 음성은 절대 만들지 않는다 */
async function fillTpo(numbers, apply) {
  const { API } = require('./tpo-to-tts.cjs'), have = await loadPaid();
  for (const n of numbers) {
    const r = await fetch(`${API}/tpo-tests/${n}`, { headers: H }); if (!r.ok) { console.log(`TPO ${n}: 읽지 못함 (${r.status})`); continue; }
    const tpo = await r.json(), before = JSON.stringify(tpo, null, 2); let hit = 0; const none = [];
    for (const sec of tpo.sections || []) {
      const qs = sec.questions || [];
      if (sec.sectionType === 'Listening') {
        // 같은 대본을 쓰는 문항들은 첫 문항에만 음원이 있다
        const by = new Map(); qs.forEach((q, i) => { const s = clean(q.scriptText); if (s) by.set(s, [...(by.get(s) || []), { q, i }]); });
        for (const [s, list] of by) { if (list.some(x => x.q.audioUrl)) continue; const u = have.listening(list[0].q.scriptText); if (u) { list[0].q.audioUrl = u; hit++; } else none.push(`Listening ${list[0].i + 1}번`); }
      } else if (sec.sectionType === 'Speaking') {
        for (const [part, size] of [[/repeat/i, 7], [/interview/i, 4]]) {
          const list = qs.filter(q => part.test(q.questionType || ''));
          for (let i = 0; i < list.length; i += size) {
            const block = list.slice(i, i + size); if (block.some(q => q.audioUrl || q.videoUrl)) { block.filter(q => !q.audioUrl && !q.videoUrl).forEach(q => none.push(`Speaking ${qs.indexOf(q) + 1}번`)); continue; }
            const urls = have.speaking(block.map(q => q.scriptText || q.correctAnswer));
            if (urls) block.forEach((q, k) => { q.audioUrl = urls[k]; hit++; }); else none.push(...block.map(q => `Speaking ${qs.indexOf(q) + 1}번`));
          }
        }
      }
    }
    console.log(`TPO ${n}: 이미 산 음원으로 채울 것 ${hit}개 · 은행에 없는 것 ${none.length}개${none.length ? ` (${none.join(', ')})` : ''}`);
    if (!apply || !hit) continue;
    fs.mkdirSync(path.join(ROOT, 'backups'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'backups', `tpo${n}-before-fill-${Date.now()}.json`), before);
    tpo.updatedAt = new Date().toISOString();
    const w = await fetch(`${API}/tpo-tests`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify(tpo) });
    if (!w.ok) throw new Error(`TPO ${n} 저장 실패: ${w.status}`); console.log(`TPO ${n}: 연결 완료`);
  }
}
module.exports = { sentences, textKey, build };
if (require.main === module) (async () => {
  const [cmd, ...a] = process.argv.slice(2), opt = n => { const i = a.indexOf(n); return i < 0 ? null : a[i + 1]; };
  const months = a.filter(x => /^\d{4}-\d\d$|^none$/.test(x)).map(x => (x === 'none' ? '(날짜 없음)' : x)), type = opt('--type');
  if (!['check', 'make', 'link', 'tpo'].includes(cmd) || (cmd === 'tpo' ? !a.some(x => /^\d+$/.test(x)) : !months.length) || (cmd === 'make' && !Number(opt('--max')))) { console.log('check|make|link <2026-10 …> [--type …] [--limit n]  · make 는 --max <글자 수> 필수\ntpo <번호 …> [--apply]  TPO 에 이미 산 음원 연결 (무료)'); process.exit(1); }
  if (cmd === 'tpo') return fillTpo(a.filter(x => /^\d+$/.test(x)), a.includes('--apply'));
  paid = (await loadPaid()).text;
  const rows = (await load(months)).filter(r => !type || r.value.meta.type.toLowerCase().includes(type));
  const jobs = [...jobsOf(rows).values()];
  if (cmd === 'make') await make(jobs, Number(opt('--max')), Number(opt('--limit')) || 0);
  if (cmd === 'link') await link(rows, jobs); else report(jobs);
})().catch(e => { console.error(e.message); process.exit(1); });
