import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Eraser, Hand, Highlighter, Pen, Redo2, Trash2, Undo2, X } from 'lucide-react';

export interface Stroke { c: string; w: number; mark: boolean; p: number[] }
export interface InkPage { width: number; strokes: Stroke[] }
type Tool = 'none' | 'pen' | 'mark' | 'erase';

const COLORS: [string, string][] = [['#d32f2f', '빨강'], ['#1d6fd1', '파랑'], ['var(--ink)', '글자색'], ['#f2b705', '노랑']];
const WIDTHS: [number, string][] = [[2, '가늘게'], [4, '보통 굵기'], [8, '굵게']];

const toPath = (p: number[]) => {
  let d = `M${p[0]} ${p[1]}`;
  if (p.length === 2) return d + 'l.1 0';
  for (let i = 2; i < p.length - 2; i += 2) d += `Q${p[i]} ${p[i + 1]} ${(p[i] + p[i + 2]) / 2} ${(p[i + 1] + p[i + 3]) / 2}`;
  return d + `L${p[p.length - 2]} ${p[p.length - 1]}`;
};

/**
 * 문제판 위에 그리는 필기. 좌표는 그릴 때의 판 너비를 기준으로 저장하고,
 * 창 크기가 바뀌면 그 비율만큼 늘이거나 줄여 보여 준다.
 */
export function InkLayer({ page, onChange, open, onClose }: {
  page?: InkPage;
  onChange: (page: InkPage | undefined) => void;
  open: boolean;
  onClose: () => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState(COLORS[0][0]);
  const [width, setWidth] = useState(4);
  const [live, setLive] = useState<Stroke | null>(null);
  const [rubbed, setRubbed] = useState<Stroke[] | null>(null);
  const [past, setPast] = useState<Stroke[][]>([]);
  const [future, setFuture] = useState<Stroke[][]>([]);
  const [now, setNow] = useState(0);

  useLayoutEffect(() => {
    const el = svg.current?.parentElement;
    if (!el) return;
    const read = () => setNow(el.clientWidth);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const strokes = page?.strokes || [];
  const base = page?.width || now || 1;
  const scale = (now || base) / base;
  const save = (next: Stroke[]) => onChange(next.length ? { width: base, strokes: next } : undefined);
  const commit = (next: Stroke[]) => { setPast(h => [...h, strokes]); setFuture([]); save(next); };
  const undo = () => { if (!past.length) return; setFuture(f => [...f, strokes]); save(past[past.length - 1]); setPast(h => h.slice(0, -1)); };
  const redo = () => { if (!future.length) return; setPast(h => [...h, strokes]); save(future[future.length - 1]); setFuture(f => f.slice(0, -1)); };

  useEffect(() => { if (open) setTool('pen'); }, [open]);

  const at = (e: React.PointerEvent): [number, number] => {
    const r = svg.current!.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) / scale * 10) / 10, Math.round((e.clientY - r.top) / scale * 10) / 10];
  };
  const rub = (list: Stroke[], [x, y]: [number, number]) => list.filter(s => {
    for (let i = 0; i < s.p.length; i += 2) if (Math.hypot(s.p[i] - x, s.p[i + 1] - y) < 12 + s.w / 2) return false;
    return true;
  });
  const down = (e: React.PointerEvent) => {
    if (tool === 'none' || e.button) return;
    e.preventDefault();
    svg.current!.setPointerCapture(e.pointerId);
    if (tool === 'erase') setRubbed(rub(strokes, at(e)));
    else setLive({ c: color, w: tool === 'mark' ? width * 4 + 6 : width, mark: tool === 'mark', p: at(e) });
  };
  const move = (e: React.PointerEvent) => {
    const [x, y] = at(e);
    if (rubbed) setRubbed(rub(rubbed, [x, y]));
    else if (live) setLive(s => (s && Math.hypot(x - s.p[s.p.length - 2], y - s.p[s.p.length - 1]) > 1.5 ? { ...s, p: [...s.p, x, y] } : s));
  };
  const up = () => {
    if (rubbed) { if (rubbed.length !== strokes.length) commit(rubbed); setRubbed(null); }
    else if (live) { commit([...strokes, live]); setLive(null); }
  };

  const drawing = open && tool !== 'none';
  const toolBtn = (t: Tool, label: string, Icon: typeof Pen) => (
    <button type="button" aria-pressed={tool === t} title={label} aria-label={label} onClick={() => setTool(t)}><Icon size={18} /></button>
  );
  return (
    <>
      <svg ref={svg} className="tr-ink" aria-hidden="true" data-on={drawing || undefined}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <g transform={`scale(${scale})`}>
          {[...(rubbed || strokes), ...(live ? [live] : [])].map((s, i) => (
            <path key={i} d={toPath(s.p)} fill="none" style={{ stroke: s.c }} strokeWidth={s.w} strokeLinecap="round" strokeLinejoin="round" opacity={s.mark ? 0.35 : 1} />
          ))}
        </g>
      </svg>
      {open && (
        <div className="tr-penbar" role="toolbar" aria-label="펜 도구">
          <div>{toolBtn('none', '선택', Hand)}{toolBtn('pen', '펜', Pen)}{toolBtn('mark', '형광펜', Highlighter)}{toolBtn('erase', '지우개', Eraser)}</div>
          <div>
            {COLORS.map(([c, l]) => (
              <button key={c} type="button" className="tr-color" style={{ ['--c' as string]: c }} aria-pressed={color === c} aria-label={l} title={l}
                onClick={() => { setColor(c); if (tool === 'none' || tool === 'erase') setTool('pen'); }} />
            ))}
            {WIDTHS.map(([w, l]) => (
              <button key={w} type="button" className="tr-width" style={{ ['--w' as string]: `${w + 2}px` }} aria-pressed={width === w} aria-label={l} title={l} onClick={() => setWidth(w)} />
            ))}
          </div>
          <div>
            <button type="button" title="되돌리기" aria-label="되돌리기" disabled={!past.length} onClick={undo}><Undo2 size={18} /></button>
            <button type="button" title="다시 하기" aria-label="다시 하기" disabled={!future.length} onClick={redo}><Redo2 size={18} /></button>
            <button type="button" title="이 문제 필기 모두 지우기" aria-label="이 문제 필기 모두 지우기" disabled={!strokes.length} onClick={() => commit([])}><Trash2 size={18} /></button>
            <button type="button" title="펜 닫기" aria-label="펜 닫기" onClick={onClose}><X size={18} /></button>
          </div>
        </div>
      )}
    </>
  );
}
