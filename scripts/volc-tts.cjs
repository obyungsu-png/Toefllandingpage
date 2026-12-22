#!/usr/bin/env node
/**
 * 화산엔진(豆包语音) 복제 음성 TTS — TOEFL 리스닝/스피킹 음성 생성기
 *
 * 준비: .env.local 에 VOLC_TTS_API_KEY=<새 API Key> 한 줄 추가 (커밋 금지)
 *
 * 사용법:
 *   node scripts/volc-tts.cjs check            # 6개 음색 상태·버전(리소스 ID) 확인
 *   node scripts/volc-tts.cjs sample           # TOEFL 샘플 생성 → tts_samples/volc/
 *   node scripts/volc-tts.cjs say F1 "Hello"   # 한 문장 테스트
 *
 * API: POST https://openspeech.bytedance.com/api/v3/tts/unidirectional
 *      헤더 X-Api-Key + X-Api-Resource-Id(seed-icl-1.0 | seed-icl-2.0)
 *      응답: JSON 객체 스트림, 각 객체 data = base64 오디오, 끝 code 20000000
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');

// ── 사용자 음색 (화산 콘솔 声音复刻) ─────────────────────────────
const VOICES = {
  M1: 'S_9EbAkcZo2', // 남자 1
  M2: 'S_F4JykcZo2', // 남자 2
  M3: 'S_bxNxkcZo2', // 남자 3
  F1: 'S_tWJzkcZo2', // 여자 1
  F2: 'S_lMazkcZo2', // 여자 2
  F3: 'S_RefykcZo2', // 여자 3
  M5: 'S_z1BgzjZo2', // 남자 5
  M6: 'S_7nbwkcZo2', // 남자 6
  F4: 'S_L3NfzjZo2', // 여자 4
  F5: 'S_NovhzjZo2', // 여자 5
  F6: 'S_nHjxkcZo2', // 여자 6
};

// ── 역할별 기본 배정 (원하면 여기만 바꾸면 됨) ───────────────────
const ROLES = {
  narrator: 'F1',      // 안내 멘트 ("Listen to a conversation…")
  professor: 'M1',     // 강의 / Academic Talk
  convA: 'F2',         // 대화 화자 A
  convB: 'M2',         // 대화 화자 B
  responseQ: 'M3',     // Listen and Choose a Response 질문
  interviewer: 'F3',   // 스피킹 Interview 질문자
};

function loadKey() {
  const envPath = path.join(ROOT, '.env.local');
  const env = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
  const m = env.match(/^VOLC_TTS_API_KEY=(.*)$/m);
  const key = (process.env.VOLC_TTS_API_KEY || (m && m[1]) || '').trim().replace(/^["']|["']$/g, '');
  if (!key) {
    console.error('❌ VOLC_TTS_API_KEY 가 없습니다. .env.local 에 VOLC_TTS_API_KEY=<키> 를 추가하세요.');
    process.exit(1);
  }
  return key;
}
let _key = null;
const key = () => (_key ??= loadKey());
const BASE = 'https://openspeech.bytedance.com/api/v3/tts';

// 음색별 리소스 ID 캐시 (check 결과)
const resourceCache = {};

/** 음색 상태 조회 → { status, modelType, resourceId } */
async function getVoice(speakerId) {
  const res = await fetch(`${BASE}/get_voice`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Api-Key': key(), 'X-Api-Request-Id': crypto.randomUUID() },
    body: JSON.stringify({ speaker_id: speakerId }),
  });
  const text = await res.text();
  let j; try { j = JSON.parse(text); } catch { throw new Error(`get_voice ${res.status}: ${text.slice(0, 300)}`); }
  if (!res.ok) throw new Error(`get_voice ${res.status}: ${text.slice(0, 300)}`);
  const st = Array.isArray(j.speaker_status) ? j.speaker_status : [];
  const modelType = st.length ? st[0].model_type : undefined;
  // model_type 4,5 = ICL 2.0 계열 / 1,2,3 = 1.0 계열
  const resourceId = [4, 5].includes(Number(modelType)) ? 'seed-icl-2.0' : 'seed-icl-1.0';
  return { status: j.status, modelType, resourceId, raw: j };
}

