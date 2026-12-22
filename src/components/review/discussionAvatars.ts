/**
 * Academic Discussion 기본 사진 (public/avatars). 문제에 사진을 넣지 않았을 때 이름 옆에 쓴다.
 * 파일 이름과 실제 사진이 서로 달라서, 여기서는 사진 생김새로 나눠 둔다.
 */
const W = ['/avatars/avatar-female-brown.png', '/avatars/avatar-male-asian.png', '/avatars/avatar-male-beard.png', '/avatars/avatar-male-blonde.png'];
const M = ['/avatars/avatar-female-curly.png', '/avatars/avatar-female-red.png', '/avatars/avatar-female-redhair.png'];
const ALL = [...W, ...M];

/** 자주 나오는 이름은 사진을 고정한다. 교수는 성, 학생은 이름으로 찾는다 */
const FACE: Record<string, string> = {
  gupta: M[0], achebe: M[0], henderson: M[0], diaz: W[3], miller: W[3], smith: W[2],
  claire: W[0], kelly: W[1], sarah: W[2], emily: W[3], mia: W[2],
  andrew: M[2], paul: M[1], james: M[0], daniel: M[0], mark: M[2], david: M[1],
};
const PROFESSOR = [M[0], W[2], W[3]];

const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const words = (name: string) => name.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);

function faceOf(name: string, professor: boolean): string {
  const w = words(name);
  const key = professor ? w[w.length - 1] : w[0];
  if (key && FACE[key]) return FACE[key];
  const pool = professor ? PROFESSOR : ALL;
  return pool[hash(name.toLowerCase()) % pool.length];
}

/** [교수, 학생1, 학생2] 사진. 넣어 둔 사진이 있으면 그대로 쓰고, 한 문제 안에서는 겹치지 않게 한다 */
export function discussionAvatars(people: { name: string; image?: string }[]): string[] {
  const used = new Set(people.map(p => p.image).filter(Boolean) as string[]);
  return people.map((p, i) => {
    if (p.image) return p.image;
    let face = faceOf(p.name, i === 0);
    if (used.has(face)) {
      const same = W.includes(face) ? W : M;
      face = [...same, ...ALL].find(f => !used.has(f)) || face;
    }
    used.add(face);
    return face;
  });
}
