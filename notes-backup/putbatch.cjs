// usage: node putbatch.cjs bank_b07 [--dry]  reads notes/bank_b07*.txt + sheets/bank_b07.meta.json, saves review-notes:<set id> per set
const fs = require('fs'), path = require('path');
const info = fs.readFileSync('/home/user/Toefllandingpage/src/utils/supabase/info.tsx', 'utf8');
const U = `https://${info.match(/projectId\s*=\s*"([^"]+)"/)[1]}.supabase.co`, A = info.match(/publicAnonKey\s*=\s*"([^"]+)"/)[1];
const H = { apikey: A, Authorization: `Bearer ${A}`, 'Content-Type': 'application/json' };
const name = process.argv[2], dry = process.argv.includes('--dry');
const meta = JSON.parse(fs.readFileSync(`sheets/${name}.meta.json`, 'utf8'));
const allItems = new Set(), allPass = new Set();
for (const s of Object.values(meta.sets)) { Object.keys(s.items).forEach(h => allItems.add(h)); Object.keys(s.passages).forEach(h => allPass.add(h)); }
const files = fs.readdirSync('notes').filter(f => f === `${name}.txt` || f.startsWith(`${name}.`) && f.endsWith('.txt')).map(f => path.join('notes', f));
const P = {}, I = {}, problems = [];
const part = (t, h) => { const m = new RegExp(`\\[${h}\\]\\s*\\n([\\s\\S]*?)(?=\\n\\[[가-힣 ]+\\]\\s*\\n|$)`).exec(t); return m ? m[1].trim() : ''; };
for (const f of files) for (const blk of fs.readFileSync(f, 'utf8').split(/^(?=@[QSPTV] )/m)) {
  const m = /^@([QSPTV]) (\S+)\s*\n([\s\S]*)$/.exec(blk.trim() + '\n'); if (!m) continue;
  const [, kind, h, b0] = m, body = b0.trim();
  if (kind === 'P' || kind === 'T') { if (!allPass.has(h)) { problems.push(`unknown passage ${h}`); continue; } (P[h] ||= {})[kind === 'P' ? 'outline' : 'translation'] = body; continue; }
  if (!allItems.has(h)) { problems.push(`unknown item ${h}`); continue; }
  const it = (I[h] ||= {});
  if (kind === 'S') it.structure = body;
  else if (kind === 'V') { if (!/^.+?:\s*\S/m.test(body)) problems.push(`vocab ${h}`); it.vocab = body; }
  else {
    const choices = part(body, '보기별'), structure = part(body, '근거'), memo = part(body, '메모'), reason = part(body, '정답 이유');
    const lines = choices.split('\n').filter(l => /^[A-H] \((정답|오답)\):/.test(l));
    if (lines.length < 2 || lines.filter(l => /\(정답\)/.test(l)).length !== 1) problems.push(`choices ${h}`);
    if (!/근거 문장:/.test(structure) || !/해석:/.test(structure)) problems.push(`structure ${h}`);
    if (memo.length < 20) problems.push(`memo ${h}`);
    Object.assign(it, { choices, structure, memo }, reason ? { reason } : {});
  }
}
const missing = [];
for (const [id, s] of Object.entries(meta.sets)) {
  for (const [h, v] of Object.entries(s.items)) for (const need of v.need) { const it = I[h] || {}; if (!(need === 'choices' ? it.choices : need === 'structure' ? it.structure : need === 'memo' ? it.memo : need === 'reason' ? it.reason : need === 'vocab' ? it.vocab : 1)) missing.push(`${h}:${need}`); }
  for (const h of Object.keys(s.passages)) if (!P[h]?.translation) missing.push(`P${h}:translation`);
}
console.log(name, 'sets', Object.keys(meta.sets).length, 'items', Object.keys(I).length, 'passages', Object.keys(P).length, 'problems', problems.length ? problems.slice(0, 15) : 0);
console.log('missing', [...new Set(missing)].length, [...new Set(missing)].slice(0, 15).join(' '));
if (dry || problems.length) process.exit(problems.length ? 1 : 0);
(async () => {
  const ids = Object.keys(meta.sets); let ok = 0, fail = [];
  const work = async (id) => {
    const s = meta.sets[id], key = `review-notes:${id}`;
    const add = { passages: {}, items: {} };
    for (const h of Object.keys(s.passages)) if (P[h]) add.passages[h] = P[h];
    for (const h of Object.keys(s.items)) if (I[h]) add.items[h] = I[h];
    if (!Object.keys(add.passages).length && !Object.keys(add.items).length) return;
    for (let a = 0; a < 4; a++) try {
      const old = (await (await fetch(`${U}/rest/v1/kv_store_e46cd33a?select=value&key=eq.${encodeURIComponent(key)}`, { headers: H })).json())[0]?.value || { passages: {}, items: {} };
      const merged = { v: 1, updatedAt: new Date().toISOString(), passages: { ...old.passages }, items: { ...old.items } };
      for (const [h, p] of Object.entries(add.passages)) merged.passages[h] = { ...merged.passages[h], ...p };
      for (const [h, it] of Object.entries(add.items)) merged.items[h] = { ...merged.items[h], ...it };
      const r = await fetch(`${U}/rest/v1/kv_store_e46cd33a?on_conflict=key`, { method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ key, value: merged }) });
      if (r.ok) { ok++; return; }
    } catch {}
    fail.push(id);
  };
  for (let i = 0; i < ids.length; i += 6) await Promise.all(ids.slice(i, i + 6).map(work));
  console.log('upsert', name, `${ok} sets ok`, fail.length ? `FAILED ${fail.length}: ${fail.slice(0, 5).join(' ')}` : '');
})();
