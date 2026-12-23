#!/usr/bin/env node
/**
 * TPO 리스닝/스피킹 음성을 화산엔진 TTS 로 교체.
 *
 *   node scripts/tpo-to-tts.cjs 27            # 만들기 (로컬: tts_samples/tpo27/), 멈추면 다시 실행해 이어서
 *   node scripts/tpo-to-tts.cjs 27 --check    # 음성 인식으로 대본과 비교
 *   node scripts/tpo-to-tts.cjs 27 --apply    # 백업 → 업로드 → 음원·사진 교체 (만든 파일 그대로)
 *   … --section listening                     # 한 섹션만 (listening | speaking)
 *   … --new-voice                             # 이미 산 음원이 있어도 새로 만들기 (돈이 다시 든다)
 *   … --missing                               # 아직 음원이 없는 문항만
 *   node scripts/tpo-to-tts.cjs 27 --delete-old <replaced.json>   # 교체 후 옛 오디오 파일 삭제
 *
 * 누가 무엇을 읽는지는 tpo-plan.cjs, 인물별 음색은 listening-casting.cjs. 영상 질문은 건드리지 않는다.
 * 백업: backups/tpo<N>-<시각>/ (원본 JSON + 원본 오디오)
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { synth, ROLES } = require('./volc-tts.cjs');
const { MIRROR } = require('./listening-casting.cjs');
const { planTpo, urlOf } = require('./tpo-plan.cjs');
const { loadPaid, isPaid } = require('./paid-audio.cjs');

const ROOT = path.resolve(__dirname, '..');
const info = fs.readFileSync(path.join(ROOT, 'src/utils/supabase/info.tsx'), 'utf8');
const PROJECT = info.match(/projectId\s*=\s*"([^"]+)"/)[1];
const ANON = info.match(/publicAnonKey\s*=\s*"([^"]+)"/)[1];
const API = `https://${PROJECT}.supabase.co/functions/v1/make-server-e46cd33a`;
const STORAGE = `https://${PROJECT}.supabase.co/storage/v1`;
const BUCKET = 'listening-audio';
const H = { Authorization: `Bearer ${ANON}`, apikey: ANON };

// 화자 라벨 → 음색 (volc-tts.cjs VOICES 키)
const SPEAKER_VOICE = {
  narrator: ROLES.narrator, // F1
  man: 'M2',
  woman: 'F2',
  lecturer: 'M1',
  professor: 'M3',
  announcer: 'F3',
  m: 'M2',
  w: 'F2',
  speaker: 'F3',
};
// 유형별 말투: 속도(speechRate -50..100), 문장 사이 쉼, 화자 바뀔 때 쉼, 말투 지시
// 내레이터(안내) 줄은 모든 세트에서 같은 톤을 쓰도록 말투 지시/속도를 적용하지 않음
const STYLES = {
  conversation: { speechRate: 6, sentGap: 0.2, turnGap: 0.35, context: 'A casual, friendly chat between two college students on campus. Warm, relaxed and natural, like talking to a friend.' },
  announcement: { speechRate: 0, sentGap: 0.4, turnGap: 0.5, context: 'A clear, steady announcement read to a group, like a calm narrator giving information. Even pace and neutral tone.' },
  lecture:      { speechRate: -4, sentGap: 0.45, turnGap: 0.5, context: 'A university professor teaching a class. Explaining ideas clearly and engagingly, with natural emphasis, like a real classroom lecture.' },
  response:     { speechRate: 0, sentGap: 0.3, turnGap: 0.4, context: 'Speaking naturally and casually to someone on campus.' },
  default:      { speechRate: 0, sentGap: 0.3, turnGap: 0.5, context: '' },
};
function styleFor(type) {
  const t = type.toLowerCase();
  if (/conversation/.test(t)) return STYLES.conversation;
  if (/announcement/.test(t)) return STYLES.announcement;
  if (/academic talk|lecture/.test(t)) return STYLES.lecture;
  if (/listen and response/.test(t)) return STYLES.response;
  return STYLES.default;
}
const RESPONSE_VOICE = ROLES.responseQ; // Listen and Response 질문 (M3)
const REPEAT_VOICE = 'F3';              // Speaking Listen and Repeat

/** 스크립트 → [[voice, text], …] (같은 화자 연속 줄은 합침). */
function parseTurns(script, defaultVoice) {
  const turns = [];
  let voice = defaultVoice;
  for (const raw of script.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^\[?([A-Za-z][A-Za-z ]{0,20})(?:\]:?|:)\s*(.*)$/); // "Man: …", "[M] …"
    let text = line;
    if (m && SPEAKER_VOICE[m[1].trim().toLowerCase()]) {
      voice = SPEAKER_VOICE[m[1].trim().toLowerCase()];
      text = m[2];
    }
    if (!text.trim()) continue;
    const last = turns[turns.length - 1];
    if (last && last[0] === voice) last[1] += ' ' + text.trim();
    else turns.push([voice, text.trim()]);
  }
  return turns;
}

