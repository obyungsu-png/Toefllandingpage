/**
 * 펜(필기) — 내신 사이트 보조자료(화학 HTML)의 최신 펜과 같은 도구막대.
 * ✏️ 펜 버튼 → 세로 막대: 필기 끄기(화살표) · 그리기 · 텍스트 형광펜 · 지우개 · 색 · 실행 취소 · 다시 실행 · 닫기.
 * 쓰던 도구를 한 번 더 누르면 옵션이 열린다. 막대를 닫아도 쓰던 기능은 유지되고 펜 버튼에 빨간 테두리가 보인다.
 * 필기는 바로 옆 글에 붙어 있어 스크롤하거나 화면 폭이 바뀌어도 같은 글을 따라간다.
 * 필기와 형광펜은 이 컴퓨터(localStorage)에만 저장된다.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { hlSupported, type TextMark } from './textHighlight';
import { TextHighlighter } from './TextHighlighter';
import './penTool.css';

/** 필기가 붙어 있는 글: f 글 앞부분, n 같은 글 가운데 몇 번째, x·y·w·h 쓸 때의 자리(캔버스 기준) */
export interface PenAnchor { f: string; n: number; x: number; y: number; w: number; h: number }
/** p 는 [x0, y0, x1, y1, …] 평평한 좌표, q 는 전자펜 필압(점마다 하나) */
export interface PenStroke { c: string; w: number; mark?: boolean; p: number[]; q?: number[]; a?: PenAnchor }
/** 한 화면(문제)의 필기 — width 는 기준 글이 없는 예전 필기를 화면 폭에 맞출 때 쓴다 */
export interface PenPage { width: number; strokes: PenStroke[]; hl?: TextMark[] }
export type PenToolKind = 'none' | 'draw' | 'hl' | 'eraser';

const PEN_COLORS: [string, string][] = [['#111111', '검정'], ['#1565C0', '파랑'], ['#D32F2F', '빨강'], ['#2E7D32', '초록'], ['#F9A825', '노랑']];
const PEN_WIDTHS: [number, string][] = [[2, '가늘게'], [4, '보통'], [8, '굵게']];
const HL_COLORS: [TextMark['c'], string, string][] = [['y', '노랑', '#FFE866'], ['b', '파랑', '#A9D4FF'], ['r', '빨강', '#FFB3C1']];
export const HL_BG = Object.fromEntries(HL_COLORS.map(([c, , bg]) => [c, bg])) as Record<TextMark['c'], string>;

/* 도구 · 색 · 굵기는 문제를 넘겨도 그대로 */
interface PenStyle { tool: PenToolKind; mode: 'pen' | 'marker'; color: string; width: number; hl: TextMark['c'] }
let style: PenStyle = { tool: 'none', mode: 'pen', color: '#D32F2F', width: 2, hl: 'y' };
const subs = new Set<() => void>();
export const penStyle = {
  get: () => style,
  set(p: Partial<PenStyle>) { style = { ...style, ...p }; subs.forEach(f => f()); },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};
export const usePenStyle = () => useSyncExternalStore(penStyle.subscribe, penStyle.get);

/* 펜을 쓰는 화면이 모두 닫히면 도구를 끈다. 막대를 새로 열면 그리기부터 (문제만 넘어갔을 때는 쓰던 그대로) */
let hosts = 0, barWasOpen = false;
export function usePenHost(open: boolean) {
  useEffect(() => {
    hosts++;
    return () => { hosts--; setTimeout(() => { if (!hosts) { barWasOpen = false; if (style.tool !== 'none') penStyle.set({ tool: 'none' }); } }, 0); };
  }, []);
  useEffect(() => {
    if (open && !barWasOpen && style.tool === 'none') penStyle.set({ tool: 'draw' });
    barWasOpen = open;
  }, [open]);
}

/** 실행 취소 · 다시 실행 — 화면(문제)마다 따로 */
export function useInkHistory(strokes: PenStroke[], save: (next: PenStroke[], width?: number) => void, resetKey?: unknown) {
  const past = useRef<PenStroke[][]>([]), future = useRef<PenStroke[][]>([]);
  const [, bump] = useState(0);
  useEffect(() => { past.current = []; future.current = []; bump(n => n + 1); }, [resetKey]);
  const commit = useCallback((next: PenStroke[], width?: number) => {
    past.current.push(strokes); if (past.current.length > 100) past.current.shift();
    future.current = []; save(next, width); bump(n => n + 1);
  }, [strokes, save]);
  const step = useCallback((from: typeof past, to: typeof past) => {
    const next = from.current.pop(); if (!next) return;
    to.current.push(strokes); save(next); bump(n => n + 1);
  }, [strokes, save]);
  return { commit, undo: () => step(past, future), redo: () => step(future, past), canUndo: past.current.length > 0, canRedo: future.current.length > 0 };
}

