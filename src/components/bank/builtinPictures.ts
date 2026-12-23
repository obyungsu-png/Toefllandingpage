/**
 * 사이트에 함께 넣어 둔 문제 사진 (public/speaking-images/).
 *
 * 같은 문제 묶음이 날짜만 바꿔 여러 번 나오므로 묶음마다 저장하지 않고,
 * 상황 안내 문장으로 어떤 장면인지 알아본 뒤 문장마다 맞는 사진을 붙인다.
 * 이미 사진이 저장된 문항은 그 사진을 그대로 쓴다.
 */
interface Pack {
  type: RegExp;
  /** 상황 안내 문장 */
  scene: RegExp;
  dir: string;
  /** 문장에 이 말이 있으면 이 사진 */
  pictures: [RegExp, string][];
}

const PACKS: Pack[] = [
  {
    type: /listen and repeat/i,
    scene: /maritime museum/i,
    dir: '/speaking-images/maritime-museum',
    pictures: [
      [/sailing ships/i, '1.webp'],
      [/steam/i, '2.webp'],
      [/ship models/i, '3.webp'],
      [/satellites|navigate/i, '4.webp'],
      [/trade routes/i, '5.webp'],
      [/ask questions/i, '6.webp'],
      [/gift shop/i, '7.webp'],
    ],
  },
];

/** 이 문항에 붙일 사진 주소. 맞는 사진이 없으면 빈 문자열 */
export function builtinPicture(q: { questionType?: string; scriptText?: string; questionText?: string }, context = ''): string {
  const pack = PACKS.find(p => p.type.test(q.questionType || '') && p.scene.test(context));
  const text = q.scriptText || q.questionText || '';
  const hit = pack?.pictures.find(([re]) => re.test(text));
  return pack && hit ? `${pack.dir}/${hit[1]}` : '';
}
