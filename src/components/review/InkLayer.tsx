import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PenBar, PenCanvas, useInkHistory, usePenHost, usePenStyle, type PenPage, type PenStroke } from '../pen/PenTool';
import { TextHighlighter } from '../pen/TextHighlighter';

export type InkPage = PenPage;
const NONE: PenStroke[] = [];
const boardOf = (cv: HTMLCanvasElement) => cv.parentElement;

/** 필기 기능이 켜져 있는지 — 복습 화면의 펜 버튼에 빨간 테두리를 그릴 때 쓴다 */
export const usePenLive = () => usePenStyle().tool !== 'none';

/**
 * 문제판 위에 그리는 필기 — 시험 화면과 같은 펜. open 이면 펜 버튼 왼쪽에 도구막대를 띄운다.
 * 저장은 부르는 쪽(onChange)이 이 컴퓨터(localStorage)에 한다.
 */
export function InkLayer({ page, onChange, open, onClose }: {
  page?: InkPage;
  onChange: (page: InkPage | undefined) => void;
  open: boolean;
  onClose: () => void;
}) {
  usePenHost(open);
  const mark = useRef<HTMLSpanElement>(null);
  const getBoard = useCallback(() => mark.current?.parentElement || null, []);
  const strokes = page?.strokes || NONE;
  const patch = (p: Partial<InkPage>, width?: number) => {
    const next = { width: page?.width || width || 1, strokes, hl: page?.hl, ...p };
    onChange(next.strokes.length || next.hl?.length ? next : undefined);
  };
  const { commit, undo, redo, canUndo, canRedo } = useInkHistory(strokes, (next, width) => patch({ strokes: next }, width));

  return (
    <>
      <span ref={mark} hidden />
      <PenCanvas fill strokes={strokes} base={page?.width} getRoot={boardOf} onCommit={commit} />
      <TextHighlighter marks={page?.hl} getRoot={getBoard} onChange={hl => patch({ hl })} />
      {open && <BesidePenButton>
        <PenBar onClose={onClose} onUndo={undo} onRedo={redo} canUndo={canUndo} canRedo={canRedo}
          onClear={() => { if (strokes.length) commit([]); }} onClearHl={() => patch({ hl: undefined })} />
      </BesidePenButton>}
    </>
  );
}

/** 오른쪽 펜 위젯 바로 왼쪽에 붙인다 (휴대폰에서는 위쪽) */
function BesidePenButton({ children }: { children: React.ReactNode }) {
  const [pos, setPos] = useState<{ right: number; bottom: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const place = () => {
      const btn = [...document.querySelectorAll<HTMLElement>('.review-widget-card[aria-pressed="true"]')].find(b => b.textContent?.trim() === '펜');
      const r = btn?.getBoundingClientRect(), h = box.current?.offsetHeight || 290;
      if (!r?.width) { setPos({ right: 14, bottom: 90 }); return; }
      /* 휴대폰: 버튼이 아래에 가로로 있으면 그 위 오른쪽 끝에 (옵션 창이 화면 밖으로 나가지 않게) */
      if (r.left < 300) { setPos({ right: 12, bottom: window.innerHeight - r.top + 8 }); return; }
      setPos({ right: window.innerWidth - r.left + 8, bottom: Math.max(8, Math.min(window.innerHeight - h - 8, window.innerHeight - r.bottom)) });
    };
    place();
    const raf = requestAnimationFrame(place);
    window.addEventListener('resize', place);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', place); };
  }, []);
  return createPortal(<div ref={box} className="pt-scope pt-beside" style={pos || { right: 14, bottom: 90 }}>{children}</div>, document.body);
}
