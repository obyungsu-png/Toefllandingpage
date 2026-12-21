/**
 * 미리 생성한 안내/인트로 음성(화산엔진 TTS) 조회.
 *
 * scripts/volc-tts.cjs narration 이 문장마다 mp3 를 만들어
 * public/tts/narration/<key>.mp3 에 저장하고 src/data/narrationManifest.json 에 등록한다.
 * 재생 시 같은 문장이면 저장된 파일을 쓰고, 없으면 기존 브라우저 TTS 로 폴백한다.
 *
 * ⚠️ 키 계산(normalizeNarrationText / narrationKey)은 scripts/volc-tts.cjs 와 반드시 동일해야 함.
 */
import manifest from '../data/narrationManifest.json';

const MANIFEST = manifest as Record<string, string>;

export function normalizeNarrationText(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** FNV-1a 32bit → 8자리 hex */
export function narrationKey(text: string): string {
  const s = normalizeNarrationText(text);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** 저장된 안내 음성 URL (없으면 null) */
export function getNarrationUrl(text: string): string | null {
  if (!text || !text.trim()) return null;
  const file = MANIFEST[narrationKey(text)];
  if (!file) return null;
  return /^https?:\/\//.test(file) ? file : `${import.meta.env.BASE_URL || '/'}${file.replace(/^\//, '')}`;
}
