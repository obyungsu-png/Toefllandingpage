/**
 * 이미 돈을 내고 만든 음원 찾기. 문제은행(Test 탭)과 TPO 가 같은 음원을 함께 쓰게 해서 두 번 결제하지 않는다.
 * 음성을 새로 만드는 스크립트(tpo-to-tts, tts-batch, listening-tts)는 만들기 전에 여기서 먼저 찾는다. 찾는 것은 무료.
 *
 *   listening : 대본이 같으면 그 음원 (안내 줄 "Listen to a talk." 과 화자 라벨 "Man:" 은 빼고 비교)
 *   speaking  : 묶음 전체(7문장 / 4질문)가 같을 때만. 문장 하나씩 섞으면 한 묶음 안에서 목소리가 바뀐다
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const info = fs.readFileSync(path.resolve(__dirname, '..', 'src/utils/supabase/info.tsx'), 'utf8');
const ANON = info.match(/publicAnonKey\s*=\s*"([^"]+)"/)[1];
const TABLE = `https://${info.match(/projectId\s*=\s*"([^"]+)"/)[1]}.supabase.co/rest/v1/kv_store_e46cd33a`;

const clean = s => String(s || '').replace(/\s+/g, ' ').replace(/(\.m\.) ,/g, '$1,').trim();
const textKey = t => crypto.createHash('sha1').update(clean(t).toLowerCase().replace(/[^a-z0-9]/g, '')).digest('hex').slice(0, 16);
/** 화자 라벨과 첫 안내 줄을 뺀 대본 */
const spoken = t => String(t || '').split('\n').map(l => l.trim().replace(/^\[?(narrator|man|woman|lecturer|professor|announcer|speaker|host|m|w)(\]:?|:)\s*/i, '')).filter(Boolean).join(' ')
  .replace(/^listen to (an?|part of)\b[^.]*\.\s*/i, '');
const inBank = url => /\/qbank\/tts\//.test(url || '');
/** 문제은행용(qbank/tts/)과 TPO 용(tts-tpo…)으로 만든 음원. 원래 녹음은 아니다 */
const isPaid = url => inBank(url) || /\/listening-audio\/tts-/.test(url || '');

async function getJson(q) {
  for (let t = 0; ; t++) {
    try { const r = await fetch(TABLE + q, { headers: { Authorization: `Bearer ${ANON}`, apikey: ANON } }); if (r.ok) return await r.json(); throw new Error(`이미 만든 음원 목록을 못 읽음 (${r.status})`); }
    catch (e) { if (t >= 4) throw e; await new Promise(r => setTimeout(r, 800 * 2 ** t)); }
  }
}
async function eachRow(like, size, fn) {
  for (let o = 0; ; o += size) { const rows = await getJson(`?select=value&key=like.${like}&order=key&limit=${size}&offset=${o}`); rows.forEach(r => fn(r.value)); if (rows.length < size) return; }
}

/** 목록을 끝까지 못 읽으면 오류로 멈춘다 (모르고 다시 결제하지 않게) */
async function loadPaid() {
  const text = new Map(), sets = new Map(), rest = [];
  const put = q => { for (const k of [textKey(q.scriptText), textKey(spoken(q.scriptText))]) if (!text.has(k)) text.set(k, q.audioUrl); };
  const add = q => { if (!clean(q?.scriptText) || !isPaid(q.audioUrl)) return; if (inBank(q.audioUrl)) put(q); else rest.push(q); };
  await Promise.all([
    eachRow('qbank:Listening:*', 100, v => (v.questions || []).forEach(add)),
    eachRow('tpo:*', 10, v => (v.sections || []).filter(s => /^listening$/i.test(s.sectionType || '')).flatMap(s => s.questions || []).forEach(add)),
    eachRow('qbank:Speaking:*', 100, v => { const qs = v.questions || []; if (qs.length && qs.every(q => isPaid(q.audioUrl))) sets.set(setKey(qs.map(q => q.scriptText || q.questionText)), qs.map(q => q.audioUrl)); }),
  ]);
  rest.forEach(put); // 문제은행 음원이 먼저, 없으면 TPO 에서 만든 것
  return {
    text,
    listening: script => text.get(textKey(script)) || text.get(textKey(spoken(script))),
    speaking: texts => sets.get(setKey(texts)),
  };
}
const setKey = texts => texts.map(textKey).join('|');

module.exports = { loadPaid, isPaid, textKey, spoken };
