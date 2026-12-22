#!/usr/bin/env node
/**
 * TPO 리스닝/스피킹 음성을 화산엔진 TTS 로 교체.
 *
 *   node scripts/tpo-to-tts.cjs 27            # 생성만 (로컬 미리듣기: tts_samples/tpo27/)
 *   node scripts/tpo-to-tts.cjs 27 --apply    # 업로드 + TPO 데이터의 audioUrl 교체 (백업 후)
 *   … --section listening                     # 한 섹션만 (listening | speaking)
 *   node scripts/tpo-to-tts.cjs 27 --delete-old <backup.json>   # 교체 후 옛 오디오 파일 삭제
 *
 * - 스크립트의 "Narrator:/Man:/Woman:/Lecturer:/Professor:/Announcer:" 라벨로 화자 구분
 * - 사진 속 인물의 성별·얼굴에 맞는 음색 사용 (listening-casting.cjs), 모르는 사진이면 기본 음색
 * - 같은 스크립트를 공유하는 문항은 한 번만 생성, 원래 audioUrl 이 있던 문항만 교체
 * - 안내 / Listen and Repeat / Interview 는 세트마다 목소리 하나씩, 세트가 바뀌면 다른 목소리 (voicesForSet)
 * - Take an Interview 중 영상 질문은 건드리지 않음
 * - 백업: backups/tpo<N>-<시각>/ (원본 JSON + 원본 오디오 파일)
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { synth, ROLES } = require('./volc-tts.cjs');
const { castFor, fileOf, voicesForSet, PHOTO_FIXES } = require('./listening-casting.cjs');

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

const LABEL_ROLE = { narrator: 'narrator', man: 'man', m: 'man', woman: 'woman', w: 'woman', lecturer: 'solo', professor: 'solo', announcer: 'solo', speaker: 'solo' };

/** 스크립트 → [[voice, text], …] (같은 화자 연속 줄은 합침). cast = 사진에 맞춘 음색 {solo} | {man, woman} */
function parseTurns(script, defaultVoice, cast = null) {
  const turns = [];
  let voice = defaultVoice;
  for (const raw of script.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^\[?([A-Za-z][A-Za-z ]{0,20})(?:\]:?|:)\s*(.*)$/); // "Man: …", "[M] …"
    let text = line;
    if (m && SPEAKER_VOICE[m[1].trim().toLowerCase()]) {
      const label = m[1].trim().toLowerCase();
      voice = (cast && cast[LABEL_ROLE[label]]) || SPEAKER_VOICE[label];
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

/** 대화 사진 교체: 먼저 말하는 사람이 왼쪽에 있도록 (PHOTO_FIXES) */
async function applyPhotoFixes(n, tpo, outDir, upload) {
  const L = (tpo.sections || []).find((s) => /listening/i.test(s.sectionType || ''));
  for (const fix of PHOTO_FIXES[n] || []) {
    for (const at of fix.at) {
      const q = L.questions[at - 1];
      let url = fix.url;
      if (fix.mirrorOf) {
        const name = `tts-mirror-${fix.mirrorOf}`;
        if (fileOf(q.imageUrl) === name) continue; // 이미 반전본
        if (fileOf(q.imageUrl) !== fix.mirrorOf) throw new Error(`${at}번 사진이 예상과 다름: ${q.imageUrl}`);
        url = q.imageUrl.replace(fix.mirrorOf, name);
        if (upload && at === fix.at[0]) {
          const src = path.join(outDir, fix.mirrorOf), out = path.join(outDir, name);
          fs.writeFileSync(src, Buffer.from(await (await fetch(q.imageUrl)).arrayBuffer()));
          execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', 'hflip', '-q:v', '2', out]);
          const r = await fetch(url.replace('/object/public/', '/object/'), { method: 'POST', headers: { ...H, 'Content-Type': 'image/jpeg', 'x-upsert': 'true', 'cache-control': '3600' }, body: fs.readFileSync(out) });
          if (!r.ok) throw new Error(`사진 업로드 실패: ${r.status} ${(await r.text()).slice(0, 200)}`);
        }
      }
      q.imageUrl = url;
      if (q.introImageUrl) q.introImageUrl = url;
    }
  }
}

async function main() {
  const [nArg, ...rest] = process.argv.slice(2);
  const n = Number(nArg);
  if (!n) { console.log('사용법: node scripts/tpo-to-tts.cjs <TPO번호> [--apply] | --delete-old <backup.json>'); return; }
  if (rest[0] === '--delete-old') return deleteOld(n, rest[1]);
  const apply = rest.includes('--apply');

  const only = rest.includes('--section') ? rest[rest.indexOf('--section') + 1] : '';

  const tpo = await fetchTpo(n);
  const original = JSON.stringify(tpo, null, 2); // 백업용 (사진 교체 전)
  const outDir = path.join(ROOT, 'tts_samples', `tpo${n}`);
  const tmpDir = path.join(outDir, '_parts');
  fs.mkdirSync(tmpDir, { recursive: true });
  await applyPhotoFixes(n, tpo, outDir, apply);

  const repeatQ = (tpo.sections || []).filter((s) => /speaking/i.test(s.sectionType || '')).flatMap((s) => s.questions || []).find((q) => /repeat/i.test(q.questionType || ''));
  const setVoice = voicesForSet(n, repeatQ?.context || '');
  console.log(`이 세트 목소리: 안내 ${setVoice.intro}, Listen and Repeat ${setVoice.repeat}, Interview ${setVoice.interview}`);

  // 스크립트 그룹 만들기
  const groups = new Map(); // script → { turns, targets: [{sec, idx}], file }
  for (const sec of tpo.sections || []) {
    const st = (sec.sectionType || '').toLowerCase();
    if (st !== 'listening' && st !== 'speaking') continue;
    if (only && st !== only) continue;
    (sec.questions || []).forEach((q, idx) => {
      const type = q.questionType || '';
      if (/interview/i.test(type) && q.videoUrl) return;   // 영상 질문 제외
      const script = (q.scriptText || '').trim();
      if (!script || !q.audioUrl) return;                   // 원래 오디오가 있던 문항만 교체
      const photo = q.introImageUrl || q.imageUrl;
      const cast = st === 'listening' ? castFor(photo, setVoice.intro) : null;
      if (st === 'listening' && photo && !cast) console.log(`  ⚠️ ${idx + 1}번: 배정표에 없는 사진 ${fileOf(photo)} — 기본 음색 사용`);
      if (cast && cast.left) {
        const first = (script.match(/^\[?(man|woman|m|w)(?:\]|:)/im) || [])[1];
        if (first && LABEL_ROLE[first.toLowerCase()] !== cast.left) console.log(`  ⚠️ ${idx + 1}번: 먼저 말하는 사람(${first})이 사진 왼쪽에 없음`);
      }
      const def = st === 'speaking' ? (/interview/i.test(type) ? setVoice.interview : setVoice.repeat) : (/listen and response/i.test(type) ? ((cast && cast.solo) || RESPONSE_VOICE) : setVoice.intro);
      if (!groups.has(script)) groups.set(script, { turns: parseTurns(script, def, { ...cast, narrator: setVoice.intro }), targets: [], type: `${sec.sectionType} ${type}` });
      groups.get(script).targets.push({ sec, idx, q });
    });
  }

  console.log(`TPO ${n}: 생성할 음성 ${groups.size}개 (교체 문항 ${[...groups.values()].reduce((a, g) => a + g.targets.length, 0)}개)`);
  let i = 0;
  for (const [script, g] of groups) {
    i++;
    // 섹션 내 위치(1부터) 기준 — questionNumber 는 모듈마다 겹칠 수 있어 파일명 충돌
    const base = `tpo${n}-${(g.type.split(' ')[0] || 'x').toLowerCase()}-${String(g.targets[0].idx + 1).padStart(2, '0')}`;
    // 화자 턴 → 문장 조각 (조각 사이 0.3초, 화자 바뀔 때 0.5초, 내레이터 뒤 0.8초)
    // --reuse: 미리듣기로 이미 확인한 파일을 그대로 업로드 (다시 합성하지 않음)
    const ready = path.join(outDir, `${base}.mp3`);
    if (rest.includes('--reuse') && fs.existsSync(ready)) {
      g.file = ready;
      g.name = `tts-${base}-${Date.now().toString(36)}.mp3`;
      console.log(`  [${i}/${groups.size}] ${path.basename(ready)} (기존 파일 사용)`);
      continue;
    }
    const st = styleFor(g.type);
    const jobs = [];
    g.turns.forEach(([voice, text]) => {
      const isNarr = voice === setVoice.intro && g.turns.length > 1;
      const opts = isNarr ? {} : { speechRate: st.speechRate, context: st.context };
      const sents = splitSentences(text);
      sents.forEach((sent, k) => jobs.push({ voice, text: sent, opts, gap: k < sents.length - 1 ? st.sentGap : (isNarr ? 0.8 : st.turnGap) }));
    });
    const parts = jobs.map((_, k) => path.join(tmpDir, `${base}-${k}.mp3`));
    for (let k = 0; k < jobs.length; k += 3) {
      await Promise.all(jobs.slice(k, k + 3).map(async (j, m) => fs.writeFileSync(parts[k + m], await synthRetry(j.text, j.voice, j.opts))));
    }
    const out = path.join(outDir, `${base}.mp3`);
    joinWithPauses(parts, jobs.map((j) => j.gap), out);
    g.file = out;
    g.name = `tts-${base}-${Date.now().toString(36)}.mp3`;
    const voices = [...new Set(g.turns.map((x) => x[0]))].join('/');
    console.log(`  [${i}/${groups.size}] ${path.basename(out)}  ${(fs.statSync(out).size / 1024).toFixed(0)}KB  ${g.type}  voices=${voices}`);
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });

  if (!apply) { console.log(`\n미리듣기: ${outDir}\n적용하려면 --apply`); return; }

  // ── 백업 (원본 JSON + 원본 오디오) ──
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const bdir = path.join(ROOT, 'backups', `tpo${n}-${stamp}`);
  fs.mkdirSync(path.join(bdir, 'audio'), { recursive: true });
  fs.writeFileSync(path.join(bdir, `tpo${n}.json`), original);
  const oldUrls = [];
  for (const g of groups.values()) for (const t of g.targets) oldUrls.push(t.q.audioUrl);
  for (const u of [...new Set(oldUrls)]) {
    const r = await fetch(u);
    if (!r.ok) throw new Error(`백업 실패 ${u}: ${r.status} — 중단 (아무것도 바뀌지 않음)`);
    fs.writeFileSync(path.join(bdir, 'audio', decodeURIComponent(u.split('/').pop())), Buffer.from(await r.arrayBuffer()));
  }
  console.log(`\n백업 완료: ${bdir} (오디오 ${new Set(oldUrls).size}개)`);

  // ── 업로드 + audioUrl 교체 ──
  const replaced = [];
  for (const g of groups.values()) {
    const url = await uploadMp3(g.file, g.name);
    for (const t of g.targets) {
      replaced.push({ section: t.sec.sectionType, idx: t.idx + 1, old: t.q.audioUrl, new: url });
      t.sec.questions[t.idx].audioUrl = url;
    }
  }
  tpo.updatedAt = new Date().toISOString();
  const r = await fetch(`${API}/tpo-tests`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify(tpo) });
  if (!r.ok) throw new Error(`TPO 저장 실패: ${r.status} ${(await r.text()).slice(0, 200)} — 업로드된 새 파일만 남고 데이터는 그대로`);
  fs.writeFileSync(path.join(bdir, 'replaced.json'), JSON.stringify(replaced, null, 2));
  console.log(`TPO ${n} 저장 완료 — ${replaced.length}개 문항 audioUrl 교체. 기록: ${path.join(bdir, 'replaced.json')}`);
}

/** 교체된 옛 오디오 삭제 — 다른 TPO/Test 가 같은 파일을 쓰면 건너뜀 */
async function deleteOld(n, replacedJson) {
  const replaced = JSON.parse(fs.readFileSync(replacedJson, 'utf8'));
  const olds = [...new Set(replaced.map((x) => x.old))];
  const all = [];
  for (const ep of ['tpo-tests', 'test-tests', 'training-tests']) {
    const r = await fetch(`${API}/${ep}`, { headers: H });
    if (r.ok) all.push(JSON.stringify(await r.json()));
  }
  const blob = all.join('\n');
  const paths = [];
  for (const u of olds) {
    if (blob.includes(u)) { console.log(`  건너뜀 (아직 사용 중): ${u}`); continue; }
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
