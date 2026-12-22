// usage: node put.cjs tpo:1 [--dry]   reads notes/<scope>*.txt + sheets/<scope>.meta.json, merges into kv review-notes:<scope>
const fs = require('fs'), path = require('path');
const info = fs.readFileSync('/home/user/Toefllandingpage/src/utils/supabase/info.tsx', 'utf8');
const U = `https://${info.match(/projectId\s*=\s*"([^"]+)"/)[1]}.supabase.co`, A = info.match(/publicAnonKey\s*=\s*"([^"]+)"/)[1];
const H = { apikey: A, Authorization: `Bearer ${A}`, 'Content-Type': 'application/json' };
const scope = process.argv[2], dry = process.argv.includes('--dry');
const base = scope.replace(/[^a-z0-9]+/gi, '_');
const meta = JSON.parse(fs.readFileSync(`sheets/${base}.meta.json`, 'utf8'));
const files = fs.readdirSync('notes').filter(f => f === `${base}.txt` || f.startsWith(`${base}.`) && f.endsWith('.txt')).map(f => path.join('notes', f));
const notes = { passages: {}, items: {} }, problems = [];
const part = (t, h) => { const m = new RegExp(`\\[${h}\\]\\s*\\n([\\s\\S]*?)(?=\\n\\[[가-힣 ]+\\]\\s*\\n|$)`).exec(t); return m ? m[1].trim() : ''; };
for (const f of files) {
  const text = fs.readFileSync(f, 'utf8');
  for (const blk of text.split(/^(?=@[QSPTV] )/m)) {
    const m = /^@([QSPTV]) (\S+)\s*\n([\s\S]*)$/.exec(blk.trim() + '\n'); if (!m) continue;
    const [, kind, h, body0] = m, body = body0.trim();
    if (kind === 'P' || kind === 'T') {
      if (!meta.passages[h]) { problems.push(`unknown passage ${h}`); continue; }
      (notes.passages[h] ||= {})[kind === 'P' ? 'outline' : 'translation'] = body;
      continue;
    }
    if (!meta.items[h]) { problems.push(`unknown item ${h}`); continue; }
    const it = (notes.items[h] ||= {});
    if (kind === 'S') it.structure = body;
    else if (kind === 'V') it.vocab = body;
    else {
      const choices = part(body, '보기별'), structure = part(body, '근거'), memo = part(body, '메모'), reason = part(body, '정답 이유');
      const lines = choices.split('\n').filter(l => /^[A-H] \((정답|오답)\):/.test(l));
      if (lines.length < 2 || lines.filter(l => /\(정답\)/.test(l)).length !== 1) problems.push(`choices ${h}`);
      if (!/근거 문장:/.test(structure) || !/해석:/.test(structure)) problems.push(`structure ${h}`);
      if (memo.length < 20) problems.push(`memo ${h}`);
      Object.assign(it, { choices, structure, memo }, reason ? { reason } : {});
    }
  }
}
// coverage
const missing = [];
for (const [h, v] of Object.entries(meta.items)) for (const need of v.need) {
  const it = notes.items[h] || {};
  const have = need === 'choices' ? it.choices : need === 'structure' ? it.structure : need === 'memo' ? it.memo : need === 'reason' ? it.reason : need === 'vocab' ? it.vocab : 1;
  if (!have) missing.push(`${v.label}:${need}`);
}
for (const [h, p] of Object.entries(meta.passages)) {
  if (p.lecture && !p.hasOutline && !notes.passages[h]?.outline) missing.push(`P${h}:outline`);
  if (!notes.passages[h]?.translation) missing.push(`P${h}:translation`);
}
console.log(scope, 'items', Object.keys(notes.items).length, 'passages', Object.keys(notes.passages).length, 'problems', problems.length ? problems : 0);
console.log('missing', missing.length, missing.slice(0, 12).join(' '));
if (dry || problems.length) process.exit(problems.length ? 1 : 0);
(async () => {
  const key = `review-notes:${scope}`;
  const old = (await (await fetch(`${U}/rest/v1/kv_store_e46cd33a?select=value&key=eq.${encodeURIComponent(key)}`, { headers: H })).json())[0]?.value || { passages: {}, items: {} };
  const merged = { v: 1, updatedAt: new Date().toISOString(), passages: { ...old.passages }, items: { ...old.items } };
  for (const [h, p] of Object.entries(notes.passages)) merged.passages[h] = { ...merged.passages[h], ...p };
  for (const [h, it] of Object.entries(notes.items)) merged.items[h] = { ...merged.items[h], ...it };
  const r = await fetch(`${U}/rest/v1/kv_store_e46cd33a?on_conflict=key`, { method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ key, value: merged }) });
  console.log('upsert', key, r.status, r.ok ? 'ok' : await r.text());
})();
