/**
 * 한 TPO 의 모든 음원에 대해 "누가(음색) · 어떤 사진으로 · 무엇을" 읽을지 정한다. (tpo-to-tts.cjs 가 사용)
 *
 * - 안내 / Repeat / Interview: 세트마다 목소리 하나씩 (한 TPO 에 스피킹 세트가 여러 개면 세트별로 따로)
 * - 리스닝: 사진 속 인물의 음색. 사진이 없으면 기본 사진을 골라 넣는다 (바로 앞 문항과 목소리가 겹치지 않게)
 * - 대화: 먼저 말하는 사람이 사진 왼쪽에 오도록 (아니면 좌우 반전본)
 * - 대본에 안내 줄이 없으면 음원에만 "Listen to a conversation." 등을 붙인다 (대본 데이터는 그대로)
 */
const { PEOPLE, PAIRS, MIRROR, INTERVIEWER, castFor, fileOf, voicesForSet } = require('./listening-casting.cjs');
const SPEAKERS = require('./conversation-speakers.json');

const STORE = 'https://rpxmiyieukfuyhldqdto.supabase.co/storage/v1/object/public/listening-images/';
const urlOf = (f) => (f.startsWith(MIRROR) || /^\d/.test(f) ? STORE + f : `/listening-images/${f}`);
const POOL = {
  woman: ['woman-navy-cardigan-2.png', '1785799045483-2hye3ahh0i3.jpg', '1785661823247-nep33geiyb7.jpg', 'woman-green-polo.png', '1785799673530-ngxvf0q0ajj.jpg', 'woman-purple-scarf.png', '1785799062825-zr74s16z3gb.jpg', '1785661807833-fwiwlfl2dd.jpg'],
  man: ['man-pink-shirt.png', '1785799181291-ggo3gvrzu0a.jpg', 'man-burgundy-turtleneck.png', '1785799032346-3vfwztwbdmh.jpg', 'man-green-polo.png', '1785799077705-x1ks8u6dq2.jpg'],
  pair: ['two-people-conversation-1.png', 'two-people-conversation-2.png', '1785799133944-v127liflac.jpg', '1785799114052-0ew3ggotoolv.jpg', '1785799101536-na7xju6tadn.jpg'],
};
const ROLE = { man: 'man', m: 'man', woman: 'woman', w: 'woman', lecturer: 'solo', professor: 'solo', announcer: 'solo', speaker: 'solo', host: 'solo', narrator: 'narrator' };
const LINE = /^\[?([A-Za-z]+)(?:\]:?|:)\s*(.*)$/;
const squash = (s) => s.replace(/\s+/g, ' ').trim();

/** 대본 → [[role, text], …] */
function rolesOf(script, key) {
  const o = SPEAKERS[key];
  if (o) {
    const parts = o[1].split('|').map(squash);
    if (squash(parts.join(' ')) !== squash(script)) throw new Error(`${key}: conversation-speakers.json 이 대본과 다름`);
    const other = o[0] === 'man' ? 'woman' : 'man';
    return parts.map((t, i) => [i % 2 ? other : o[0], t]);
  }
  const out = [];
  let role = 'solo';
  for (const raw of script.split('\n')) {
    let text = raw.trim();
    if (!text) continue;
    const m = text.match(LINE);
    if (m && ROLE[m[1].toLowerCase()]) { role = ROLE[m[1].toLowerCase()]; text = m[2].trim(); }
    // "Host: Listen to a talk on a podcast." 처럼 라벨이 달라도 첫 안내 줄은 내레이터
    const r = !out.length && /^listen to (an?|part of)\b[^.]*\.$/i.test(text) ? 'narrator' : role;
    if (!text) continue;
    const last = out[out.length - 1];
    if (last && last[0] === r) last[1] += ' ' + text; else out.push([r, text]);
  }
  return out;
}
const kindOf = (type) => (/conversation/i.test(type) ? 'conversation' : /announcement/i.test(type) ? 'announcement' : /talk|lecture/i.test(type) ? 'talk' : 'response');