async function resourceFor(speakerId) {
  if (!resourceCache[speakerId]) {
    // 이 계정은 seed-icl-2.0 만 권한이 있음 (1.0 계열 음색도 2.0 리소스로 합성됨, 2026-12 확인)
    resourceCache[speakerId] = process.env.VOLC_TTS_RESOURCE_ID || 'seed-icl-2.0';
  }
  return resourceCache[speakerId];
}

/** 스트림 텍스트에서 연속된 JSON 객체를 모두 꺼냄 (줄바꿈 유무와 무관) */
function parseJsonStream(text) {
  const out = [];
  let depth = 0, start = -1, inStr = false, esc = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '{') { if (depth === 0) start = i; depth++; }
    else if (c === '}') { depth--; if (depth === 0 && start >= 0) { try { out.push(JSON.parse(text.slice(start, i + 1))); } catch { /* skip */ } start = -1; } }
  }
  return out;
}

/**
 * 텍스트 → mp3 Buffer
 * @param {string} text
 * @param {string} voice  VOICES 키(F1…) 또는 S_ 음색 ID
 * @param {{ speechRate?: number }} opts  speechRate: -50(0.5배) ~ 100(2배), 0 = 기본
 */
async function synth(text, voice, opts = {}) {
  const speaker = VOICES[voice] || voice;
  const resourceId = await resourceFor(speaker);
  const res = await fetch(`${BASE}/unidirectional`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Api-Key': key(),
      'X-Api-Resource-Id': resourceId,
      'X-Api-Request-Id': crypto.randomUUID(),
    },
    body: JSON.stringify({
      user: { uid: 'toefl-tts' },
      req_params: {
        text,
        speaker,
        audio_params: { format: 'mp3', sample_rate: 24000, bit_rate: 64000, speech_rate: opts.speechRate ?? 0 },
        // 말투 지시 (예: 'Speak like a professor giving a lecture.') — 읽지 않고 억양/분위기에만 반영
        ...(opts.context ? { additions: JSON.stringify({ context_texts: [opts.context] }) } : {}),
      },
    }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`TTS ${res.status} [${voice}/${resourceId}]: ${body.slice(0, 300)}`);
  const objs = parseJsonStream(body);
  const chunks = [];
  for (const o of objs) {
    if (o.code && o.code !== 0 && o.code !== 20000000) throw new Error(`TTS code ${o.code}: ${o.message}`);
    if (o.data) chunks.push(Buffer.from(o.data, 'base64'));
  }
  if (!chunks.length) throw new Error(`TTS 오디오 없음 [${voice}]: ${body.slice(0, 300)}`);
  return Buffer.concat(chunks);
}

/** 여러 턴(화자 교대)을 하나의 mp3 로 */
async function synthTurns(turns, opts) {
  const bufs = [];
  for (const [voice, text] of turns) bufs.push(await synth(text, voice, opts));
  return Buffer.concat(bufs);
}

module.exports = { VOICES, ROLES, synth, synthTurns, getVoice };