/** 화면 확대/축소와 상관없이 같은 크기로 오른쪽 아래에 붙인다 (보조자료와 같은 방식) */
function usePinnedFab(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const fab = ref.current; if (!fab) return;
    const vv = window.visualViewport, dpr0 = window.devicePixelRatio || 1, M = 14;
    const place = () => {
      const z = (vv ? vv.scale : 1) * ((window.devicePixelRatio || 1) / dpr0), k = 1 / z;
      fab.style.transform = `scale(${k})`;
      if (!vv) return;
      const w = fab.offsetWidth, h = fab.offsetHeight;
      fab.style.right = 'auto'; fab.style.bottom = 'auto';
      fab.style.left = `${vv.offsetLeft + vv.width - M * k - w}px`;
      fab.style.top = `${vv.offsetTop + vv.height - M * k - h}px`;
    };
    vv?.addEventListener('resize', place); vv?.addEventListener('scroll', place);
    window.addEventListener('resize', place);
    place();
    return () => { vv?.removeEventListener('resize', place); vv?.removeEventListener('scroll', place); window.removeEventListener('resize', place); };
  }, [ref]);
}


/* ===== 도구막대 ===== */
const Svg = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 24 24" aria-hidden="true">{children}</svg>;
const ICON = {
  none: <Svg><path d="M6 3l13 7.5-6 1.5-2.5 6z" /></Svg>,
  pen: <Svg><path d="M4 20l4-1L19 8l-3-3L5 16z" /><path d="M14 7l3 3" /></Svg>,
  marker: <Svg><path d="M9 15l-1-1 8-8 3 3-8 8z" /><path d="M8 14l-3 3 2 2 3-3" /><path d="M4 21h9" strokeWidth="3" opacity=".6" /></Svg>,
  hl: <Svg><path d="M4 21h8" /><path d="M8 17l-2-2 9-9 4 4-9 9z" /><path d="M6 15l-2 3h4" /></Svg>,
  eraser: <Svg><path d="M8 20h12" /><path d="M4 15l9-9 6 6-7 7H8z" /><path d="M9 10l6 6" /></Svg>,
  undo: <Svg><path d="M9 14L4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 010 11H11" /></Svg>,
  redo: <Svg><path d="M15 14l5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 000 11H13" /></Svg>,
  close: <Svg><path d="M6 6l12 12M18 6L6 18" /></Svg>,
};

