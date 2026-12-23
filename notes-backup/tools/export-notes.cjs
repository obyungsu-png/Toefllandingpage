// node export-notes.cjs out.json  — every bank batch's notes, only what the DB doesn't already have
const fs = require('fs'), path = require('path');
const info = fs.readFileSync('/home/user/Toefllandingpage/src/utils/supabase/info.tsx', 'utf8');
const U = `https://${info.match(/projectId\s*=\s*"([^"]+)"/)[1]}.supabase.co`, A = info.match(/publicAnonKey\s*=\s*"([^"]+)"/)[1];
const H = { apikey: A, Authorization: `Bearer ${A}` };
const part = (t, h) => { const m = new RegExp(`\\[${h}\\]\\s*\\n([\\s\\S]*?)(?=\\n\\[[가-힣 ]+\\]\\s*\\n|$)`).exec(t); return m ? m[1].trim() : ''; };
const bundle = {}; let problems = 0;
for (const name of fs.readdirSync('sheets').filter(f => /^bank_b\d+\.meta\.json$/.test(f)).map(f => f.replace('.meta.json', '')).sort()) {
  const meta = JSON.parse(fs.readFileSync(`sheets/${name}.meta.json`, 'utf8'));
  const files = fs.readdirSync('notes').filter(f => f === `${name}.txt` || f.startsWith(`${name}.`) && f.endsWith('.txt')).map(f => path.join('notes', f));
  if (!files.length) continue;
  const allItems = new Set(), allPass = new Set();
  for (const s of Object.values(meta.sets)) { Object.keys(s.items).forEach(h => allItems.add(h)); Object.keys(s.passages).forEach(h => allPass.add(h)); }
  const P = {}, I = {};
  for (const f of files) for (const blk of fs.readFileSync(f, 'utf8').split(/^(?=@[QSPTV] )/m)) {
    const m = /^@([QSPTV]) (\S+)\s*\n([\s\S]*)$/.exec(blk.trim() + '\n'); if (!m) continue;
    const [, kind, h, b0] = m, body = b0.trim();
    if (kind === 'P' || kind === 'T') { if (allPass.has(h)) (P[h] ||= {})[kind === 'P' ? 'outline' : 'translation'] = body; else problems++; continue; }
    if (!allItems.has(h)) { problems++; continue; }
    const it = (I[h] ||= {});
    if (kind === 'S') it.structure = body; else if (kind === 'V') it.vocab = body;
    else { const reason = part(body, '정답 이유'); Object.assign(it, { choices: part(body, '보기별'), structure: part(body, '근거'), memo: part(body, '메모') }, reason ? { reason } : {}); }
  }
  for (const [id, s] of Object.entries(meta.sets)) {
    const add = { passages: {}, items: {} };
    for (const h of Object.keys(s.passages)) if (P[h]) add.passages[h] = P[h];
    for (const h of Object.keys(s.items)) if (I[h]) add.items[h] = I[h];
    if (Object.keys(add.passages).length || Object.keys(add.items).length) bundle[`review-notes:${id}`] = add;
  }
}
(async () => {
  const keys = Object.keys(bundle), out = {}; let same = 0;
  for (let i = 0; i < keys.length; i += 60) {
    const q = keys.slice(i, i + 60).map(k => `"${k}"`).join(',');
    const rows = await (await fetch(`${U}/rest/v1/kv_store_e46cd33a?select=key,value&key=in.(${encodeURIComponent(q)})`, { headers: H })).json();
    const db = Object.fromEntries(rows.map(r => [r.key, r.value]));
    for (const k of keys.slice(i, i + 60)) {
      const old = db[k] || { passages: {}, items: {} }, add = bundle[k];
      const differs = Object.entries(add.passages).some(([h, p]) => Object.entries(p).some(([f, v]) => old.passages?.[h]?.[f] !== v))
        || Object.entries(add.items).some(([h, it]) => Object.entries(it).some(([f, v]) => old.items?.[h]?.[f] !== v));
      if (differs) out[k] = add; else same++;
    }
  }
  fs.writeFileSync(process.argv[2], JSON.stringify(out));
  console.log('sets with notes', keys.length, '| already in DB', same, '| to upload', Object.keys(out).length, '| parse problems', problems);
})();
