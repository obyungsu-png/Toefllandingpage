/**
 * 펜(필기) — 자료방 보조자료 HTML 의 펜을 그대로 옮겼다.
 * 오른쪽 아래 ✏️ 펜 버튼 → "펜" 창(켜기/끄기 · 색 3 · 굵기 3 · 필기 모두 지우기).
 * 켜면 창이 닫히고 바로 쓸 수 있으며, 켜져 있는 동안 펜 버튼에 빨간 테두리가 보인다.
 * 꺼져 있으면 캔버스가 클릭을 막지 않는다. 터치는 두 손가락으로 스크롤.
 */
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import './penTool.css';

/** p 는 [x0, y0, x1, y1, …] 평평한 좌표 */
export interface PenStroke { c: string; w: number; mark?: boolean; p: number[] }

export const PEN_COLORS: [string, string][] = [['#111111', '검정'], ['#1565C0', '파랑'], ['#D32F2F', '빨강']];
export const PEN_WIDTHS: [number, string][] = [[2, '가늘게'], [4, '보통'], [8, '굵게']];

/* 색 · 굵기는 문제를 넘겨도 그대로 (보조자료에서 한 페이지 안에서 유지되는 것과 같게) */
let style = { color: '#D32F2F', width: 4 };
const subs = new Set<() => void>();
export const penStyle = {
  get: () => style,
  set(p: Partial<typeof style>) { style = { ...style, ...p }; subs.forEach(f => f()); },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};
export const usePenStyle = () => useSyncExternalStore(penStyle.subscribe, penStyle.get);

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

