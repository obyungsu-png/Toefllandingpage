/**
 * 텍스트 형광펜 — 글을 감싸지 않고 브라우저의 CSS Custom Highlight 로 칠한다 (화면을 그리는 React 와 부딪히지 않게).
 * 글자 위치 대신 칠한 글과 바로 앞 글을 저장해, 화면을 다시 열어도 같은 글을 찾아 칠한다.
 */
export interface TextMark { t: string; b: string; s: number; c: 'y' | 'b' | 'r' }

const registry = () => (globalThis as any).CSS?.highlights as Map<string, unknown> | undefined;
export const hlSupported = !!registry() && typeof (globalThis as any).Highlight === 'function';

const SKIP = 'script,style,svg,textarea,.pt-scope,.pt-ink,.review-widget-card';
interface Flow { nodes: { n: Text; at: number }[]; text: string }
export function flowOf(root: Element): Flow {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  const nodes: Flow['nodes'] = []; let text = '';
  while (w.nextNode()) { const n = w.currentNode as Text; nodes.push({ n, at: text.length }); text += n.data; }
  return { nodes, text };
}

/** 드래그한 글 → 저장할 내용 */
export function markFrom(root: Element, r: Range, c: TextMark['c']): TextMark | null {
  const f = flowOf(root); let s = -1, e = -1;
  for (const { n, at } of f.nodes) {
    if (!r.intersectsNode(n)) continue;
    const a = n === r.startContainer ? r.startOffset : 0, b = n === r.endContainer ? r.endOffset : n.length;
    if (b <= a) continue;
    if (s < 0) s = at + a;
    e = at + b;
  }
  const t = s < 0 ? '' : f.text.slice(s, e);
  return t.trim() ? { t, b: f.text.slice(Math.max(0, s - 24), s), s, c } : null;
}

/** 저장한 글을 지금 화면에서 찾는다. 같은 글이 여러 번 나오면 앞 글이 같은 것, 그다음 가까운 것 */
export function rangesOf(f: Flow, m: TextMark): Range[] {
  let best = -1, score = Infinity;
  for (let i = f.text.indexOf(m.t); i >= 0; i = f.text.indexOf(m.t, i + 1)) {
    const v = Math.abs(i - m.s) + (f.text.slice(Math.max(0, i - m.b.length), i) === m.b ? 0 : 1e7);
    if (v < score) { score = v; best = i; }
  }
  if (best < 0) return [];
  const end = best + m.t.length, out: Range[] = [];
  for (const { n, at } of f.nodes) {
    const a = Math.max(best, at), b = Math.min(end, at + n.length); if (b <= a) continue;
    const r = document.createRange(); r.setStart(n, a - at); r.setEnd(n, b - at); out.push(r);
  }
  return out;
}

export function paintMarks(list: { c: TextMark['c']; ranges: Range[] }[]) {
  const reg = registry(); if (!hlSupported || !reg) return;
  for (const c of ['y', 'b', 'r'] as const) {
    const all = list.filter(x => x.c === c).flatMap(x => x.ranges);
    if (all.length) reg.set(`pt-hl-${c}`, new (globalThis as any).Highlight(...all)); else reg.delete(`pt-hl-${c}`);
  }
}
