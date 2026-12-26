/**
 * 펜 커서 — 쓰는 자리를 가리지 않게 연필 그림 대신 고른 색의 작은 점으로 보인다.
 * 펜: 색 점(흰 테두리) · 마커: 실제 굵기의 반투명 점 · 지우개: 지워지는 크기의 빈 동그라미.
 * Board 의 HTML 자료에도 글자 그대로 넣으므로(materialFiles) 바깥 변수나 함수를 쓰지 않는다.
 */
export function penCursor(kind: 'pen' | 'marker' | 'eraser', color: string, width: number): string {
  const r = kind === 'eraser' ? 10 : kind === 'marker' ? Math.max(4, width * 2) : Math.max(2.5, width / 2 + 1);
  const c = Math.ceil(r + 3), ring = "<circle cx='" + c + "' cy='" + c + "' r='";
  const body = kind === 'eraser'
    ? ring + r + "' fill='white' fill-opacity='.25' stroke='white' stroke-width='3'/>" + ring + r + "' fill='none' stroke='#444' stroke-width='1.4'/>"
    : kind === 'marker'
      ? ring + r + "' fill='" + color + "' fill-opacity='.35' stroke='" + color + "' stroke-width='1'/>"
      : ring + (r + 1) + "' fill='white'/>" + ring + r + "' fill='" + color + "'/>";
  const svg = "<svg xmlns='http://www.w3.org/2000/svg' width='" + c * 2 + "' height='" + c * 2 + "'>" + body + '</svg>';
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '") ' + c + ' ' + c + ', crosshair';
}