export interface PenBarProps {
  onClose: () => void; onUndo: () => void; onRedo: () => void; canUndo: boolean; canRedo: boolean; onClear: () => void; onClearHl: () => void;
}
export function PenBar({ onClose, onUndo, onRedo, canUndo, canRedo, onClear, onClearHl }: PenBarProps) {
  const { tool, mode, color, width, hl } = usePenStyle();
  const [pop, setPop] = useState<PenToolKind | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = e => {
    if ((e.target as HTMLElement | null)?.closest?.('input,textarea,[contenteditable="true"]')) return;
    if (e.key === 'Escape' && pop) { setPop(null); e.stopPropagation(); return; }
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === 'z') { e.preventDefault(); (e.shiftKey ? onRedo : onUndo)(); }
    if (k === 'y') { e.preventDefault(); onRedo(); }
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => keys.current(e);
    const down = (e: PointerEvent) => { if (!bar.current?.contains(e.target as Node)) setPop(null); };
    window.addEventListener('keydown', key, true); window.addEventListener('pointerdown', down, true);
    return () => { window.removeEventListener('keydown', key, true); window.removeEventListener('pointerdown', down, true); };
  }, []);

  const pick = (t: PenToolKind) => {
    if (t !== 'none' && tool === t) { setPop(pop === t ? null : t); return; }
    penStyle.set({ tool: t }); setPop(null);
  };
  const toolBtn = (t: PenToolKind, title: string, icon: ReactNode) => (
    <button type="button" className={`pt-b${t === 'none' ? '' : ' opt'}${tool === t ? ' on' : ''}`} aria-pressed={tool === t} title={title} aria-label={title}
      onClick={() => pick(t)} onDoubleClick={t === 'none' ? onClose : undefined}>{icon}</button>
  );
  const opt = (key: string | number, on: boolean, name: string, set: Partial<PenStyle>, body: ReactNode) => (
    <button key={key} type="button" className={`pt-o${on ? ' on' : ''}`} aria-pressed={on} title={name} aria-label={name} onClick={() => penStyle.set(set)}>{body}</button>
  );
  const colorPop: PenToolKind = tool === 'hl' ? 'hl' : 'draw';

  return (
    <div className="pt-bar" role="toolbar" aria-label="필기 도구" ref={bar}>
      {toolBtn('none', '클릭: 필기 끄기 · 더블클릭: 도구막대 닫기', ICON.none)}
      {toolBtn('draw', '그리기 (한 번 더 누르면 옵션)', mode === 'marker' ? ICON.marker : ICON.pen)}
      {hlSupported && toolBtn('hl', '텍스트 형광펜 (한 번 더 누르면 색)', ICON.hl)}
      {toolBtn('eraser', '지우개 (한 번 더 누르면 옵션)', ICON.eraser)}
      <span className="pt-sep" />
      <button type="button" className="pt-b" title="색 · 굵기" aria-label="색 · 굵기" aria-expanded={pop === colorPop} onClick={() => setPop(pop === colorPop ? null : colorPop)}>
        <i className="pt-dot" style={{ background: tool === 'hl' ? HL_BG[hl] : color }} /></button>
      <button type="button" className="pt-b" title="실행 취소 (Ctrl+Z)" aria-label="실행 취소" disabled={!canUndo} onClick={onUndo}>{ICON.undo}</button>
      <button type="button" className="pt-b" title="다시 실행 (Ctrl+Y)" aria-label="다시 실행" disabled={!canRedo} onClick={onRedo}>{ICON.redo}</button>
      <span className="pt-sep" />
      <button type="button" className="pt-b" title="도구막대 닫기 (쓰던 기능은 유지)" aria-label="도구막대 닫기" onClick={onClose}>{ICON.close}</button>
      {pop && (
        <div className="pt-pop">
          {pop === 'draw' && <>
            <b>그리기</b><div>{opt('pen', mode === 'pen', '펜', { mode: 'pen', tool: 'draw' }, ICON.pen)}{opt('marker', mode === 'marker', '마커', { mode: 'marker', tool: 'draw' }, ICON.marker)}</div>
            <b>선 두께</b><div>{PEN_WIDTHS.map(([w, n]) => opt(w, width === w, n, { width: w, tool: 'draw' }, <i style={{ height: w }} />))}</div>
            <b>색상</b><div>{PEN_COLORS.map(([c, n]) => opt(c, color === c, n, { color: c, tool: 'draw' }, <span style={{ background: c }} />))}</div>
          </>}
          {pop === 'hl' && <>
            <b>텍스트 형광펜</b><div>{HL_COLORS.map(([c, n, bg]) => opt(c, hl === c, n, { hl: c, tool: 'hl' }, <span style={{ background: bg }} />))}</div>
            <p>글을 드래그한 뒤 뜨는 ‘형광펜’ 버튼을 누르면 칠해지고, 칠한 곳을 누르면 지워집니다.</p>
            <button type="button" className="pt-act" onClick={() => { onClearHl(); setPop(null); }}>형광펜 모두 지우기</button>
          </>}
          {pop === 'eraser' && <>
            <b>지우개</b><p>필기 위를 문지르면 그 선이 지워집니다.</p>
            <button type="button" className="pt-act" onClick={() => { onClear(); setPop(null); }}>필기 모두 지우기</button>
          </>}
        </div>
      )}
    </div>
  );
}

