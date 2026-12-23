/**
 * 사이트에 함께 넣어 둔 문제 사진 (public/speaking-images/, public/interview-photos/).
 *
 * 같은 문제가 날짜나 TPO만 바꿔 여러 번 나오므로 문제마다 저장하지 않고,
 * 상황 안내 문장이나 문제 문장으로 어떤 문제인지 알아본 뒤 맞는 사진을 붙인다.
 * 문제은행 연습 화면과 TPO 스피킹 화면이 함께 쓴다. 이미 사진이 저장된 문항은 그 사진을 쓴다.
 */
import { dropMismatchedPhoto, interviewPhotoByVoice } from './interviewVoicePhotos';

type Question = Record<string, any>;

interface Pack {
  type: RegExp;
  /** 이 문제가 맞는지. ctx = 상황 안내 문장, texts = 문항 문장들 */
  is: (ctx: string, texts: string[]) => boolean;
  /** 문항마다 붙일 사진. 문장에 이 말이 있으면 이 사진 */
  pictures: [RegExp, string][];
  /** 인트로 화면 사진 */
  intro: string;
}

/** 따라 말하기: 상황 문장이 맞거나, 일곱 문장 가운데 다섯 이상이 사진과 맞으면 같은 문제 */
const repeatPack = (scene: RegExp, dir: string, words: RegExp[]): Pack => {
  const pictures = words.map((re, i): [RegExp, string] => [re, `${dir}/${i + 1}.webp`]);
  return {
    type: /listen and repeat/i,
    is: (ctx, texts) => scene.test(ctx) || texts.filter(t => pictures.some(([re]) => re.test(t))).length >= 5,
    pictures,
    intro: `${dir}/intro.webp`,
  };
};

/** 인터뷰: 모든 문항과 인트로에 같은 인터뷰 진행자 사진 */
const interviewPack = (is: Pack['is'], photo: string): Pack => ({ type: /interview/i, is, pictures: [[/[\s\S]?/, photo]], intro: photo });

const PACKS: Pack[] = [
  repeatPack(/maritime museum/i, '/speaking-images/maritime-museum',
    [/sailing ships/i, /steam/i, /ship models/i, /satellites|navigate/i, /trade routes/i, /ask questions/i, /gift shop/i]),
  repeatPack(/university art gallery/i, '/speaking-images/university-art-gallery',
    [/sculpture/i, /paintings/i, /touch ?screen/i, /brochure/i, /entrance desk/i, /wall labels?/i, /audio device/i]),
  repeatPack(/basics of birdwatching/i, '/speaking-images/birdwatching-basics',
    [/treetops/i, /note details/i, /keep a record/i, /footwear/i, /head covered/i, /pack essentials/i, /spot a bird/i]),
  repeatPack(/how to make a salad/i, '/speaking-images/salad-preparation',
    [/(washing|rinse) the vegetables/i, /chop the (salad|vegetables)/i, /chopped vegetables/i, /dressing/i, /\btoss\b/i, /leftover/i, /clean/i]),
  repeatPack(/baking a loaf of bread/i, '/speaking-images/baking-bread',
    [/measure carefully/i, /warm water/i, /soft dough/i, /press and fold/i, /dough rest/i, /loaf rises/i, /bread is done/i]),
  // 도서관은 상황 문장이 비슷한 다른 문제가 많아, 상황 문장 대신 문항 문장으로만 알아본다
  repeatPack(/(?!)/, '/speaking-images/university-library',
    [/library books are located here/i, /study rooms can be reserved for group work\./i, /computer lab has workstations/i, /reference desk for any research/i, /basement caf/i, /map with a list/i, /general or specific questions/i]),
  interviewPack((ctx, texts) => /dining preferences/i.test(`${ctx} ${texts.join(' ')}`),
    '/interview-photos/dining-researcher.webp'),
  interviewPack((ctx, texts) => /musical experiences/i.test(`${ctx} ${texts.join(' ')}`)
    || (texts.filter(t => /music/i.test(t)).length >= 3 && texts.some(t => /music education/i.test(t))),
    '/interview-photos/music-researcher.webp'),
  interviewPack((ctx, texts) => /fashion and clothing/i.test(`${ctx} ${texts.join(' ')}`),
    '/interview-photos/fashion-researcher.webp'),
];

/**
 * 한 묶음(같은 유형의 문항들)에 사진을 붙여 돌려준다. 맞는 사진이 없으면 그대로.
 * 사진이 없는 문항에만 imageUrl 을, 첫 문항에 인트로 사진이 없으면 introImageUrl 을 채운다.
 */
export function withBuiltinPictures<Q extends Question>(questions: Q[], context = ''): Q[] {
  if (!questions.length) return questions;
  const texts = questions.map(q => String(q.scriptText || q.questionText || ''));
  const ctx = context || String(questions.find(q => q.context)?.context || '');
  const type = String(questions[0].questionType || '');
  // 인터뷰는 음성의 목소리(남·여)에 맞춘 사진이 있으면 그것을 먼저 쓴다
  const voicePhoto = /interview/i.test(type) ? interviewPhotoByVoice(questions) : undefined;
  if (voicePhoto) questions = dropMismatchedPhoto(questions);
  const pack = voicePhoto ? interviewPack(() => true, voicePhoto) : PACKS.find(p => p.type.test(type) && p.is(ctx, texts));
  if (!pack) return questions;
  return questions.map((q, i) => {
    const hit = pack.pictures.find(([re]) => re.test(texts[i]));
    const imageUrl = q.imageUrl || hit?.[1];
    const introImageUrl = i === 0 ? q.introImageUrl || (voicePhoto && q.imageUrl) || pack.intro : q.introImageUrl;
    return imageUrl === q.imageUrl && introImageUrl === q.introImageUrl ? q : { ...q, imageUrl, introImageUrl };
  });
}
