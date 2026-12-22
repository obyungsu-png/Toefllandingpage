/**
 * 펜(필기) — 자료방 보조자료 HTML 의 펜을 옮기고, 예전 복습 펜의 형광펜 · 지우개 · 되돌리기를 더했다.
 * 오른쪽 아래 ✏️ 펜 버튼 → "펜" 창(켜기/끄기 · 도구 · 색 · 굵기 · 되돌리기 · 필기 모두 지우기).
 * 켜면 창이 닫히고 바로 쓸 수 있으며, 켜져 있는 동안 펜 버튼에 빨간 테두리가 보인다.
 * 꺼져 있으면 캔버스가 클릭을 막지 않는다. 터치는 두 손가락으로 스크롤.
 * 필기는 이 컴퓨터(localStorage)에만 저장된다.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import './penTool.css';

/** p 는 [x0, y0, x1, y1, …] 평평한 좌표 */
export interface PenStroke { c: string; w: number; mark?: boolean; p: number[] }
/** 한 화면(문제)의 필기 — 좌표는 width(그릴 때의 너비) 기준 */
export interface PenPage { width: number; strokes: PenStroke[] }
export type PenToolKind = 'pen' | 'mark' | 'erase';

export const PEN_COLORS: [string, string][] = [['#111111', '검정'], ['#1565C0', '파랑'], ['#D32F2F', '빨강']];
export const PEN_WIDTHS: [number, string][] = [[2, '가늘게'], [4, '보통'], [8, '굵게']];
const PEN_TOOLS: [PenToolKind, string, string][] = [['pen', '✏️', '펜'], ['mark', '🖍', '형광펜'], ['erase', '🧽', '지우개']];

/* 도구 · 색 · 굵기는 문제를 넘겨도 그대로 */
let style = { color: '#D32F2F', width: 4, tool: 'pen' as PenToolKind };
const subs = new Set<() => void>();
export const penStyle = {
  get: () => style,
  set(p: Partial<typeof style>) { style = { ...style, ...p }; subs.forEach(f => f()); },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};
export const usePenStyle = () => useSyncExternalStore(penStyle.subscribe, penStyle.get);

/** 되돌리기 — 바꾸기 전 필기를 쌓아 둔다 (화면마다 따로) */
export function useInkHistory(strokes: PenStroke[], save: (next: PenStroke[], width?: number) => void, resetKey?: unknown) {
  const past = useRef<PenStroke[][]>([]);
  const [, bump] = useState(0);
  useEffect(() => { past.current = []; bump(n => n + 1); }, [resetKey]);
  const commit = useCallback((next: PenStroke[], width?: number) => { past.current.push(strokes); save(next, width); bump(n => n + 1); }, [strokes, save]);
  const undo = useCallback(() => { const prev = past.current.pop(); if (prev) { save(prev); bump(n => n + 1); } }, [save]);
  return { commit, undo, canUndo: past.current.length > 0 };
}