/** 캔버스 아래에서 스크롤할 수 있는 상자를 찾아 굴린다 (펜이 켜져 있을 때 휠 · 두 손가락 스크롤) */
function scrollUnder(cv: HTMLCanvasElement, x: number, y: number, dx: number, dy: number) {
  const prev = cv.style.pointerEvents;
  cv.style.pointerEvents = 'none';
  let el = document.elementFromPoint(x, y) as HTMLElement | null;
  cv.style.pointerEvents = prev;
  for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    const s = getComputedStyle(el);
    const canY = /(auto|scroll|overlay)/.test(s.overflowY) && el.scrollHeight > el.clientHeight;
    const canX = /(auto|scroll|overlay)/.test(s.overflowX) && el.scrollWidth > el.clientWidth;
    if ((dy && canY) || (dx && canX)) { el.scrollBy(dx, dy); return; }
  }
  window.scrollBy(dx, dy);
}

/* ===== 필기를 옆 글에 붙이기 ===== */
const OFF = 'script,style,.pt-scope,.pt-ink,.review-widget-card';
type Rect = { x: number; y: number; w: number; h: number };
const tagOf = (el: Element) => `${el.tagName}:${(el.textContent || el.getAttribute('alt') || el.getAttribute('placeholder') || '').replace(/\s+/g, '').slice(0, 24)}`;
/** 글이 바로 들어 있는 칸과 그림 · 글상자. 타이머 · 글자 수처럼 바뀌는 숫자는 뺀다 */
function blocks(root: Element): Element[] {
  const set = new Set<Element>();
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const t = (w.currentNode.nodeValue || '').trim(), el = w.currentNode.parentElement; if (t.length > 1 && el && !(t.length < 25 && /\d/.test(t))) set.add(el); }
  root.querySelectorAll('img,textarea').forEach(el => set.add(el));
  return [...set].filter(el => !el.closest(OFF));
}
function pickAnchor(root: Element, cx: number, cy: number, o: DOMRect): { el: Element; a: PenAnchor } | null {
  const list = blocks(root);
  let hit: Element | null = null, area = Infinity, near: Element | null = null, dist = Infinity;
  for (const el of list) {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const dx = Math.max(r.left - cx, 0, cx - r.right), dy = Math.max(r.top - cy, 0, cy - r.bottom);
    if (!dx && !dy) { if (r.width * r.height < area) { area = r.width * r.height; hit = el; } continue; }
    const d = (cy < r.top ? dy * 2 + 8 : dy) + dx * 0.3; if (d < dist) { dist = d; near = el; }
  }
  const el = hit || near;
  return el && { el, a: anchorOf(el, list, o) };
}
function anchorOf(el: Element, list: Element[], o: DOMRect): PenAnchor {
  const f = tagOf(el), r = el.getBoundingClientRect(); let n = 0;
  for (const x of list) { if (x === el) break; if (x.tagName === el.tagName && tagOf(x) === f) n++; }
  return { f, n, x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
}
/** 화면에 그릴 때의 위치 변환. clip 은 스크롤 상자 밖으로 나간 필기를 가릴 위아래 범위 */
interface Place { kx: number; ky: number; ox: number; oy: number; top?: number; bottom?: number }

const at = (s: PenStroke, t: Place, i: number): [number, number, number] => [s.p[i * 2] * t.kx + t.ox, s.p[i * 2 + 1] * t.ky + t.oy, s.q?.[i] ?? 0.5];
const mid = (a: number[], b: number[]): [number, number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const segW = (s: PenStroke, a: number[], b: number[]) => s.w * (0.55 + 0.9 * ((a[2] + b[2]) / 2));
/** 점과 점의 가운데를 지나는 부드러운 곡선. from 을 주면 그 점부터 이어 그린다(쓰는 중) */
function strokeLine(cx: CanvasRenderingContext2D, s: PenStroke, t: Place, from = 1) {
  const n = s.p.length / 2; if (!n) return;
  cx.save();
  if (t.top != null) { cx.beginPath(); cx.rect(-1e5, t.top, 2e5, Math.max(0, t.bottom! - t.top)); cx.clip(); }
  cx.globalAlpha = s.mark ? 0.35 : 1; cx.strokeStyle = cx.fillStyle = s.c; cx.lineCap = cx.lineJoin = 'round';
  const P = (i: number) => at(s, t, i);
  if (n === 1) { const a = P(0); cx.beginPath(); cx.arc(a[0], a[1], (s.mark ? s.w : segW(s, a, a)) / 2, 0, Math.PI * 2); cx.fill(); }
  else if (s.mark) { // 한 경로로 그려야 겹친 곳이 진해지지 않는다
    cx.lineWidth = s.w; cx.beginPath(); cx.moveTo(P(0)[0], P(0)[1]);
    for (let i = 1; i < n - 1; i++) { const a = P(i), m = mid(a, P(i + 1)); cx.quadraticCurveTo(a[0], a[1], m[0], m[1]); }
    cx.lineTo(P(n - 1)[0], P(n - 1)[1]); cx.stroke();
  } else {
    let a = from > 1 ? mid(P(from - 1), P(from)) : P(0);
    for (let i = from; i < n; i++) {
      const c = P(i), b = i < n - 1 ? mid(c, P(i + 1)) : c;
      cx.lineWidth = segW(s, P(i - 1), c); cx.beginPath(); cx.moveTo(a[0], a[1]); cx.quadraticCurveTo(c[0], c[1], b[0], b[1]); cx.stroke();
      a = b;
    }
  }
  cx.restore();
}

/* 점 P 와 선분 AB 사이 거리 */
const ptSeg = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
};
/* 선분 AB 와 선분 CD 사이 거리 (교차하면 0) */
const segSeg = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number) => {
  const o = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px));
  if (o(ax, ay, bx, by, cx, cy) * o(ax, ay, bx, by, dx, dy) < 0 && o(cx, cy, dx, dy, ax, ay) * o(cx, cy, dx, dy, bx, by) < 0) return 0;
  return Math.min(ptSeg(ax, ay, cx, cy, dx, dy), ptSeg(bx, by, cx, cy, dx, dy), ptSeg(cx, cy, ax, ay, bx, by), ptSeg(dx, dy, ax, ay, bx, by));
};
/** 지우개가 지나간 길(a→b)에 닿은 선을 통째로 뺀다 */
const rub = (list: PenStroke[], place: (s: PenStroke) => Place | null, a: [number, number], b: [number, number], r: number) => list.filter(s => {
  const t = place(s); if (!t) return true;
  const n = s.p.length / 2, far = r + s.w / 2;
  if (n === 1) { const p = at(s, t, 0); return ptSeg(p[0], p[1], a[0], a[1], b[0], b[1]) >= far; }
  for (let i = 0; i + 1 < n; i++) { const p = at(s, t, i), q = at(s, t, i + 1); if (segSeg(p[0], p[1], q[0], q[1], a[0], a[1], b[0], b[1]) < far) return false; }
  return true;
});