// ── 안내/인트로 음성 (narration) ───────────────────────────────
// ⚠️ src/utils/narration.ts 의 normalizeNarrationText / narrationKey 와 동일해야 함
function normalizeNarrationText(text) {
  return text.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
}
function narrationKey(text) {
  const s = normalizeNarrationText(text);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

/** 소스 코드에 고정된 안내 문장 수집 */
function collectStaticNarration() {
  const dir = path.join(ROOT, 'src', 'components');
  const texts = [];
  const unq = (q, s) => s.replace(new RegExp('\\\\' + q, 'g'), q);
  const patterns = [
    /useSpeechEffect\(\s*(?:[\w.!]+\s*\?\s*''\s*:\s*)?(['"`])((?:\\.|(?!\1)[^\\])+)\1/g,
    /DEFAULT_INTRO_TEXT\s*=\s*(['"`])((?:\\.|(?!\1)[^\\])+)\1/g,
    /const text\s*=\s*(['"`])((?:\\.|(?!\1)[^\\])+)\1/g,
    /textToRead\s*=\s*introText\s*\|\|\s*questionText\s*\|\|\s*(['"`])((?:\\.|(?!\1)[^\\])+)\1/g,
  ];
  for (const f of fs.readdirSync(dir)) {
    if (!/\.tsx$/.test(f)) continue;
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    if (!/useSpeechEffect|speakWithBritishFemaleVoice|speakHighQuality/.test(src)) continue;
    for (const re of patterns) {
      for (const m of src.matchAll(re)) {
        const t = unq(m[1], m[2]).trim();
        if (t.length >= 20 && !t.includes('${')) texts.push({ text: t, from: f });
      }
    }
  }
  return texts;
}

/** TPO 데이터의 CMS 안내 문장(introText, 스피킹 context) 수집 */
async function collectTpoNarration(tpoNumber) {
  const info = fs.readFileSync(path.join(ROOT, 'src/utils/supabase/info.tsx'), 'utf8');
  const projectId = info.match(/projectId\s*=\s*"([^"]+)"/)[1];
  const anon = info.match(/publicAnonKey\s*=\s*"([^"]+)"/)[1];
  const res = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-e46cd33a/tpo-tests/${tpoNumber}`, { headers: { Authorization: `Bearer ${anon}` } });
  if (!res.ok) throw new Error(`tpo-tests/${tpoNumber}: ${res.status}`);
  const t = await res.json();
  const texts = [];
  for (const s of t.sections || []) {
    if (!/listen|speak/i.test(s.sectionType || '')) continue;
    for (const q of s.questions || []) {
      if (q.introText && q.introText.trim()) texts.push({ text: q.introText.trim(), from: `TPO${tpoNumber} ${q.questionType}` });
      if (/speak/i.test(s.sectionType) && q.context && q.context.trim()) texts.push({ text: q.context.trim(), from: `TPO${tpoNumber} ${q.questionType} context` });
    }
  }
  return texts;
}

async function buildNarration(args) {
  const dry = args.includes('--dry');
  const tpoIdx = args.indexOf('--tpo');
  const items = collectStaticNarration();
  if (tpoIdx >= 0 && args[tpoIdx + 1]) items.push(...await collectTpoNarration(args[tpoIdx + 1]));

  const manifestPath = path.join(ROOT, 'src', 'data', 'narrationManifest.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
  const outDir = path.join(ROOT, 'public', 'tts', 'narration');
  fs.mkdirSync(outDir, { recursive: true });

  const seen = new Set();
  let made = 0, skipped = 0;
  for (const { text, from } of items) {
    const key = narrationKey(text);
    if (seen.has(key)) continue;
    seen.add(key);
    const rel = `tts/narration/${key}.mp3`;
    if (manifest[key] && fs.existsSync(path.join(ROOT, 'public', rel))) { skipped++; continue; }
    console.log(`${dry ? '·' : '▶'} ${key}  [${from}]  ${text.slice(0, 80)}${text.length > 80 ? '…' : ''}`);
    if (dry) continue;
    const buf = await synth(text, ROLES.narrator);
    fs.writeFileSync(path.join(outDir, `${key}.mp3`), buf);
    manifest[key] = rel;
    made++;
  }
  // 리스닝·스피킹 공통 안내는 세트(TPO)별 목소리로도 만든다 → 키 "<문장키>@<음색>", 어떤 TPO 가 어떤 음색인지는 narrationSetVoices.json
  const { voicesForSet } = require('./listening-casting.cjs');
  const setVoices = {};
  for (let n = 1; n <= 300; n++) setVoices[n] = voicesForSet(n).intro;
  const shared = items.filter((x) => /^(Listening|SpeakingIntro|SpeakingListenRepeatIntro|SpeakingTakeInterviewIntro)/.test(x.from));
  const done = new Set();
  for (const { text } of shared) for (const v of new Set(Object.values(setVoices))) {
    const key = `${narrationKey(text)}@${v}`;
    if (v === ROLES.narrator || done.has(key)) continue; // 기본 음색은 위에서 만든 파일
    done.add(key);
    const rel = `tts/narration/${narrationKey(text)}-${v}.mp3`;
    if (manifest[key] && fs.existsSync(path.join(ROOT, 'public', rel))) { skipped++; continue; }
    if (dry) { console.log(`· ${key}`); continue; }
    fs.writeFileSync(path.join(ROOT, 'public', rel), await synth(text, v));
    manifest[key] = rel;
    made++;
  }
  if (!dry) fs.writeFileSync(path.join(ROOT, 'src', 'data', 'narrationSetVoices.json'), JSON.stringify(setVoices) + '\n');
  if (!dry) fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`\n문장 ${seen.size}개 — 새로 생성 ${made}, 이미 있음 ${skipped}${dry ? ' (dry run)' : ''}`);
}

// ── CLI ────────────────────────────────────────────────────────
async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  if (cmd === 'check') {
    for (const [name, id] of Object.entries(VOICES)) {
      try {
        const v = await getVoice(id);
        console.log(`${name} ${id}  status=${v.status}  model_type=${v.modelType}  → ${v.resourceId}`);
      } catch (e) { console.log(`${name} ${id}  ❌ ${e.message}`); }
    }
    return;
  }
  if (cmd === 'say') {
    const [voice, ...words] = args;
    const buf = await synth(words.join(' '), voice);
    const out = path.join(ROOT, 'tts_samples', 'volc', `say_${voice}.mp3`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, buf);
    console.log(out, (buf.length / 1024).toFixed(1) + 'KB');
    return;
  }
  if (cmd === 'sample') {
    const R = ROLES;
    const outDir = path.join(ROOT, 'tts_samples', 'volc');
    fs.mkdirSync(outDir, { recursive: true });
    const jobs = {
      // 리스닝
      '01_narrator_directions.mp3': [[R.narrator, 'Listen to a conversation between two students. Then answer the questions.']],
      '02_listen_response.mp3': [[R.responseQ, 'Why was the history class canceled?']],
      '03_conversation.mp3': [
        [R.convA, 'Are you interested in going to the book fair this Saturday?'],
        [R.convB, 'Absolutely! I love discovering new authors. What time does it start?'],
        [R.convA, 'It starts at 10 AM and goes until four PM. There will be author readings and book signings.'],
        [R.convB, "Sounds perfect! I'll bring my list of favorite authors."],
        [R.convA, "Great! Let's meet up at the entrance at 10."],
      ],
      '04_academic_talk.mp3': [
        [R.narrator, 'Listen to a talk in a biology class.'],
        [R.professor, "Today's topic is the intriguing behavior of honeybees and their communication methods within the hive. One of the most fascinating aspects of their behavior is the waggle dance. When a bee discovers a rich source of nectar, it returns to the hive and performs the waggle dance on the vertical surface of the honeycomb."],
      ],
      // 스피킹
      '05_speaking_listen_repeat.mp3': [[R.narrator, 'Please remember to return your library books by Friday.']],
      '06_speaking_interview.mp3': [[R.interviewer, 'Thank you for joining us today. To start, could you tell me about a hobby you enjoy, and why it is important to you?']],
    };
    for (const [name, turns] of Object.entries(jobs)) {
      try {
        const buf = await synthTurns(turns);
        fs.writeFileSync(path.join(outDir, name), buf);
        console.log('✅', name, (buf.length / 1024).toFixed(1) + 'KB');
      } catch (e) { console.log('❌', name, e.message); }
    }
    // 6개 음색 비교용 — 같은 문장
    for (const v of Object.keys(VOICES)) {
      try {
        const buf = await synth('Welcome to the TOEFL listening section. Please listen carefully.', v);
        fs.writeFileSync(path.join(outDir, `voice_${v}.mp3`), buf);
        console.log('✅', `voice_${v}.mp3`, (buf.length / 1024).toFixed(1) + 'KB');
      } catch (e) { console.log('❌', `voice_${v}`, e.message); }
    }
    return;
  }
  if (cmd === 'narration') {
    await buildNarration(args);
    return;
  }
  console.log('사용법: node scripts/volc-tts.cjs check | sample | narration [--tpo 27] [--dry] | say <F1|M1…> "text"');
}
if (require.main === module) main().catch((e) => { console.error('❌', e.message); process.exit(1); });
