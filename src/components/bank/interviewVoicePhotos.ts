/**
 * TPO·Test 인터뷰(Take an Interview) 진행자 사진 — 문항 음성의 목소리(남·여)에 맞춰 고른 표.
 *
 * CMS 에 올린 사진(listening_images 표, 남자 8장·여자 8장)을 쓴다. 인터뷰 첫 문항의 음성 파일 이름으로
 * 어느 인터뷰인지 알아보고, 그 인터뷰의 인트로와 모든 문항에 같은 사람을 보여 준다.
 * 문항에 사진이 저장되어 있으면 그 사진이 먼저다. 단, 여자 목소리에 남자 기본 사진이 저장된 시험(REPLACE_SAVED)은 표를 따른다.
 */
const BASE = 'https://rpxmiyieukfuyhldqdto.supabase.co/storage/v1/object/public/listening-images/';

const PHOTOS = {
  m1: 'interview-man-1-1798025250892.jpg', // 남자 회색 폴로셔츠
  m2: 'interview-man-2-1798025250893.jpg', // 남자 하늘색 셔츠
  w1: 'interview-woman-1-1798025250880.jpg', // 여자 금발 남색 블라우스
  w2: 'interview-woman-2-1798025250885.jpg', // 여자 노란 스웨터
  w3: 'interview-woman-3-1798025250887.jpg', // 여자 단발 회색 옷
  w4: 'interview-woman-4-1798025250888.jpg', // 여자 검은 머리 올리브 블라우스
  w5: 'interview-woman-5-1798025250889.jpg', // 여자 곱슬머리 베이지 가디건
  w6: 'interview-woman-6-1798025250890.jpg', // 여자 안경 자주색 재킷
  w7: 'interview-woman-7-1798025250890.jpg', // 여자 땋은 머리 초록 옷
  w8: 'interview-woman-8-1798025250891.jpg', // 여자 단발 남색 가디건
};

const WOMEN = [PHOTOS.w1, PHOTOS.w2, PHOTOS.w3, PHOTOS.w4, PHOTOS.w5, PHOTOS.w6, PHOTOS.w7, PHOTOS.w8];

