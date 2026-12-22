import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { PenCanvas, PenPanel, useInkHistory, type PenStroke } from '../pen/PenTool';

export interface Stroke { c: string; w: number; mark: boolean; p: number[] }
export interface InkPage { width: number; strokes: Stroke[] }

/*
 * 펜 켜짐 상태 — 문제마다 InkLayer 를 새로 그리므로 밖에 둔다.
 * 마지막 InkLayer 가 사라지면(복습 화면을 닫으면) 끈다.
 */
let live = false, mounted = 0;
const subs = new Set<() => void>();
const setLive = (v: boolean) => { live = v; subs.forEach(f => f()); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
/** 복습 화면의 펜 버튼에 빨간 테두리를 그릴 때 쓴다 */
export const usePenLive = () => useSyncExternalStore(subscribe, () => live);

/**
 * 문제판 위에 그리는 필기 — 시험 화면과 같은 펜(펜 · 형광펜 · 지우개 · 되돌리기).
 * open 이면 "펜" 창을 띄우고, 창에서 켜면 창이 닫히며 바로 쓸 수 있다.
 * 좌표는 그릴 때의 판 너비를 기준으로 저장하고, 창 크기가 바뀌면 그 비율만큼 늘이거나 줄여 보여 준다.
 * 저장은 부르는 쪽(onChange)이 이 컴퓨터(localStorage)에 한다.
 */
export function InkLayer({ page, onChange, open, onClose }: {
  page?: InkPage;
  onChange: (page: InkPage | undefined) => void;
  open: boolean;
  onClose: () => void;
}) {
  const on = usePenLive();
  useEffect(() => {
    mounted++;
    return () => { mounted--; setTimeout(() => { if (!mounted) setLive(false); }, 0); };
  }, []);

  const strokes = page?.strokes || [];
  const pageWidth = page?.width;
  /* 처음 그릴 때의 판 너비를 기준으로 저장한다 */
  const save = useCallback((next: PenStroke[], width?: number) => onChange(next.length
    ? { width: pageWidth || width || 1, strokes: next.map(s => ({ ...s, mark: !!s.mark })) }
    : undefined), [onChange, pageWidth]);
  const { commit, undo, canUndo } = useInkHistory(strokes, save);

  return (
    <>
      <PenCanvas fill strokes={strokes} base={pageWidth} on={on} onCommit={commit} />
      {open && <PenPanel on={on} onToggle={() => { const next = !on; setLive(next); if (next) onClose(); }}
        onUndo={undo} canUndo={canUndo} onClear={() => { if (strokes.length) commit([]); }} onClose={onClose} />}
    </>
  );
}
