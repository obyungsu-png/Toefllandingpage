#!/usr/bin/env node
/**
 * 토플 리스닝 기출 PDF(pdftotext 로 뽑은 글) → 문제은행 CSV.
 *
 *   pdftotext -enc UTF-8 "托福听力-题型3-校园通知.pdf" t3.txt
 *   node scripts/listening-pdf-to-csv.cjs t3.txt "Announcements" out.csv
 *
 * PDF 구조
 *   (문제 부분) "2026-12-09（6 套） 2026-12-09 제목" 날짜 묶음 머리줄 / 제목 줄 / "来源：TPO" / "听力原文（Transcript） …" 또는 "音频文本（Audio） …"
 *   (답 부분)   "参考答案（Correct Answers）" 뒤에 같은 순서로 제목 / "Q1. 正确答案：C" / "Q1. 解析：…"
 */
const fs = require('fs');

const [, , inFile, type, outFile] = process.argv;
if (!inFile || !type || !outFile) { console.log('사용법: node scripts/listening-pdf-to-csv.cjs <text> <questionType> <out.csv>'); process.exit(1); }

const JUNK = /^(闲鱼[:：].*|\d{1,4}|托福.*真题.*|.*共\s*\d+\s*套.*题.*)$/;
const raw = fs.readFileSync(inFile, 'utf8').replace(/\f/g, '\n').split(/\r?\n/).map(l => l.trim());
// 답 부분 머리글이 앞 줄 끝에 붙어 있을 수 있다
const lines = raw.flatMap(l => l.includes('参考答案（Correct Answers）') && !/^参考答案/.test(l) ? l.split(/(参考答案（Correct Answers）)/).map(x => x.trim()) : [l]).filter(l => l && !JUNK.test(l));
const split = lines.findIndex(l => /^参考答案/.test(l));
if (split < 0) throw new Error('답 부분(参考答案)을 찾지 못함');
const qPart = lines.slice(0, split), aPart = lines.slice(split + 1);

const GROUP = /^(20\d{2}-\d{2}-\d{2}|未标注日期（Undated）)（\s*\d+\s*套）\s*(.*)$/;
const BODY = /^(听力原文|音频文本)/;
const SRC = /^来源[:：]/;
const isStart = (i) => { const n = qPart[i + 1] || ''; return SRC.test(n) || BODY.test(n); };
const cleanTitle = (t) => t.replace(/^20\d{2}-\d{2}-\d{2}\s+/, '').trim();

// ── 문제 부분 → 묶음 ──
const sets = [];
let date = '', cur = null;
for (let i = 0; i < qPart.length; i++) {
  const l = qPart[i];
  const g = GROUP.exec(l);
  if (g) { date = /^20/.test(g[1]) ? g[1] : ''; /* 날짜 없는 묶음 */ cur = { date, title: cleanTitle(g[2]), source: '', parts: [] }; sets.push(cur); continue; }
  if (SRC.test(l)) { if (cur) cur.source = l.replace(SRC, '').trim(); continue; }
  if (BODY.test(l)) { if (cur) cur.parts.push(l.replace(/^(听力原文|音频文本)（[^）]*）\s*/, '')); continue; }
  if (isStart(i) && !/^(Q\d+\.|[A-E]\.)\s/.test(l) && !/\bQ\d+\.\s|\s[A-D]\.\s/.test(l)) { cur = { date, title: cleanTitle(l), source: '', parts: [] }; sets.push(cur); continue; }
  if (cur && cur.parts.length) cur.parts[cur.parts.length - 1] += ' ' + l; // 쪽이 바뀌며 끊긴 줄
}

/** "… Q1. 질문 A. … B. … C. … D. …" → 문항들 */
function parseQuestions(text) {
  const out = [];
  const chunks = text.split(/\s(?=Q\d+\.\s)/);
  const script = /^Q\d+\.\s/.test(chunks[0]) ? '' : chunks.shift().trim();
  for (const c of chunks) {
    const m = /^Q(\d+)\.\s([\s\S]*)$/.exec(c.trim());
    if (!m) continue;
    const parts = m[2].split(/\s(?=[A-E]\.\s)/);
    const stem = parts.shift().trim();
    const opts = parts.map(p => p.replace(/^[A-E]\.\s/, '').trim());
    out.push({ n: Number(m[1]), text: stem, options: opts });
  }
  return { script, questions: out };
}

for (const s of sets) {
  s.questions = [];
  if (s.parts.length > 1 || /response/i.test(type)) {
    // 듣고 응답하기: 음성 한 줄 = 문항 하나
    for (const p of s.parts) {
      const { script, questions } = parseQuestions(p);
      for (const q of questions) s.questions.push({ ...q, script });
    }
  } else {
    const { script, questions } = parseQuestions(s.parts.join(' '));
    for (const q of questions) s.questions.push({ ...q, script });
  }
}

