/**
 * 리스닝 사진 속 인물 → 화산 음색 배정표 (tpo-to-tts.cjs 가 사용)
 *
 * - 같은 인물은 파일이 달라도 항상 같은 목소리, 성별은 사진과 일치
 * - F1 은 아래 표에서 쓰지 않는다 (안내용). 안내 음색이 다른 세트에서는 겹치는 인물이 F1 등으로 바뀐다
 * - 두 사람 사진: man/woman 음색 + left(왼쪽에 서 있는 사람). 먼저 말하는 사람이 왼쪽이어야 함
 * - 키 = 사진 URL 의 파일 이름. 새 사진은 직접 보고 추가한다
 */
const PEOPLE = {
  // 여자
  'woman-navy-cardigan-2.png': 'F2',      // 금발, 남색 카디건
  'woman-navy-cardigan.png': 'F2',
  'woman-green-polo.png': 'F4',           // 연두 폴로
  '1785661807833-fwiwlfl2dd.jpg': 'F4',   // 분홍 카디건
  '1785799011268-vl0k8uiodmb.jpg': 'F4',
  '1785799045483-2hye3ahh0i3.jpg': 'F5',  // 하늘색 셔츠, 긴 머리
  '1785800142743-ivasis58orq.jpg': 'F5',
  '1785799673530-ngxvf0q0ajj.jpg': 'F6',  // 주황 상의
  '1785799690029-zvxxtyovc7b.jpg': 'F2',  // 초록 상의, 청바지
  '1785661823247-nep33geiyb7.jpg': 'F3',  // 보라 폴로
  '1785799062825-zr74s16z3gb.jpg': 'F6',  // 민트 셔츠, 곱슬머리
  'woman-purple-scarf.png': 'F3',         // 보라 상의, 스카프
  // 남자
  'man-green-polo.png': 'M5',             // 초록 폴로
  'man-burgundy-turtleneck.png': 'M2',    // 버건디 터틀넥, 안경
  '1785799032346-3vfwztwbdmh.jpg': 'M3',  // 민트 셔츠, 안경
  '1785799181291-ggo3gvrzu0a.jpg': 'M6',  // 재킷, 넥타이
  '1785799077705-x1ks8u6dq2.jpg': 'M5',   // 빨간 티셔츠
  'man-pink-shirt.png': 'M1',             // 분홍 셔츠, 안경
  'man-pink-shirt-2.png': 'M1',
};
const PAIRS = {
  'two-people-conversation-1.png': { left: 'woman', woman: 'F2', man: 'M6' },
  'two-people-conversation-2.png': { left: 'man', man: 'M3', woman: 'F5' },
  '1785799114052-0ew3ggotoolv.jpg': { left: 'man', man: 'M6', woman: 'F6' },
  '1785799101536-na7xju6tadn.jpg': { left: 'man', man: 'M2', woman: 'F6' },
  '1785799133944-v127liflac.jpg': { left: 'woman', woman: 'F4', man: 'M5' },
};
const MIRROR = 'tts-mirror-'; // 좌우 반전본 파일 이름 앞부분
for (const [f, p] of Object.entries({ ...PAIRS })) PAIRS[MIRROR + f] = { ...p, left: p.left === 'man' ? 'woman' : 'man' };

const fileOf = (url) => decodeURIComponent(String(url || '').split('?')[0].split('/').pop());

/** 사진 → 라벨별 음색. 모르는 사진이면 null. intro = 그 세트의 안내 음색 (인물과 겹치지 않게 바꿔 줌) */
function castFor(imageUrl, intro = 'F1') {
  const f = fileOf(imageUrl);
  const cast = PEOPLE[f] ? { solo: PEOPLE[f] } : PAIRS[f];
  if (!cast) return null;
  const pool = intro[0] === 'F' ? ['F1', 'F2'] : ['M5', 'M3', 'M2'];
  const out = { ...cast };
  for (const role of ['solo', 'man', 'woman']) if (out[role] === intro) out[role] = pool.find((v) => v !== intro);
  return out;
}

/**
 * 세트(TPO)마다 안내 / Listen and Repeat / Interview 음색을 하나씩 정한다.
 * 한 세트 안에서는 끝까지 같고, 세트 번호가 바뀌면 다음 음색으로 넘어간다 (같은 번호는 항상 같은 결과).
 * Repeat 안내문에 "what she/he says" 가 있으면 그 성별을 따른다.
 */
function voicesForSet(n, repeatContext = '', interviewer = '') {
  const k = (((n - 27) % 30) + 30) % 30;
  const pick = (pool, not = []) => { const p = pool.filter((v) => !not.includes(v)); return p[k % p.length]; };
  const intro = pick(['F1', 'M3', 'F5', 'M1', 'F2', 'M6']);
  const women = ['F3', 'F6', 'F2', 'F5', 'F4', 'F1'], men = ['M5', 'M1', 'M6', 'M2', 'M3'];
  const says = (repeatContext.match(/\b(she|he)\s+says\b/i) || [])[1];
  const female = says ? says.toLowerCase() === 'she' : k % 2 === 0;
  const repeat = pick(female ? women : men, [intro]);
  // interviewer: 인터뷰 사진 속 성별 ('man' | 'woman'), 사진이 없으면 Repeat 과 반대 성별
  const interview = pick((interviewer ? interviewer === 'man' : female) ? men : women, [intro, repeat]);
  return { intro, repeat, interview };
}
/** 인터뷰 사진이 있는 TPO 의 질문자 성별 */
const INTERVIEWER = { 1: 'man' };
module.exports = { PEOPLE, PAIRS, MIRROR, INTERVIEWER, castFor, fileOf, voicesForSet };
