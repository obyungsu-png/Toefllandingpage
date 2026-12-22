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

import setVoices from '../data/narrationSetVoices.json';

const MANIFEST = manifest as Record<string, string>;
const SET_VOICES = setVoices as Record<string, string>;

/** 지금 보고 있는 TPO 의 안내 목소리 ('' = 기본 목소리) */
let currentVoice = '';

/** 세트(TPO)마다 안내 목소리를 다르게 — 리스닝/스피킹 화면이 열릴 때 TPO 번호를 알려 준다. TPO 가 아니면 null */
export function setNarrationSet(tpoNumber: number | null | undefined): void {
  currentVoice = (tpoNumber && SET_VOICES[String(tpoNumber)]) || '';
}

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
  const key = narrationKey(text);
  const file = (currentVoice && MANIFEST[`${key}@${currentVoice}`]) || MANIFEST[key];
  if (!file) return null;
  return /^https?:\/\//.test(file) ? file : `${import.meta.env.BASE_URL || '/'}${file.replace(/^\//, '')}`;
}