/** 문장 단위로 나누기 — 긴 글을 한 번에 합성하면 클론 음색이 중간에 끊기거나 음색이 흔들림 */
function splitSentences(text) {
  const parts = text.match(/[^.!?]+(?:[.!?]+["')\]]*|$)\s*/g) || [text];
  const out = [];
  for (const p of parts.map((x) => x.trim()).filter(Boolean)) {
    // 너무 짧은 조각("Yes.", "Okay.")은 앞 문장에 붙여 억양이 자연스럽게
    if (out.length && (p.length < 12 || out[out.length - 1].length < 12) && out[out.length - 1].length + p.length < 160) out[out.length - 1] += ' ' + p;
    else out.push(p);
  }
  return out;
}

/** 동시 요청 한도에 걸리면 잠시 쉬고 다시 (다른 작업이 함께 음성을 만들 때) */
async function synthRetry(text, voice, opts) {
  for (let t = 1; ; t++) {
    try { return await synth(text, voice, opts); }
    catch (e) { if (t >= 8 || !/concurrency/i.test(e.message)) throw e; await new Promise((r) => setTimeout(r, 1000 * t)); }
  }
}

/** mp3 조각들을 지정한 쉼(초)과 함께 하나로 (24kHz mono 64kbps). gaps[i] = i번째 조각 뒤 쉼 */
function joinWithPauses(partFiles, gaps, outFile) {
  const args = ['-hide_banner', '-loglevel', 'error', '-y'];
  partFiles.forEach((f) => args.push('-i', f));
  let filter = '';
  const labels = [];
  partFiles.forEach((_, i) => {
    filter += `[${i}:a]aresample=24000,aformat=channel_layouts=mono[a${i}];`;
    labels.push(`[a${i}]`);
    if (i < partFiles.length - 1) {
      const gap = gaps[i];
      filter += `anullsrc=r=24000:cl=mono,atrim=0:${gap}[s${i}];`;
      labels.push(`[s${i}]`);
    }
  });
  filter += `${labels.join('')}concat=n=${labels.length}:v=0:a=1[out]`;
  args.push('-filter_complex', filter, '-map', '[out]', '-c:a', 'libmp3lame', '-b:a', '64k', outFile);
  execFileSync('ffmpeg', args);
}

async function fetchTpo(n) {
  const r = await fetch(`${API}/tpo-tests/${n}`, { headers: H });
  if (!r.ok) throw new Error(`tpo-tests/${n}: ${r.status}`);
  return r.json();
}

async function uploadMp3(file, name) {
  const r = await fetch(`${STORAGE}/object/${BUCKET}/${name}`, {
    method: 'POST',
    headers: { ...H, 'Content-Type': 'audio/mpeg', 'x-upsert': 'true', 'cache-control': '3600' },
    body: fs.readFileSync(file),
  });
  if (!r.ok) throw new Error(`upload ${name}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return `${STORAGE}/object/public/${BUCKET}/${name}`;
}

/** 음원 하나를 문장 조각으로 */
function piecesOf(g) {
  const st = styleFor(g.type);
  const out = [];
  g.turns.forEach(([voice, text]) => {
    const narr = voice === g.intro && g.turns.length > 1;
    const opts = narr ? {} : { speechRate: st.speechRate, context: st.context };
    const sents = splitSentences(text);
    sents.forEach((t, k) => out.push({ voice, text: t, opts, gap: k < sents.length - 1 ? st.sentGap : (narr ? 0.8 : st.turnGap) }));
  });
  return out;
}
const samplesDir = (n) => path.join(ROOT, 'tts_samples', `tpo${n}`);
const stampOf = (g) => crypto.createHash('sha1').update(JSON.stringify(piecesOf(g))).digest('hex');
const isReady = (n, g) => { const f = path.join(samplesDir(n), g.name); return fs.existsSync(`${f}.mp3`) && fs.existsSync(`${f}.sha`) && fs.readFileSync(`${f}.sha`, 'utf8') === stampOf(g); };

/** 문제은행에 이미 산 음원이 있으면 g.url 에 넣는다. 그런 것은 새로 만들지도, 다시 올리지도 않는다 */
async function markPaid(groups) {
  const have = await loadPaid(), blocks = new Map();
  for (const g of groups) {
    const cur = g.targets.map((t) => t.q.audioUrl).find(isPaid);
    if (cur) g.url = cur;
    else if (g.section === 'listening') g.url = have.listening(g.targets[0].q.scriptText);
    else { const k = `${g.targets[0].sec.sectionType}|${g.block}`; blocks.set(k, [...(blocks.get(k) || []), g]); }
  }
  for (const list of blocks.values()) { const urls = have.speaking(list.map((g) => g.turns[0][1])); if (urls) list.forEach((g, i) => { g.url = urls[i]; }); }
}

/** 음성 만들기. 목소리·대본이 그대로인 파일은 건너뛰므로 멈춰도 이어서 할 수 있다 */
async function generate(n, groups) {
  const dir = samplesDir(n), tmp = path.join(dir, '_parts');
  fs.mkdirSync(tmp, { recursive: true });
  const todo = groups.filter((g) => !g.url && !isReady(n, g));
  const failed = [];
  let next = 0;
  await Promise.all(Array.from({ length: 5 }, async () => {
    while (next < todo.length) {
      const g = todo[next++];
      try {
        const pieces = piecesOf(g), files = [];
        for (let i = 0; i < pieces.length; i++) {
          const f = path.join(tmp, `${g.name}-${i}.mp3`);
          const buf = await synthRetry(pieces[i].text, pieces[i].voice, pieces[i].opts);
          if (!buf.length) throw new Error('빈 음성');
          fs.writeFileSync(f, buf);
          files.push(f);
        }
        const out = path.join(dir, g.name);
        joinWithPauses(files, pieces.map((x) => x.gap), `${out}.mp3`);
        fs.writeFileSync(`${out}.sha`, stampOf(g));
        files.forEach((f) => fs.unlinkSync(f));
      } catch (e) { failed.push(g.name); console.log(`  실패 ${g.name}: ${e.message}`); }
    }
  }));
  console.log(`TPO ${n}: 음성 ${groups.length}개 (새로 만듦 ${todo.length - failed.length}, 실패 ${failed.length})`);
  return failed.length === 0;
}

/** 만든 음성을 음성 인식으로 대본과 비교. 이상한 것만 출력 */
async function check(n, groups) {
  const env = fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8');
  const dg = env.match(/^DEEPGRAM_API_KEY=(.*)$/m)[1].trim().replace(/^["']|["']$/g, '');
  const words = (t) => t.toLowerCase().replace(/[\u2018\u2019']/g, '').match(/[a-z]+/g) || [];
  const lcs = (x, y) => { let p = new Array(y.length + 1).fill(0); for (const w of x) { const c = [0]; y.forEach((v, j) => c.push(w === v ? p[j] + 1 : Math.max(p[j + 1], c[j]))); p = c; } return p[y.length]; };
  const q = [...groups]; const bad = [];
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (q.length) {
      const g = q.shift();
      const r = await fetch('https://api.deepgram.com/v1/listen?model=nova-3', { method: 'POST', headers: { Authorization: `Token ${dg}`, 'Content-Type': 'audio/mpeg' }, body: fs.readFileSync(path.join(samplesDir(n), `${g.name}.mp3`)) });
      if (!r.ok) { bad.push(`${g.name}: 인식 실패 ${r.status}`); continue; }
      const j = await r.json(); const alt = j.results.channels[0].alternatives[0];
      const want = words(g.turns.map((t) => t[1]).join(' ')), got = words(alt.transcript);
      const same = lcs(want, got) / want.length, ws = alt.words || [];
      let gap = 0; for (let k = 1; k < ws.length; k++) gap = Math.max(gap, ws[k].start - ws[k - 1].end);
      const rate = want.length / j.metadata.duration;
      if (same < 0.93 || got.length > want.length * 1.12 + 2 || gap > 2.2 || rate < 1.3 || rate > 4.5) bad.push(`${g.name}  일치 ${Math.round(same * 100)}%  단어 ${want.length}/${got.length}  최대쉼 ${gap.toFixed(1)}s  ${rate.toFixed(1)}단어/초  | ${want.length < 40 ? `${g.turns.map((t) => t[1]).join(' ')} → ${alt.transcript}` : ''}`);
    }
  }));
  console.log(`TPO ${n}: 확인 ${groups.length}개, 다시 볼 것 ${bad.length}개`);
  bad.sort().forEach((b) => console.log('  ' + b));
}

/** 좌우 반전 사진이 저장소에 없으면 만들어 올린다 */
async function ensureMirror(file) {
  if (!file.startsWith(MIRROR) || (await fetch(urlOf(file), { method: 'HEAD' })).ok) return;
  const src = file.slice(MIRROR.length), u = urlOf(src);
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'mirror-'));
  const inF = path.join(dir, src), outF = path.join(dir, file);
  fs.writeFileSync(inF, u.startsWith('http') ? Buffer.from(await (await fetch(u)).arrayBuffer()) : fs.readFileSync(path.join(ROOT, 'public', u)));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', inF, '-vf', 'hflip', '-q:v', '2', outF]);
  const r = await fetch(urlOf(file).replace('/object/public/', '/object/'), { method: 'POST', headers: { ...H, 'Content-Type': file.endsWith('.png') ? 'image/png' : 'image/jpeg', 'x-upsert': 'true', 'cache-control': '3600' }, body: fs.readFileSync(outF) });
  if (!r.ok) throw new Error(`사진 업로드 실패 ${file}: ${r.status} ${(await r.text()).slice(0, 200)}`);
}

async function pool(items, size, fn) { const q = [...items]; await Promise.all(Array.from({ length: size }, async () => { while (q.length) await fn(q.shift()); })); }

/** 백업 → 업로드 → 연결 교체 */
async function applyAll(n, tpo, planned) {
  const groups = planned.filter((g) => !g.url || !g.targets.some((t) => t.q.audioUrl === g.url)); // 이미 연결된 것은 건드리지 않음
  if (!groups.length) { console.log(`TPO ${n}: 바꿀 음원이 없음`); return; }
  const missing = groups.filter((g) => !g.url && !isReady(n, g));
  if (missing.length) throw new Error(`아직 만들지 않은 음성 ${missing.length}개 — 먼저 만들기`);
  const bdir = path.join(ROOT, 'backups', `tpo${n}-${new Date().toISOString().replace(/[:.]/g, '-')}`);
  fs.mkdirSync(path.join(bdir, 'audio'), { recursive: true });
  fs.writeFileSync(path.join(bdir, `tpo${n}.json`), JSON.stringify(tpo, null, 2));
  const olds = [...new Set(groups.flatMap((g) => g.targets.map((t) => t.q.audioUrl)).filter(Boolean))];
  await pool(olds, 6, async (u) => {
    const r = await fetch(u);
    if (!r.ok) throw new Error(`백업 실패 ${u}: ${r.status} — 중단 (아무것도 바뀌지 않음)`);
    fs.writeFileSync(path.join(bdir, 'audio', decodeURIComponent(u.split('/').pop())), Buffer.from(await r.arrayBuffer()));
  });
  for (const f of new Set(groups.filter((g) => g.newPhoto && !g.url).map((g) => g.photoFile))) await ensureMirror(f);
  const tag = Date.now().toString(36);
  const reused = new Set(groups.filter((g) => g.url));
  await pool(groups.filter((g) => !g.url), 5, async (g) => { g.url = await uploadMp3(path.join(samplesDir(n), `${g.name}.mp3`), `tts-${g.name}-${tag}.mp3`); });

  // 저장 직전에 다시 받아서, 그 사이 다른 곳에서 고친 내용을 덮어쓰지 않는다
  const fresh = await fetchTpo(n);
  const replaced = [];
  for (const g of groups) for (const t of g.targets) {
    const si = tpo.sections.indexOf(t.sec), q = fresh.sections[si]?.questions?.[t.idx];
    if (!q || q.id !== t.q.id || (q.audioUrl || '') !== (t.q.audioUrl || '') || (q.scriptText || '') !== (t.q.scriptText || '')) throw new Error(`${g.name}: 그 사이 문항이 바뀜 — 저장하지 않음`);
    const rec = { section: t.sec.sectionType, idx: t.idx + 1, old: q.audioUrl, new: g.url };
    if (q.audioUrl || g.section === 'speaking') q.audioUrl = g.url; // 리스닝은 원래 음원이 있던 문항만
    if (g.newPhoto && !reused.has(g)) { rec.oldImage = q.imageUrl; rec.newImage = g.photo; q.imageUrl = g.photo; if (q.introImageUrl) q.introImageUrl = g.photo; }
    replaced.push(rec);
  }
  fresh.updatedAt = new Date().toISOString();
  const r = await fetch(`${API}/tpo-tests`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify(fresh) });
  if (!r.ok) throw new Error(`TPO 저장 실패: ${r.status} ${(await r.text()).slice(0, 200)}`);
  fs.writeFileSync(path.join(bdir, 'replaced.json'), JSON.stringify(replaced, null, 2));
  console.log(`TPO ${n} 적용 완료 — 음원 ${groups.length}개, 사진 바꾼 문항 ${replaced.filter((x) => x.newImage).length}개. 백업 ${path.basename(bdir)}`);
}

async function main() {
  const [nArg, ...rest] = process.argv.slice(2);
  const n = Number(nArg);
  if (!n) { console.log('사용법: node scripts/tpo-to-tts.cjs <TPO번호> [--check | --apply] [--section listening|speaking] | --delete-old <replaced.json>'); return; }
  if (rest[0] === '--delete-old') return deleteOld(n, rest[1]);
  const only = rest.includes('--section') ? rest[rest.indexOf('--section') + 1] : '';
  const tpo = await fetchTpo(n);
  const { set, groups: all } = planTpo(n, tpo);
  const groups = all.filter((g) => (!only || g.section === only) && (!rest.includes('--missing') || !g.targets.some((t) => t.q.audioUrl)));
  if (!rest.includes('--new-voice')) {
    await markPaid(all);
    const reused = groups.filter((g) => g.url).length;
    if (reused) console.log(`TPO ${n}: 이미 산 음원 ${reused}개는 그대로 씀 (다시 결제하지 않음)`);
  }
  if (rest.includes('--check')) return check(n, groups.filter((g) => !g.url));
  if (rest.includes('--apply')) return applyAll(n, tpo, groups);
  console.log(`TPO ${n} 목소리: 안내 ${set.intro}, Repeat ${set.repeat}, Interview ${set.interview}`);
  if (!(await generate(n, groups))) process.exitCode = 1;
}

/** 교체된 옛 오디오 삭제 — 다른 TPO/Test 가 같은 파일을 쓰면 건너뜀 */
async function deleteOld(n, replacedJson) {
  const replaced = JSON.parse(fs.readFileSync(replacedJson, 'utf8'));
  const olds = [...new Set(replaced.map((x) => x.old).filter(Boolean))];
  const all = [];
  for (const ep of ['tpo-tests', 'test-tests', 'training-tests']) {
    const r = await fetch(`${API}/${ep}`, { headers: H });
    if (r.ok) all.push(JSON.stringify(await r.json()));
  }
  const blob = all.join('\n');
  const paths = [];
  for (const u of olds) {
    if (isPaid(u) || blob.includes(u)) { console.log(`  건너뜀 (아직 사용 중): ${u}`); continue; }
    paths.push(decodeURIComponent(u.split(`/public/${BUCKET}/`)[1]));
  }
  if (!paths.length) { console.log('삭제할 파일 없음'); return; }
  const r = await fetch(`${STORAGE}/object/${BUCKET}`, {
    method: 'DELETE', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: paths }),
  });
  const body = await r.text();
  let deleted = [];
  try { deleted = JSON.parse(body); } catch { /* ignore */ }
  console.log(`삭제 요청 ${paths.length}개 → HTTP ${r.status}, 실제 삭제 ${Array.isArray(deleted) ? deleted.length : 0}개`);
  if (!Array.isArray(deleted) || deleted.length < paths.length) console.log('⚠️ 권한(RLS) 때문에 일부/전부 삭제되지 않았을 수 있음:', body.slice(0, 300));
}

module.exports = { SPEAKER_VOICE, RESPONSE_VOICE, REPEAT_VOICE, API, H, ROOT, styleFor, parseTurns, splitSentences, joinWithPauses, uploadMp3 };
if (require.main === module) main().catch((e) => { console.error('❌', e.message); process.exit(1); });
