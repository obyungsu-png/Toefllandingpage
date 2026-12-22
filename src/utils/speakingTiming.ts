/** Stop Speaking 오버레이 후 다음 화면까지의 지연(ms). 기본 3초, CMS 비정상 값은 0.5~10초로 보정. */
export function resolveStopDelayMs(stopDuration: unknown): number {
  const sec = Number(stopDuration);
  if (!Number.isFinite(sec) || sec <= 0) return 3000;
  return Math.min(10_000, Math.max(500, sec * 1000));
}

/**
 * Listen and Repeat 녹음 시간(초).
 * ETS 는 문장마다 최대 8~12초를 준다(뒤로 갈수록 문장이 길어짐). 알려진 배분은 1~2번 8초, 3~5번 10초, 6~7번 12초이고,
 * 우리 문장의 길이도 1~2번은 7단어, 3~5번은 9~11단어, 6~7번은 13~15단어가 보통이라 단어 수로 나눈다.
 */
export function repeatSeconds(sentence?: string): number {
  const words = (sentence || '').match(/[A-Za-z0-9]+(?:['’.,-][A-Za-z0-9]+)*/g)?.length || 0;
  if (!words) return 10; // 문장이 등록되지 않은 문제
  return words <= 8 ? 8 : words <= 12 ? 10 : 12;
}
