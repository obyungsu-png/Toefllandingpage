#!/usr/bin/env node
/**
 * 대본 여러 개를 한꺼번에 TTS mp3 로 (음원이 없는 문항 채우기용).
 *
 *   node scripts/tts-batch.cjs jobs.json outDir
 *
 * jobs.json: [{ "name": "파일이름", "type": "Listening Campus Conversation", "script": "Man: …" , "voice"?: "F3" }]
 * - 화자 라벨 · 말투는 tpo-to-tts.cjs 와 같은 규칙
 * - 문제은행에 이미 산 음원이 있으면 새로 만들지 않고 받아 온다 (무료)
 * - 이미 있는 mp3 는 건너뜀 → 중간에 멈춰도 다시 실행하면 이어서 진행
 */
const fs = require('fs');
const path = require('path');
const { synth } = require('./volc-tts.cjs');
const { SPEAKER_VOICE, styleFor, parseTurns, splitSentences, joinWithPauses } = require('./tpo-to-tts.cjs');

const { loadPaid } = require('./paid-audio.cjs');

const [jobsFile, outDir] = process.argv.slice(2);
if (!outDir) { console.log('사용법: node scripts/tts-batch.cjs jobs.json outDir'); process.exit(1); }
const jobs = JSON.parse(fs.readFileSync(jobsFile, 'utf8'));
const partDir = path.join(outDir, '_parts');
fs.mkdirSync(partDir, { recursive: true });

let have, reused = 0;
async function make(job) {
  const out = path.join(outDir, `${job.name}.mp3`);
  if (fs.existsSync(out)) return 'skip';
  const url = have.listening(job.script);
  if (url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`이미 산 음원을 받지 못함 (${r.status}). 다시 실행하세요`);
    fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()));
    reused++;
    return 'reused';
  }
  const st = styleFor(job.type);
  const turns = parseTurns(job.script, job.voice || SPEAKER_VOICE.narrator);
  const pieces = [];
  turns.forEach(([voice, text]) => {
    const narr = voice === SPEAKER_VOICE.narrator && turns.length > 1;
    const sents = splitSentences(text);
    sents.forEach((t, k) => pieces.push({ t, voice, opts: narr ? {} : { speechRate: st.speechRate, context: st.context }, gap: k < sents.length - 1 ? st.sentGap : narr ? 0.8 : st.turnGap }));
  });
  const files = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    const f = path.join(partDir, `${job.name}-${i}.mp3`);
    for (let k = 0; ; k++) {
      try { const b = await synth(p.t, p.voice, p.opts); if (!b.length) throw new Error('빈 음성'); fs.writeFileSync(f, b); break; }
      catch (e) { if (k === 3) throw e; await new Promise((r) => setTimeout(r, 1500 * (k + 1))); }
    }
    files.push(f);
  }
  joinWithPauses(files, pieces.map((p) => p.gap), `${out}.tmp.mp3`);
  fs.renameSync(`${out}.tmp.mp3`, out);
  files.forEach((f) => fs.unlinkSync(f));
  return 'ok';
}

(async () => {
  have = await loadPaid(); // 못 읽으면 여기서 멈춘다 (모르고 다시 결제하지 않게)
  let next = 0, done = 0;
  const failed = [];
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      try { await make(job); } catch (e) { failed.push(job.name); console.log(`실패 ${job.name}: ${e.message}`); }
      if (++done % 20 === 0) console.log(`${done}/${jobs.length}`);
    }
  }));
  if (reused) console.log(`이미 산 음원을 쓴 것 ${reused}개 (다시 결제하지 않음)`);
  console.log(`끝 — ${jobs.length - failed.length}개 완료, 실패 ${failed.length}개 ${failed.join(' ')}`);
})();