/** 화면 확대/축소와 상관없이 같은 크기로 오른쪽 아래에 붙인다 (보조자료와 같은 방식) */
function usePinnedFab(ref: React.RefObject<HTMLElement | null>) {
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

export function PenFab({ pressed, live, onClick }: { pressed: boolean; live: boolean; onClick: () => void }) {
  const nav = useRef<HTMLElement>(null);
  usePinnedFab(nav);
  return (
    <nav ref={nav} className="pt-fab" aria-label="학습 도구">
      <button type="button" className={`pt-tab${live ? ' pt-live' : ''}`} aria-pressed={pressed} onClick={onClick}><span className="pt-ic">✏️</span>펜</button>
    </nav>
  );
}

export function PenPanel({ on, onToggle, onClear, onClose, onUndo, canUndo }: {
  on: boolean; onToggle: () => void; onClear: () => void; onClose: () => void; onUndo?: () => void; canUndo?: boolean;
}) {
  const { color, width, tool } = usePenStyle();
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);
  return createPortal(
    <div className="pt-scope pt-modal" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="pt-mbox" role="dialog" aria-modal="true" aria-labelledby="pt-mtitle">
        <div className="pt-mhead"><span id="pt-mtitle">펜</span><button type="button" className="pt-mx" aria-label="닫기" onClick={onClose}>✕</button></div>
        <div className="pt-panel">
          <section className={`pt-tcard${on ? '' : ' off'}`}>
            <header>
              <div><b>✏️ 펜</b><small>화면에 직접 필기</small></div>
              <button type="button" className="pt-tgl" role="switch" aria-checked={on} onClick={onToggle}><i /><span>{on ? '켜짐' : '꺼짐'}</span></button>
            </header>
            <div className="pt-trow"><span className="pt-tl">도구</span>
              {PEN_TOOLS.map(([t, ic, n]) => (
                <button key={t} type="button" className={`pt-sw2${tool === t ? ' sel' : ''}`} aria-pressed={tool === t} onClick={() => penStyle.set({ tool: t })}><i className="ico">{ic}</i>{n}</button>
              ))}
            </div>
            <div className="pt-trow"><span className="pt-tl">색</span>
              {PEN_COLORS.map(([c, n]) => (
                <button key={c} type="button" className={`pt-sw2${color === c ? ' sel' : ''}`} aria-pressed={color === c}
                  onClick={() => penStyle.set({ color: c, ...(tool === 'erase' ? { tool: 'pen' as PenToolKind } : {}) })}><i className="dot" style={{ background: c }} />{n}</button>
              ))}
            </div>
            <div className="pt-trow"><span className="pt-tl">굵기</span>
              {PEN_WIDTHS.map(([w, n]) => (
                <button key={w} type="button" className={`pt-sw2${width === w ? ' sel' : ''}`} aria-pressed={width === w} onClick={() => penStyle.set({ width: w })}><i className="bar" style={{ height: w }} />{n}</button>
              ))}
            </div>
            <footer>
              <span>{on ? '켜져 있는 동안 펜 버튼에 빨간 테두리가 보입니다.' : '켜면 창이 닫히고 바로 쓸 수 있습니다. (두 손가락 스크롤)'}</span>
              <span className="pt-links">
                {onUndo && <button type="button" className="pt-linkbtn" disabled={!canUndo} onClick={onUndo}>↶ 되돌리기</button>}
                <button type="button" className="pt-linkbtn" onClick={onClear}>필기 모두 지우기</button>
              </span>
            </footer>
          </section>
        </div>
      </div>
    </div>,
    document.body,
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

function strokeLine(cx: CanvasRenderingContext2D, s: PenStroke, k: number) {
  const p = s.p; if (!p.length) return;
  cx.globalAlpha = s.mark ? 0.35 : 1;
  cx.strokeStyle = s.c; cx.lineWidth = s.w * k; cx.lineCap = 'round'; cx.lineJoin = 'round';
  cx.beginPath(); cx.moveTo(p[0] * k, p[1] * k);
  if (p.length === 2) cx.lineTo(p[0] * k + 0.1, p[1] * k);
  for (let i = 2; i < p.length; i += 2) cx.lineTo(p[i] * k, p[i + 1] * k);
  cx.stroke();
  cx.globalAlpha = 1;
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
const rub = (list: PenStroke[], a: [number, number], b: [number, number], r: number) => list.filter(s => {
  const p = s.p;
  if (p.length === 2) return ptSeg(p[0], p[1], a[0], a[1], b[0], b[1]) >= r + s.w / 2;
  for (let i = 0; i + 3 < p.length; i += 2) if (segSeg(p[i], p[i + 1], p[i + 2], p[i + 3], a[0], a[1], b[0], b[1]) < r + s.w / 2) return false;
  return true;
});

/**
 * fill=false: 화면 전체에 고정된 캔버스. fill=true: 부모 상자를 꽉 채우는 캔버스.
 * 좌표는 base(그릴 때의 너비) 기준이고 너비가 바뀌면 그 비율로 늘이거나 줄인다.
 * onCommit(다음 필기, 지금 너비) — 선을 다 긋거나 지우개를 뗄 때 한 번 부른다.
 */
export function PenCanvas({ strokes, onCommit, on, fill = false, base }: {
  strokes: PenStroke[]; onCommit: (next: PenStroke[], boxWidth: number) => void; on: boolean; fill?: boolean; base?: number;
}) {
  const cv = useRef<HTMLCanvasElement>(null);
  const { color, width, tool } = usePenStyle();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const cur = useRef<PenStroke | null>(null);
  const rubbed = useRef<PenStroke[] | null>(null);
  const touches = useRef<Record<number, [number, number]>>({});
  const last = useRef<[number, number] | null>(null);
  const dprRef = useRef(1);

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

  const k = base ? (box.w || base) / base : 1;

  const paint = useCallback((list: PenStroke[]) => {
    const c = cv.current; if (!c || !box.w) return;
    const cx = c.getContext('2d')!; const dpr = dprRef.current;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, box.w, box.h);
    list.forEach(s => strokeLine(cx, s, k));
  }, [box, k]);

  useEffect(() => {
    const c = cv.current; if (!c || !box.w || !box.h) return;
    let dpr = Math.min(window.devicePixelRatio || 1, box.w * box.h > 4e6 ? 1.5 : 2);
    if (box.h * dpr > 32000) dpr = 32000 / box.h;
    dprRef.current = dpr;
    c.style.width = `${box.w}px`; c.style.height = `${box.h}px`;
    c.width = Math.round(box.w * dpr); c.height = Math.round(box.h * dpr);
    paint(rubbed.current || (cur.current ? [...strokes, cur.current] : strokes));
  }, [strokes, box, paint]);

  /* 펜이 켜져 있어도 마우스 휠로 아래 내용이 스크롤되게 */
  useEffect(() => {
    const c = cv.current; if (!c || !on || fill) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); scrollUnder(c, e.clientX, e.clientY, e.deltaX, e.deltaY); };
    c.addEventListener('wheel', wheel, { passive: false });
    return () => c.removeEventListener('wheel', wheel);
  }, [on, fill]);

  /* 펜을 끄면 그리던 선과 터치 상태를 정리 */
  useEffect(() => { if (!on) { cur.current = null; rubbed.current = null; touches.current = {}; last.current = null; } }, [on]);

  const pt = (e: React.PointerEvent): [number, number] => {
    const r = cv.current!.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) / k * 10) / 10, Math.round((e.clientY - r.top) / k * 10) / 10];
  };
  const avg = (): [number, number] => {
    const v = Object.values(touches.current);
    return [v.reduce((a, t) => a + t[0], 0) / v.length, v.reduce((a, t) => a + t[1], 0) / v.length];
  };
  const eraseLast = useRef<[number, number] | null>(null);
  const eraseAt = (p: [number, number]) => {
    const from = rubbed.current && eraseLast.current ? eraseLast.current : p;
    eraseLast.current = p;
    const src = rubbed.current || strokes, next = rub(src, from, p, 12 / k);
    rubbed.current = next;
    if (next.length !== src.length) paint(next);
  };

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
    if (tool === 'erase') { eraseAt(pt(e)); return; }
    cur.current = { c: color, w: tool === 'mark' ? width * 4 + 6 : width, mark: tool === 'mark', p: pt(e) };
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
    const p = pt(e), lx = s.p[s.p.length - 2], ly = s.p[s.p.length - 1];
    if (Math.hypot(p[0] - lx, p[1] - ly) < 0.8) return;
    s.p.push(p[0], p[1]);
    if (s.mark) { paint([...strokes, s]); return; } // 반투명은 겹치면 진해지므로 통째로 다시 그림
    const cx = cv.current!.getContext('2d')!; const dpr = dprRef.current;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.globalAlpha = 1;
    cx.strokeStyle = s.c; cx.lineWidth = s.w * k; cx.lineCap = 'round'; cx.lineJoin = 'round';
    cx.beginPath(); cx.moveTo(lx * k, ly * k); cx.lineTo(p[0] * k, p[1] * k); cx.stroke();
  };
  const up = (e: React.PointerEvent<HTMLCanvasElement>) => {
    delete touches.current[e.pointerId];
    if (Object.keys(touches.current).length < 2) last.current = null;
    const s = cur.current, r = rubbed.current;
    cur.current = null; rubbed.current = null;
    if (s) onCommit([...strokes, s], box.w);
    else if (r && r.length !== strokes.length) onCommit(r, box.w);
  };

  return <canvas ref={cv} className={`pt-ink${fill ? ' pt-fill' : ''}${on ? ` pt-on pt-${tool}` : ''}`} aria-hidden="true"
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />;
}