/** 첫 문항 음성 파일 → 사진 */
const BY_AUDIO: Record<string, keyof typeof PHOTOS> = {
  'tts-tpo2-speaking-08-mxym877v.mp3': 'w1', // TPO 2
  'tts-tpo3-speaking-08-mxyljmsr.mp3': 'w8', // TPO 3
  'tts-tpo4-speaking-08-mxym86gw.mp3': 'w2', // TPO 4
  'tts-tpo5-speaking-08-mxyllnnn.mp3': 'w3', // TPO 5
  'tts-tpo6-speaking-08-mxyllq5t.mp3': 'w4', // TPO 6
  'ask-b05abe6b4e1cabfd.mp3': 'w5', // TPO 7
  'tts-tpo8-speaking-08-mxylmvyl.mp3': 'w6', // TPO 8
  'tts-tpo9-speaking-08-mxylmwzm.mp3': 'm1', // TPO 9
  'ask-8bef25c8d88f6e80.mp3': 'w7', // TPO 10
  'tts-tpo11-speaking-08-mxylqxrm.mp3': 'm2', // TPO 11
  'ask-80721a70e232115c.mp3': 'w8', // TPO 12
  'ask-4a9dca1b71ba1dc8.mp3': 'w1', // TPO 13, 52
  'tts-tpo15-speaking-50-mxylropa.mp3': 'w2', // TPO 15
  'tts-tpo25-speaking-08-mxylrix8.mp3': 'w3', // TPO 25
  'ask-30a4e03778648127.mp3': 'w4', // TPO 26
  'ask-6d09320f51ae9f17.mp3': 'w5', // TPO 28, 35
  'ask-d3f4852d24086616.mp3': 'w6', // TPO 29, 31
  'ask-cccb0ae265f98c8c.mp3': 'w7', // TPO 30
  'ask-ec1884d05e01c6dd.mp3': 'w8', // TPO 32
  'ask-efdc7924706e22e7.mp3': 'w2', // TPO 33
  'ask-6e2e07e2c08654f7.mp3': 'w7', // TPO 34, 93
  'ask-2b20aef08d4ae423.mp3': 'w4', // TPO 36, 41
  'ask-0993d92e76057890.mp3': 'w7', // TPO 37
  'ask-7f4ec85173f9fde8.mp3': 'w8', // TPO 38
  'ask-8621791203bcbf4c.mp3': 'w1', // TPO 39, 47
  'ask-709590b4cdd2ec36.mp3': 'w2', // TPO 40
  'ask-441a7fd3c8de4edf.mp3': 'w5', // TPO 42
  'ask-af18bf68686284b5.mp3': 'w6', // TPO 43
  'ask-6f729a769c868eb3.mp3': 'w7', // TPO 44
  'ask-997cf1edd8e776be.mp3': 'w8', // TPO 45
  'ask-a031088627000f22.mp3': 'w2', // TPO 48
  'ask-929bc3ad8fb13706.mp3': 'w3', // TPO 49, 51
  'ask-e7b135bfd54a71a0.mp3': 'w4', // TPO 50
  'ask-b9ca45608ae830bb.mp3': 'w5', // TPO 53
  'ask-e7f90eb3f102a2c5.mp3': 'w6', // TPO 54
  'ask-57d473bc4fd6aa99.mp3': 'w7', // TPO 55
  'ask-a89bc04966291311.mp3': 'w8', // TPO 56
  'ask-fe43cdc43f402b57.mp3': 'w1', // TPO 57
  'ask-5689f476c67be87f.mp3': 'w2', // TPO 58, 91
  'ask-e36f3beb32e88d4f.mp3': 'w4', // TPO 59
  'ask-f7b670989da484c1.mp3': 'w5', // TPO 60, 72
  'ask-50be35805fc79886.mp3': 'w6', // TPO 61
  'ask-df20ed0da2123ab2.mp3': 'w7', // TPO 62
  'ask-99aab12c34279b6b.mp3': 'w8', // TPO 63
  'ask-0e468b5343816056.mp3': 'w1', // TPO 64
  'ask-b0dec93ad214558e.mp3': 'w3', // TPO 65
  'ask-f2ef300fde439e43.mp3': 'w4', // TPO 66
  'ask-08377c36cec5d8bb.mp3': 'w6', // TPO 67, 109
  'ask-29a5bfde1addff7a.mp3': 'w7', // TPO 68
  'ask-aec759ceecf80a86.mp3': 'w8', // TPO 69
  'ask-48bbe994dc5ca9a1.mp3': 'w1', // TPO 70
  'ask-47bbc425b6e091c4.mp3': 'w2', // TPO 71
  'ask-8a72ae0217f24a14.mp3': 'w3', // TPO 73
  'ask-69a46a833c9d74e0.mp3': 'w4', // TPO 74
  'ask-170a2fbb259b43ca.mp3': 'w5', // TPO 75
  'ask-e302d36a909c5084.mp3': 'w7', // TPO 76
  'ask-a469f506ed4454ac.mp3': 'w8', // TPO 78
  'ask-fc1c8773cd34e5e3.mp3': 'w1', // TPO 80
  'ask-ae022d1183c7148f.mp3': 'w2', // TPO 81
  'ask-9103d34d4ad94999.mp3': 'w3', // TPO 82
  'ask-baf6c982699598e4.mp3': 'w4', // TPO 83
  'ask-93998357f2569909.mp3': 'w5', // TPO 85
  'ask-74f3ad0b02c0b2cc.mp3': 'w6', // TPO 86
  'ask-331c26358232b741.mp3': 'w7', // TPO 88
  'ask-bcfd083c76e32936.mp3': 'w8', // TPO 89
  'ask-8f29e764bb0e75e7.mp3': 'w1', // TPO 90
  'ask-d8d4a8db64d1c79b.mp3': 'w4', // TPO 94
  'ask-9660d07940224b01.mp3': 'w2', // TPO 95
  'ask-a94e51ab3263d41f.mp3': 'w3', // TPO 96
  'ask-7b446c71453aa32a.mp3': 'w5', // TPO 97
  'ask-0fc72e19b46f71e0.mp3': 'w6', // TPO 98
  'ask-03ca5bc39c22df63.mp3': 'w7', // TPO 99
  'ask-c4b095240aa95ab3.mp3': 'w8', // TPO 100
  'ask-b6b55bef70f1e35b.mp3': 'w1', // TPO 101
  'ask-e94af9ea93911b77.mp3': 'w2', // TPO 102
  'ask-851dc728149150b0.mp3': 'w3', // TPO 103
  'ask-4b0cedbd3d8dc73c.mp3': 'w4', // TPO 104
  'ask-17ebccb1c4bd44eb.mp3': 'w5', // TPO 105
  'ask-a444229a91c9b489.mp3': 'w6', // TPO 106
  'ask-b304bdac8573403e.mp3': 'w7', // TPO 107
  'ask-0b1500721c6c937c.mp3': 'w8', // TPO 108
  'ask-3f3de84b12bfaa6c.mp3': 'w1', // TPO 110
  'ask-0466632d5726d119.mp3': 'w2', // TPO 111
  'ask-027715f9c862ff47.mp3': 'w3', // TPO 112
  'tts-tpo14-speaking-08-mxylqv4f.mp3': 'w7', // TPO 14
  'ask-860e3df43f7d4d2d.mp3': 'w5', // TPO 46
  'ask-4974e949c8da89f8.mp3': 'w6', // TPO 77
};