/**
 * fill=false: 화면 전체에 고정된 캔버스. fill=true: 부모 상자를 꽉 채우는 캔버스.
 * onCommit(다음 필기, 지금 너비) — 선을 다 긋거나 지우개를 뗄 때 한 번 부른다.
 */
export function PenCanvas({ strokes, onCommit, getRoot, fill = false, base }: {
  strokes: PenStroke[]; onCommit: (next: PenStroke[], boxWidth: number) => void; getRoot: (cv: HTMLCanvasElement) => Element | null; fill?: boolean; base?: number;
}) {
  const cv = useRef<HTMLCanvasElement>(null);
  const { color, width, tool, mode } = usePenStyle();
  const on = tool === 'draw' || tool === 'eraser';
  const [box, setBox] = useState({ w: 0, h: 0 });
  const cur = useRef<PenStroke | null>(null);
  const rubbed = useRef<PenStroke[] | null>(null);
  const rubAt = useRef<[number, number] | null>(null);
  const touches = useRef<Record<number, [number, number]>>({});
  const last = useRef<[number, number] | null>(null);
  const prev = useRef<{ el: Element; t: number; x0: number; y0: number; x1: number; y1: number } | null>(null);
  const dprRef = useRef(1);
  const found = useRef(new WeakMap<PenAnchor, Element | null>());
  const drawn = useRef('');

  useLayoutEffect(() => {
    const c = cv.current; if (!c) return;
    const parent = c.parentElement!;
    const read = () => setBox(fill ? { w: parent.clientWidth, h: parent.clientHeight } : { w: window.innerWidth, h: window.innerHeight });
    read();
    window.addEventListener('resize', read);
    const ro = fill && window.ResizeObserver ? new ResizeObserver(read) : null;
    ro?.observe(parent);
    return () => { window.removeEventListener('resize', read); ro?.disconnect(); };
  }, [fill]);

  /** 필기마다 지금 그릴 자리 — 붙어 있는 글이 움직인 만큼 옮기고, 그 글이 숨으면 함께 숨긴다 */
  const placer = useCallback(() => {
    const c = cv.current!, o = c.getBoundingClientRect(), root = getRoot(c), k = base ? (box.w || base) / base : 1;
    let list: Element[] | null = null;
    const seen = new Map<Element, { r: Rect; top?: number; bottom?: number } | null>();
    const look = (el: Element) => {
      if (seen.has(el)) return seen.get(el)!;
      const q = el.getBoundingClientRect();
      const shown = q.width > 0 && q.height > 0 && ((el as any).checkVisibility?.() ?? true);
      let top = -1e5, bottom = 1e5;
      if (!fill) for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (p.scrollHeight > p.clientHeight + 1 && /auto|scroll|overlay/.test(getComputedStyle(p).overflowY)) { const r = p.getBoundingClientRect(); top = Math.max(top, r.top - o.top); bottom = Math.min(bottom, r.bottom - o.top); }
      }
      const v = shown ? { r: { x: q.left - o.left, y: q.top - o.top, w: q.width, h: q.height }, top, bottom } : null;
      seen.set(el, v); return v;
    };
    return (s: PenStroke): Place | null => {
      const a = s.a;
      if (!a) return { kx: k, ky: k, ox: 0, oy: 0 };
      let el = found.current.get(a);
      if (root && (el === undefined || (el && (!el.isConnected || tagOf(el) !== a.f)))) {
        list = list || blocks(root);
        const same = list.filter(x => tagOf(x) === a.f);
        el = same[a.n] || same[same.length - 1] || null;
        found.current.set(a, el);
      }
      if (!el) return { kx: 1, ky: 1, ox: 0, oy: 0 };
      const v = look(el); if (!v) return null;
      const re = Math.abs(v.r.w - a.w) > 1 && a.w > 0 && a.h > 0, kx = re ? v.r.w / a.w : 1, ky = re ? v.r.h / a.h : 1;
      const moved = re || Math.abs(v.r.y - a.y) > 1;
      return { kx, ky, ox: v.r.x - a.x * kx, oy: v.r.y - a.y * ky, ...(moved && v.top! > -1e5 ? { top: v.top, bottom: v.bottom } : {}) };
    };
  }, [box, base, fill, getRoot]);

  const paint = useCallback((list: PenStroke[], force = true) => {
    const c = cv.current; if (!c || !box.w) return;
    const place = placer(), at = list.map(place), sig = JSON.stringify(at);
    if (!force && sig === drawn.current) return;
    drawn.current = sig;
    const cx = c.getContext('2d')!, dpr = dprRef.current;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, box.w, box.h);
    list.forEach((s, i) => { if (at[i]) strokeLine(cx, s, at[i]!); });
  }, [box, placer]);
  const now = useRef<() => PenStroke[]>(() => strokes);
  now.current = () => rubbed.current || (cur.current ? [...strokes, cur.current] : strokes);

  useEffect(() => {
    const c = cv.current; if (!c || !box.w || !box.h) return;
    let dpr = Math.min(window.devicePixelRatio || 1, box.w * box.h > 4e6 ? 1.5 : 2);
    if (box.h * dpr > 32000) dpr = 32000 / box.h;
    dprRef.current = dpr;
    c.style.width = `${box.w}px`; c.style.height = `${box.h}px`;
    c.width = Math.round(box.w * dpr); c.height = Math.round(box.h * dpr);
  }, [box]);
  useEffect(() => { paint(now.current()); }, [strokes, box, paint]);

  /* 스크롤하거나 화면 내용이 바뀌면 필기도 글을 따라 옮긴다 */
  const has = strokes.length > 0;
  useEffect(() => {
    const root = cv.current && getRoot(cv.current); if (!has || !root) return;
    let raf = 0;
    const soon = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(now.current(), false); }); };
    const changed = () => { found.current = new WeakMap(); soon(); };
    const mo = new MutationObserver(list => { if (list.some(m => m.target !== cv.current)) (list.some(m => m.type === 'childList') ? changed : soon)(); });
    mo.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'open', 'hidden'] });
    window.addEventListener('scroll', soon, true); window.addEventListener('resize', soon);
    document.fonts?.ready.then(soon);
    return () => { cancelAnimationFrame(raf); mo.disconnect(); window.removeEventListener('scroll', soon, true); window.removeEventListener('resize', soon); };
  }, [has, paint, getRoot]);

  /* 펜이 켜져 있어도 마우스 휠로 아래 내용이 스크롤되게 */
  useEffect(() => {
    const c = cv.current; if (!c || !on || fill) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); scrollUnder(c, e.clientX, e.clientY, e.deltaX, e.deltaY); };
    c.addEventListener('wheel', wheel, { passive: false });
    return () => c.removeEventListener('wheel', wheel);
  }, [on, fill]);

  /* 펜을 끄면 그리던 선과 터치 상태를 정리 */
  useEffect(() => { if (!on) { cur.current = null; rubbed.current = null; touches.current = {}; last.current = null; } }, [on]);

  const pt = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = cv.current!.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) * 10) / 10, Math.round((e.clientY - r.top) * 10) / 10];
  };
  const avg = (): [number, number] => {
    const v = Object.values(touches.current);
    return [v.reduce((a, t) => a + t[0], 0) / v.length, v.reduce((a, t) => a + t[1], 0) / v.length];
  };
  const eraseAt = (p: [number, number]) => {
    const src = rubbed.current || strokes, next = rub(src, placer(), rubbed.current && rubAt.current ? rubAt.current : p, p, 10);
    rubAt.current = p; rubbed.current = next;
    if (next.length !== src.length) paint(next);
  };
  const press = (e: { pointerType: string; pressure: number }) => Math.round((e.pressure > 0 ? e.pressure : 0.5) * 100) / 100;

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!on) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch') {
      touches.current[e.pointerId] = [e.clientX, e.clientY];
      if (Object.keys(touches.current).length >= 2) {
        if (cur.current || rubbed.current) { cur.current = null; rubbed.current = null; paint(strokes); }
        last.current = avg(); return;
      }
    }
    const p = pt(e);
    if (tool === 'eraser') { eraseAt(p); return; }
    const c = cv.current!, root = getRoot(c), o = c.getBoundingClientRect(), L = prev.current;
    /* 이어서 쓴 획(한 글자 · 한 낱말)은 앞 획과 같은 글에 붙여 갈라지지 않게 */
    let hit = null as ReturnType<typeof pickAnchor>;
    if (root) hit = L && L.el.isConnected && Date.now() - L.t < 1800 && p[0] > L.x0 - 90 && p[0] < L.x1 + 90 && p[1] > L.y0 - 30 && p[1] < L.y1 + 30
      ? { el: L.el, a: anchorOf(L.el, blocks(root), o) } : pickAnchor(root, e.clientX, e.clientY, o);
    const mark = mode === 'marker';
    /* 기준 글이 없으면 예전처럼 화면 폭 기준 좌표 */
    const a = hit?.a || { f: '', n: 0, x: 0, y: 0, w: 0, h: 0 };
    if (hit) found.current.set(a, hit.el);
    cur.current = { c: color, w: mark ? width * 4 : width, mark, p, ...(e.pointerType === 'pen' ? { q: [press(e)] } : {}), a };
    prev.current = hit && { el: hit.el, t: Date.now(), x0: p[0], y0: p[1], x1: p[0], y1: p[1] };
    paint([...strokes, cur.current]);
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch' && touches.current[e.pointerId]) {
      touches.current[e.pointerId] = [e.clientX, e.clientY];
      if (Object.keys(touches.current).length >= 2) {
        const a = avg();
        if (last.current) scrollUnder(e.currentTarget, a[0], a[1], last.current[0] - a[0], last.current[1] - a[1]);
        last.current = a; return;
      }
    }
    if (rubbed.current) { eraseAt(pt(e)); return; }
    const s = cur.current; if (!s) return;
    const n0 = s.p.length / 2, evs = e.nativeEvent.getCoalescedEvents?.() || [];
    for (const ev of evs.length ? evs : [e.nativeEvent]) {
      const p = pt(ev), l = s.p.length;
      if (Math.hypot(p[0] - s.p[l - 2], p[1] - s.p[l - 1]) < 0.8) continue; // 떨림 방지
      s.p.push(p[0], p[1]); s.q?.push(press(ev));
      const b = prev.current; if (b) { b.x0 = Math.min(b.x0, p[0]); b.x1 = Math.max(b.x1, p[0]); b.y0 = Math.min(b.y0, p[1]); b.y1 = Math.max(b.y1, p[1]); }
    }
    if (s.p.length / 2 === n0) return;
    if (s.mark || n0 < 3) { paint([...strokes, s]); return; }
    const cx = cv.current!.getContext('2d')!; const dpr = dprRef.current;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    strokeLine(cx, s, { kx: 1, ky: 1, ox: 0, oy: 0 }, n0 - 1);
  };
  const up = (e: React.PointerEvent<HTMLCanvasElement>) => {
    delete touches.current[e.pointerId];
    if (Object.keys(touches.current).length < 2) last.current = null;
    const s = cur.current, r = rubbed.current;
    cur.current = null; rubbed.current = null;
    if (prev.current) prev.current.t = Date.now();
    if (s) onCommit([...strokes, s], box.w);
    else if (r && r.length !== strokes.length) onCommit(r, box.w);
  };

  return <canvas ref={cv} className={`pt-ink${fill ? ' pt-fill' : ''}${on ? ` pt-on${tool === 'eraser' ? ' pt-erase' : ''}` : ''}`} aria-hidden="true"
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />;
}