/* ===== 이 컴퓨터에 저장 (localStorage) ===== */
export const loadInk = (key: string): Record<string, PenPage> => { try { return JSON.parse(localStorage.getItem(key) || '') || {}; } catch { return {}; } };
export const saveInk = (key: string, all: Record<string, PenPage>) => {
  try { if (Object.keys(all).length) localStorage.setItem(key, JSON.stringify(all)); else localStorage.removeItem(key); }
  catch { /* 저장 공간이 가득 차면 이번 화면에서만 유지 */ }
};

/**
 * 시험 화면용 펜: 화면 전체 캔버스 + 오른쪽 아래 버튼 + 펜 창.
 * 필기는 storageKey(시험 하나) 안에 pageKey(화면 하나)별로 이 컴퓨터에 저장되고, 그 화면으로 돌아오면 다시 보인다.
 */
export function PenTool({ storageKey, pageKey }: { storageKey: string; pageKey: string }) {
  const [panel, setPanel] = useState(false);
  const [on, setOn] = useState(false);
  const [all, setAll] = useState<Record<string, PenPage>>(() => loadInk(storageKey));
  const loaded = useRef(storageKey);
  useEffect(() => { if (loaded.current !== storageKey) { loaded.current = storageKey; setAll(loadInk(storageKey)); } }, [storageKey]);
  useEffect(() => { if (loaded.current === storageKey) saveInk(storageKey, all); }, [storageKey, all]);

  const page = all[pageKey];
  const strokes = page?.strokes || [];
  const save = useCallback((next: PenStroke[], width?: number) => setAll(a => {
    const n = { ...a };
    if (next.length) n[pageKey] = { width: a[pageKey]?.width || width || window.innerWidth, strokes: next }; else delete n[pageKey];
    return n;
  }), [pageKey]);
  const { commit, undo, canUndo } = useInkHistory(strokes, save, `${storageKey}|${pageKey}`);

  return createPortal(
    <>
      <PenCanvas strokes={strokes} base={page?.width} on={on} onCommit={commit} />
      <PenFab pressed={panel} live={on && !panel} onClick={() => setPanel(p => !p)} />
      {panel && <PenPanel on={on} onToggle={() => { const next = !on; setOn(next); if (next) setPanel(false); }}
        onUndo={undo} canUndo={canUndo} onClear={() => { if (strokes.length) commit([]); }} onClose={() => setPanel(false)} />}
    </>,
    document.body,
  );
}