/** 저장된 남자 기본 사진이 목소리와 맞지 않는 시험의 첫 음성 (TPO 87, 92) */
const REPLACE_SAVED = new Set(['ask-c4b095240aa95ab3.mp3', 'tts-tpo5-speaking-08-mxyllnnn.mp3']);
const WRONG_SAVED = '/interview-photos/dining-researcher.webp';

/** 음성 대신 진행자 영상이 있는 인터뷰: 인트로에도 영상 속 사람이 나오게 영상의 한 장면을 쓴다 */
const BY_VIDEO: Record<string, string> = {
  '1794542054073-c62ek5rfgcn.mp4': '/interview-photos/goals-interviewer.webp', // TPO 27
};

const fileOf = (url: unknown) => String(url || '').split('?')[0].split('/').pop() || '';

/** 이 인터뷰에 쓸 사진 주소. 표에 없는 인터뷰면 undefined */
export function interviewPhotoByVoice(questions: Record<string, any>[]): string | undefined {
  for (const q of questions) {
    const file = fileOf(q.audioUrl);
    if (Object.prototype.hasOwnProperty.call(BY_AUDIO, file)) return BASE + PHOTOS[BY_AUDIO[file]];
  }
  const video = questions.map(q => BY_VIDEO[fileOf(q.videoUrl)]).find(Boolean);
  if (video) return video;
  // 문제은행(Test) 인터뷰 음성(ask-….mp3)은 1,867개를 모두 재어 보니 여자 목소리다. 파일마다 여자 사진 한 장을 고정해 고른다
  const code = questions.map(q => /^ask-[0-9a-f]+([0-9a-f])\.mp3$/.exec(fileOf(q.audioUrl))?.[1]).find(Boolean);
  return code && BASE + WOMEN[parseInt(code, 16) % WOMEN.length];
}

/** 목소리와 맞지 않게 저장된 기본 사진을 비운다. 다른 사진으로 바꿔 저장하면 그 사진을 그대로 쓴다 */
export function dropMismatchedPhoto<Q extends Record<string, any>>(questions: Q[]): Q[] {
  if (!questions.some(q => REPLACE_SAVED.has(fileOf(q.audioUrl)))) return questions;
  const clean = (url: unknown) => (url === WRONG_SAVED ? undefined : url);
  return questions.map(q => ({ ...q, imageUrl: clean(q.imageUrl), introImageUrl: clean(q.introImageUrl) }));
}