// ── 답 부분 → 같은 순서의 묶음에 붙이기 ──
const answers = [];
let a = null;
for (let j = 0; j < aPart.length; j++) {
  const l = aPart[j];
  // 제목 줄 = 바로 다음 줄이 Q1. 로 시작
  if (/^Q1\.\s/.test(aPart[j + 1] || '') && !/^Q\d+\./.test(l)) { a = { title: cleanTitle(l), text: '', map: {} }; answers.push(a); continue; }
  if (a) a.text += ' ' + l;
}
// 묶음 글 전체에서 "Qn. 正确答案：X" 와 "Qn. 解析：…" 를 모두 찾는다 (한 줄에 여러 개 붙어 있어도)
for (const b of answers) {
  for (const m of b.text.matchAll(/Q(\d+)\.\s*正确答案[:：]\s*([A-E])/g)) (b.map[m[1]] ??= {}).answer = m[2];
  for (const m of b.text.matchAll(/Q(\d+)\.\s*解析[:：]\s*([\s\S]*?)(?=\s*Q\d+\.\s*(?:正确答案|解析)|$)/g)) (b.map[m[1]] ??= {}).explanation = m[2].replace(/\s+/g, ' ').replace(/(?<=[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef‘’“”])\s+(?=[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef‘’“”])/g, '').trim(); // 중국어 줄바꿈 자리 빈칸 제거
}

/** 정답 줄이 없으면 해설에서 찾는다: "choice A", "(B)", 또는 해설이 인용한 보기 문장 */
function answerFromExplanation(exp, options) {
  const m = /\b(?:choice|option|answer)\s*\(?([A-D])\)?\b/i.exec(exp) || /(?:^|\s)\(([A-D])\)(?=\s|[,.])/.exec(exp) || /选\s*([A-D])|([A-D])\s*(?:项|选项)/.exec(exp);
  if (m) return (m[1] || m[2]).toUpperCase();
  const norm = (t) => t.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
  const quotes = [...exp.matchAll(/["“'‘]([^"”’]{6,})["”'’]/g)].map(x => norm(x[1]));
  const hits = options.map((o, i) => [i, norm(o)]).filter(([, o]) => o && quotes.some(q => q.includes(o) || (o.includes(q) && q.length > 10)));
  return hits.length === 1 ? 'ABCD'[hits[0][0]] : '';
}

const warn = [];
let ai = 0;
for (const s of sets) {
  // 제목이 같은 다음 답 묶음을 찾는다 (몇 개 건너뛴 경우 대비 3개까지)
  let k = ai;
  while (k < answers.length && k < ai + 4 && answers[k].title.toLowerCase() !== s.title.toLowerCase()) k++;
  const hit = k < answers.length && answers[k].title.toLowerCase() === s.title.toLowerCase() ? answers[k] : null;
  if (hit) ai = k + 1; else warn.push(`답 없음: ${s.date} ${s.title}`);
  for (const q of s.questions) {
    Object.assign(q, (hit && hit.map[q.n]) || {});
    if (!q.answer && q.explanation) q.answer = answerFromExplanation(q.explanation, q.options);
  }
}

// ── CSV ──
const COLS = ['title', 'date', 'questionNumber', 'questionType', 'scriptText', 'questionText', 'optionA', 'optionB', 'optionC', 'optionD', 'correctAnswer', 'explanation'];
const cell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const rows = [COLS];
let qCount = 0, noAns = 0, badOpt = 0;
for (const s of sets) {
  for (const q of s.questions) {
    qCount++;
    if (!q.answer) noAns++;
    if (q.options.length !== 4) badOpt++;
    rows.push([s.title, s.date, q.n, type, q.script, q.text, q.options[0], q.options[1], q.options[2], q.options[3], q.answer || '', q.explanation || ''].map(cell));
  }
}
fs.writeFileSync(outFile, '\uFEFF' + rows.map(r => r.join(',')).join('\r\n'));
const empty = sets.filter(s => !s.questions.length);
console.log(`${type}: 묶음 ${sets.length}, 문항 ${qCount}, 정답 없음 ${noAns}, 보기 4개 아님 ${badOpt}, 문항 없는 묶음 ${empty.length}`);
if (empty.length) console.log('  문항 없음:', empty.slice(0, 5).map(s => `${s.date} ${s.title}`).join(' | '));
if (warn.length) console.log(`  ${warn.length}건:`, warn.slice(0, 5).join(' | '));