function planTpo(n, tpo) {
  const speaking = (tpo.sections || []).filter((s) => /^speaking$/i.test(s.sectionType || '') && (s.questions || []).some((q) => q.audioUrl || q.videoUrl || (s.sectionType === 'Speaking' && q.scriptText))); // 앱은 'Speaking' 섹션만 씀 (소문자는 옛 자료)
  const ctx = speaking.flatMap((s) => s.questions).find((q) => /repeat/i.test(q.questionType || ''))?.context || '';
  const set = voicesForSet(n, ctx, INTERVIEWER[n]);
  const groups = [];

  for (const sec of tpo.sections || []) {
    if (!/^listening$/i.test(sec.sectionType || '')) continue;
    const byScript = new Map();
    (sec.questions || []).forEach((q, idx) => {
      const s = (q.scriptText || '').trim();
      if (!s) return;
      if (!byScript.has(s)) byScript.set(s, []);
      byScript.get(s).push({ sec, idx, q });
    });
    const list = [...byScript].filter(([, ms]) => ms.some((m) => m.q.audioUrl)).sort((a, b) => {
      const mod = (x) => (/module 2/i.test(x[1][0].q.questionType) ? 1 : 0);
      return mod(a) - mod(b) || a[1][0].idx - b[1][0].idx;
    });
    const next = { woman: n, man: n, pair: n };
    let prev = [], lastGender = n % 2 ? 'man' : 'woman';
    for (const [script, members] of list) {
      const first = members[0], type = first.q.questionType || '', kind = kindOf(type);
      const roles = rolesOf(script, `${n}:${first.idx + 1}`);
      const used = [...new Set(roles.map((r) => r[0]).filter((r) => r !== 'narrator'))];
      if (kind === 'conversation' && !(used.length === 2 && used.includes('man') && used.includes('woman'))) throw new Error(`TPO ${n} ${first.idx + 1}번 대화: 화자 구분 필요 (${used})`);
      const stored = members.map((m) => m.q.introImageUrl || m.q.imageUrl).find(Boolean);
      let file = stored && fileOf(stored), newPhoto = false;
      if (file && !castFor(file)) throw new Error(`TPO ${n} ${first.idx + 1}번: 배정표에 없는 사진 ${file}`);
      // 대화에 1인 사진, 방송·강의에 2인 사진이면 맞는 사진으로 바꿈
      if (file && (kind === 'conversation') !== !!PAIRS[file]) file = null;
      if (!file) {
        newPhoto = true;
        const want = kind === 'conversation' ? 'pair' : used[0] === 'man' || used[0] === 'woman' ? used[0] : (lastGender === 'man' ? 'woman' : 'man');
        const pool = POOL[want];
        for (let t = 0; t < pool.length; t++) {
          file = pool[(next[want] + t) % pool.length];
          const c = want === 'pair' ? PAIRS[file] : { solo: PEOPLE[file] };
          const vs = [c.solo, c.man, c.woman].filter(Boolean);
          if (!vs.includes(set.intro) && !vs.some((v) => prev.includes(v))) { next[want] += t; break; }
        }
        next[want]++;
      }
      let cast = castFor(file, set.intro);
      if (kind === 'conversation' && cast.left !== used[0]) {
        file = file.startsWith(MIRROR) ? file.slice(MIRROR.length) : MIRROR + file;
        newPhoto = true;
        cast = castFor(file, set.intro);
      }
      const voiceOf = (r) => (r === 'narrator' ? set.intro : cast.solo || cast[r]);
      if (kind !== 'response' && roles[0][0] !== 'narrator') roles.unshift(['narrator', { conversation: 'Listen to a conversation.', announcement: 'Listen to an announcement.', talk: 'Listen to a talk.' }[kind]]);
      const turns = roles.map(([r, t]) => [voiceOf(r), t]);
      if (turns.some(([v]) => !v)) throw new Error(`TPO ${n} ${first.idx + 1}번: 목소리를 정하지 못함`);
      const gender = cast.solo ? (cast.solo[0] === 'M' ? 'man' : 'woman') : null;
      if (gender && (used[0] === 'man' || used[0] === 'woman') && gender !== used[0]) throw new Error(`TPO ${n} ${first.idx + 1}번: 대본 성별(${used[0]})과 사진이 다름`);
      if (gender) lastGender = gender;
      prev = [...new Set(turns.map((t) => t[0]))].filter((v) => v !== set.intro);
      groups.push({ section: 'listening', type: `${sec.sectionType} ${type}`, turns, intro: set.intro, photo: urlOf(file), photoFile: file, newPhoto, targets: members, name: `tpo${n}-listening-${String(first.idx + 1).padStart(2, '0')}` });
    }
  }

  // 스피킹: Repeat 7문항 / Interview 4문항이 한 세트
  for (const sec of speaking) {
    const count = { repeat: 0, interview: 0 };
    (sec.questions || []).forEach((q, idx) => {
      const part = /interview/i.test(q.questionType || '') ? 'interview' : 'repeat';
      const block = Math.floor(count[part]++ / (part === 'repeat' ? 7 : 4));
      const text = squash(q.scriptText || (part === 'repeat' && q.correctAnswer) || '');
      if ((!q.audioUrl && sec.sectionType !== 'Speaking') || q.videoUrl || !text) return;
      const v = block === 0 ? set : voicesForSet(n + block, q.context || '');
      groups.push({ section: 'speaking', type: `${sec.sectionType} ${q.questionType}`, turns: [[v[part], text]], intro: null, block: `${part}-${block}`, targets: [{ sec, idx, q }], name: `tpo${n}-speaking-${String(idx + 1).padStart(2, '0')}` });
    });
  }
  return { set, groups };
}
module.exports = { planTpo, urlOf, STORE };
