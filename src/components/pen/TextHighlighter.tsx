import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HL_BG, usePenStyle } from './PenTool';
import { flowOf, hlSupported, markFrom, paintMarks, rangesOf, type TextMark } from './textHighlight';

/** 텍스트 형광펜: 드래그 → '형광펜' 버튼 → 칠하기. 형광펜 도구가 켜져 있을 때 칠한 곳을 누르면 지운다 */
export function TextHighlighter({ marks, getRoot, onChange }: { marks?: TextMark[]; getRoot: () => Element | null; onChange: (m: TextMark[]) => void }) {
  const { tool, hl } = usePenStyle();
  const on = tool === 'hl' && hlSupported;
  const [pop, setPop] = useState<{ x: number; y: number; r: Range } | null>(null);
  const shown = useRef<{ m: TextMark; c: TextMark['c']; ranges: Range[] }[]>([]);
  const ref = useRef({ marks, onChange }); ref.current = { marks, onChange };

  /* 칠하기 — 화면 내용이 바뀌면 다시 찾아 칠한다 */
  useEffect(() => {
    const root = getRoot(); if (!hlSupported || !root || !marks?.length) return;
    let timer = 0;
    const paint = () => { const f = flowOf(root); shown.current = marks.map(m => ({ m, c: m.c, ranges: rangesOf(f, m) })); paintMarks(shown.current); };
    paint();
    const mo = new MutationObserver(() => { clearTimeout(timer); timer = window.setTimeout(paint, 60); });
    mo.observe(root, { subtree: true, childList: true, characterData: true });
    return () => { clearTimeout(timer); mo.disconnect(); shown.current = []; paintMarks([]); };
  }, [marks, getRoot]);

  useEffect(() => {
    if (!on) { setPop(null); return; }
    let timer = 0;
    const check = () => {
      const root = getRoot(), sel = getSelection();
      if (!root || !sel?.rangeCount || sel.isCollapsed) { setPop(null); return; }
      const r = sel.getRangeAt(0);
      if (!root.contains(r.commonAncestorContainer) || !sel.toString().trim()) { setPop(null); return; }
      const b = r.getBoundingClientRect();
      setPop({ x: Math.max(50, Math.min(innerWidth - 50, b.left + b.width / 2)), y: Math.max(8, b.top - 44), r: r.cloneRange() });
    };
    const change = () => { clearTimeout(timer); timer = window.setTimeout(check, 120); };
    const hide = () => setPop(null);
    const click = (e: MouseEvent) => {
      if (!getSelection()?.isCollapsed) return;
      const hit = shown.current.find(x => x.ranges.some(r => [...r.getClientRects()].some(q => e.clientX >= q.left && e.clientX <= q.right && e.clientY >= q.top && e.clientY <= q.bottom)));
      if (!hit || !getRoot()?.contains(e.target as Node)) return;
      e.preventDefault(); e.stopPropagation();
      ref.current.onChange((ref.current.marks || []).filter(m => m !== hit.m));
    };
    document.addEventListener('selectionchange', change); window.addEventListener('scroll', hide, true); document.addEventListener('click', click, true);
    return () => { clearTimeout(timer); document.removeEventListener('selectionchange', change); window.removeEventListener('scroll', hide, true); document.removeEventListener('click', click, true); };
  }, [on, getRoot]);

  if (!on || !pop) return null;
  return createPortal(
    <button type="button" className="pt-scope pt-hlpop" style={{ left: pop.x, top: pop.y }} onPointerDown={e => e.preventDefault()}
      onClick={() => { const root = getRoot(), m = root && markFrom(root, pop.r, hl); if (m) onChange([...(marks || []), m]); setPop(null); getSelection()?.removeAllRanges(); }}>
      <span style={{ background: HL_BG[hl] }} />형광펜
    </button>,
    document.body,
  );
}