/* ===== 이 컴퓨터에 저장 (localStorage) ===== */
export const loadInk = (key: string): Record<string, PenPage> => { try { return JSON.parse(localStorage.getItem(key) || '') || {}; } catch { return {}; } };
export const saveInk = (key: string, all: Record<string, PenPage>) => {
  try { if (Object.keys(all).length) localStorage.setItem(key, JSON.stringify(all)); else localStorage.removeItem(key); }
  catch { /* 저장 공간이 가득 차면 이번 화면에서만 유지 */ }
};

const appRoot = () => document.getElementById('root');

/**
 * 시험 화면용 펜: 화면 전체 캔버스 + 오른쪽 아래 버튼 + 도구막대.
 * 필기는 storageKey(시험 하나) 안에 pageKey(화면 하나)별로 이 컴퓨터에 저장되고, 그 화면으로 돌아오면 다시 보인다.
 */
export function PenTool({ storageKey, pageKey }: { storageKey: string; pageKey: string }) {
  const [open, setOpen] = useState(false);
  const { tool } = usePenStyle();
  usePenHost(open);
  const nav = useRef<HTMLElement>(null);
  usePinnedFab(nav);
  const [all, setAll] = useState<Record<string, PenPage>>(() => loadInk(storageKey));
  const loaded = useRef(storageKey);
  useEffect(() => { if (loaded.current !== storageKey) { loaded.current = storageKey; setAll(loadInk(storageKey)); } }, [storageKey]);
  useEffect(() => { if (loaded.current === storageKey) saveInk(storageKey, all); }, [storageKey, all]);

  const page = all[pageKey];
  const strokes = page?.strokes || NONE;
  const patch = useCallback((p: Partial<PenPage>, width?: number) => setAll(a => {
    const n = { ...a }, next = { width: a[pageKey]?.width || width || window.innerWidth, strokes: a[pageKey]?.strokes || [], hl: a[pageKey]?.hl, ...p };
    if (next.strokes.length || next.hl?.length) n[pageKey] = next; else delete n[pageKey];
    return n;
  }), [pageKey]);
  const save = useCallback((next: PenStroke[], width?: number) => patch({ strokes: next }, width), [patch]);
  const { commit, ...history } = useInkHistory(strokes, save, `${storageKey}|${pageKey}`);
  const live = !open && tool !== 'none';

  return createPortal(
    <>
      <PenCanvas strokes={strokes} base={page?.width} getRoot={appRoot} onCommit={commit} />
      <TextHighlighter marks={page?.hl} getRoot={appRoot} onChange={hl => patch({ hl })} />
      <nav ref={nav} className="pt-fab pt-scope" aria-label="학습 도구">
        <button type="button" className={`pt-tab${live ? ' pt-live' : ''}`} aria-pressed={open} title={live ? '필기 기능 켜짐 · 누르면 도구막대 열기' : '펜으로 필기'} onClick={() => setOpen(o => !o)}><span className="pt-ic">✏️</span>펜</button>
        {open && <PenBar canUndo={history.canUndo} canRedo={history.canRedo} onUndo={history.undo} onRedo={history.redo} onClose={() => setOpen(false)}
          onClear={() => { if (strokes.length) commit([]); }} onClearHl={() => patch({ hl: undefined })} />}
      </nav>
    </>,
    document.body,
  );
}
const NONE: PenStroke[] = [];