export function PenPanel({ on, onToggle, onClear, onClose }: { on: boolean; onToggle: () => void; onClear: () => void; onClose: () => void }) {
  const { color, width } = usePenStyle();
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
            <div className="pt-trow"><span className="pt-tl">색</span>
              {PEN_COLORS.map(([c, n]) => (
                <button key={c} type="button" className={`pt-sw2${color === c ? ' sel' : ''}`} aria-pressed={color === c} onClick={() => penStyle.set({ color: c })}><i className="dot" style={{ background: c }} />{n}</button>
              ))}
            </div>
            <div className="pt-trow"><span className="pt-tl">굵기</span>
              {PEN_WIDTHS.map(([w, n]) => (
                <button key={w} type="button" className={`pt-sw2${width === w ? ' sel' : ''}`} aria-pressed={width === w} onClick={() => penStyle.set({ width: w })}><i className="bar" style={{ height: w }} />{n}</button>
              ))}
            </div>
            <footer>
              <span>{on ? '켜져 있는 동안 펜 버튼에 빨간 테두리가 보입니다.' : '켜면 창이 닫히고 바로 쓸 수 있습니다. (두 손가락 스크롤)'}</span>
              <button type="button" className="pt-linkbtn" onClick={onClear}>필기 모두 지우기</button>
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

/**
 * fill=false: 화면 전체에 고정된 캔버스(좌표 = 화면 좌표).
 * fill=true: 부모 상자를 꽉 채우는 캔버스. 좌표는 base(그릴 때의 너비) 기준이고 너비가 바뀌면 그 비율로 늘이거나 줄인다.
 */
export function PenCanvas({ strokes, onAdd, on, fill = false, base }: {
  strokes: PenStroke[]; onAdd: (s: PenStroke, boxWidth: number) => void; on: boolean; fill?: boolean; base?: number;
}) {
  const cv = useRef<HTMLCanvasElement>(null);
  const { color, width } = usePenStyle();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const cur = useRef<PenStroke | null>(null);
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

  const k = fill && base ? (box.w || base) / base : 1;

  useEffect(() => {
    const c = cv.current; if (!c || !box.w || !box.h) return;
    let dpr = Math.min(window.devicePixelRatio || 1, box.w * box.h > 4e6 ? 1.5 : 2);
    if (box.h * dpr > 32000) dpr = 32000 / box.h;
    dprRef.current = dpr;
    c.style.width = `${box.w}px`; c.style.height = `${box.h}px`;
    c.width = Math.round(box.w * dpr); c.height = Math.round(box.h * dpr);
    const cx = c.getContext('2d')!;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, box.w, box.h);
    strokes.forEach(s => strokeLine(cx, s, k));
    if (cur.current) strokeLine(cx, cur.current, k);
  }, [strokes, box, k]);

  /* 펜이 켜져 있어도 마우스 휠로 아래 내용이 스크롤되게 */
  useEffect(() => {
    const c = cv.current; if (!c || !on || fill) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); scrollUnder(c, e.clientX, e.clientY, e.deltaX, e.deltaY); };
    c.addEventListener('wheel', wheel, { passive: false });
    return () => c.removeEventListener('wheel', wheel);
  }, [on, fill]);

  /* 펜을 끄면 그리던 선과 터치 상태를 정리 */
  useEffect(() => { if (!on) { cur.current = null; touches.current = {}; last.current = null; } }, [on]);

  const pt = (e: React.PointerEvent): [number, number] => {
    const r = cv.current!.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) / k * 10) / 10, Math.round((e.clientY - r.top) / k * 10) / 10];
  };
  const avg = (): [number, number] => {
    const v = Object.values(touches.current);
    return [v.reduce((a, t) => a + t[0], 0) / v.length, v.reduce((a, t) => a + t[1], 0) / v.length];
  };
  const redraw = () => {
    const c = cv.current; if (!c) return;
    const cx = c.getContext('2d')!; const dpr = dprRef.current;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, box.w, box.h);
    strokes.forEach(s => strokeLine(cx, s, k));
  };

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!on) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch') {
      touches.current[e.pointerId] = [e.clientX, e.clientY];
      if (Object.keys(touches.current).length >= 2) { if (cur.current) { cur.current = null; redraw(); } last.current = avg(); return; }
    }
    cur.current = { c: color, w: width, p: pt(e) };
    const cx = cv.current!.getContext('2d')!; const dpr = dprRef.current;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); strokeLine(cx, cur.current, k);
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
    const s = cur.current; if (!s) return;
    const p = pt(e), lx = s.p[s.p.length - 2], ly = s.p[s.p.length - 1];
    s.p.push(p[0], p[1]);
    const cx = cv.current!.getContext('2d')!; const dpr = dprRef.current;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.globalAlpha = 1;
    cx.strokeStyle = s.c; cx.lineWidth = s.w * k; cx.lineCap = 'round'; cx.lineJoin = 'round';
    cx.beginPath(); cx.moveTo(lx * k, ly * k); cx.lineTo(p[0] * k, p[1] * k); cx.stroke();
  };
  const up = (e: React.PointerEvent<HTMLCanvasElement>) => {
    delete touches.current[e.pointerId];
    if (Object.keys(touches.current).length < 2) last.current = null;
    const s = cur.current; cur.current = null;
    if (s) onAdd(s, box.w);
  };

  return <canvas ref={cv} className={`pt-ink${fill ? ' pt-fill' : ''}${on ? ' pt-on' : ''}`} aria-hidden="true"
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />;
}

/**
 * 시험 화면용 펜: 화면 전체 캔버스 + 오른쪽 아래 버튼 + 펜 창.
 * resetKey 가 바뀌면(다음 문제로 넘어가면) 필기를 지운다. 펜을 켠 상태는 그대로 둔다.
 */
export function PenTool({ resetKey }: { resetKey?: string | number }) {
  const [panel, setPanel] = useState(false);
  const [on, setOn] = useState(false);
  const [strokes, setStrokes] = useState<PenStroke[]>([]);
  useEffect(() => { setStrokes([]); }, [resetKey]);
  return createPortal(
    <>
      <PenCanvas strokes={strokes} on={on} onAdd={s => setStrokes(l => [...l, s])} />
      <PenFab pressed={panel} live={on && !panel} onClick={() => setPanel(p => !p)} />
      {panel && <PenPanel on={on} onToggle={() => { const next = !on; setOn(next); if (next) setPanel(false); }} onClear={() => setStrokes([])} onClose={() => setPanel(false)} />}
    </>,
    document.body,
  );
}
