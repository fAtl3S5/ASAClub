import { useLayoutEffect, useMemo, useState, type RefObject } from 'react';

/**
 * Shared 2.5D board geometry for chess and checkers.
 *
 * The board is a flat 8x8 plane tilted away from the viewer (rotateX) with a perspective camera centred on it.
 * Nothing is rendered with CSS 3D: every square, hit area and piece position comes from the same projection,
 * so taps always land on the square that is drawn (no 3D hit-testing quirks, one cheap flat layer per board).
 *
 * All coordinates are normalised to the container width (container width = 1, the container is square).
 * The tilt adapts to the width: it is the strongest tilt that keeps the farthest row at least `minSq` CSS px
 * wide and tall, so at 320px the board is flat (40px squares) and it leans further back on wider screens.
 */
export interface BoardGeo {
  C: number; theta: number; sin: number; cos: number; d: number;
  S: number; rim: number; cx: number; cy: number; slab: number; height: number;
}

const DIST = 2.4;          // camera distance, in container widths
const MAX_TILT = 24;       // degrees

export function makeGeo(C: number, minSq = 40): BoardGeo {
  const width = Math.max(240, C || 360);
  const rimPx = Math.max(0, Math.min(12, (width - 320) / 4));
  const A = 1 - (2 * rimPx) / width - (rimPx ? 0.004 : 0);
  let theta = 0, S = A;
  for (let t = MAX_TILT; t >= 0; t -= 0.5) {
    const sin = Math.sin((t * Math.PI) / 180), cos = Math.cos((t * Math.PI) / 180);
    const s = (A * DIST) / (DIST + (A * sin) / 2);
    const far = DIST / (DIST + (s * sin) / 2);
    const v0 = -s / 2, v1 = -s / 2 + s / 8;
    const tall = (v1 * cos * DIST / (DIST - v1 * sin) - v0 * cos * DIST / (DIST - v0 * sin)) * width;
    const sq = (width * s / 8) * far;
    if (sq >= minSq - 0.01 && tall >= minSq - 0.01) { theta = t; S = s; break; }
    if (t === 0) { theta = 0; S = A; }
  }
  const sin = Math.sin((theta * Math.PI) / 180), cos = Math.cos((theta * Math.PI) / 180);
  const rim = rimPx / width / S;                         // rim in board units (fraction of the board side)
  const slab = (0.03 + 0.06 * (theta / MAX_TILT)) * S;   // visible thickness of the board's front face
  const g: BoardGeo = { C: width, theta, sin, cos, d: DIST, S, rim, cx: 0.5, cy: 0, slab, height: 1 };
  const far = project(g, 0.5, -g.rim);
  const farSq = (S / 8) * (DIST / (DIST + (S * sin) / 2));
  const headroom = farSq * 0.5;                          // the back rank's pieces stand above the board edge
  g.cy = headroom - far.y;
  const near = project(g, 0.5, 1 + g.rim);
  g.height = near.y + slab + 0.035;
  return g;
}

/** Board point (p, q) in [0..1] (p: left → right, q: far → near) → container point and perspective scale. */
export function project(g: BoardGeo, p: number, q: number): { x: number; y: number; s: number } {
  const u = (p - 0.5) * g.S, v = (q - 0.5) * g.S;
  const s = g.d / (g.d - v * g.sin);
  return { x: g.cx + u * s, y: g.cy + v * g.cos * s, s };
}

export type Pt = { x: number; y: number };

/** Projected quad of display cell (col, row), clockwise from the far-left corner. */
export function cellQuad(g: BoardGeo, col: number, row: number, inset = 0): Pt[] {
  const a = (col + inset) / 8, b = (col + 1 - inset) / 8, c = (row + inset) / 8, e = (row + 1 - inset) / 8;
  return [project(g, a, c), project(g, b, c), project(g, b, e), project(g, a, e)];
}

/** Absolute box (in % of the container) plus a clip-path polygon (in % of the box) for one cell's hit area. */
export function cellBox(g: BoardGeo, col: number, row: number) {
  const q = cellQuad(g, col, row);
  const minX = Math.min(...q.map(p => p.x)), maxX = Math.max(...q.map(p => p.x));
  const minY = Math.min(...q.map(p => p.y)), maxY = Math.max(...q.map(p => p.y));
  const w = maxX - minX, h = maxY - minY;
  const centre = project(g, (col + 0.5) / 8, (row + 0.5) / 8);
  return {
    style: { left: `${minX * 100}%`, top: `${minY * 100}%`, width: `${w * 100}%`, height: `${h * 100}%`,
      clipPath: `polygon(${q.map(p => `${(((p.x - minX) / w) * 100).toFixed(2)}% ${(((p.y - minY) / h) * 100).toFixed(2)}%`).join(', ')})` },
    centre: { x: ((centre.x - minX) / w) * 100, y: ((centre.y - minY) / h) * 100 },
  };
}

export const poly = (pts: Pt[], k = 1000) => pts.map(p => `${(p.x * k).toFixed(1)},${(p.y * k).toFixed(1)}`).join(' ');

/** Where a piece standing on display cell (col, row) goes, in CSS px: bottom-centre anchor and scale. */
export function pieceSpot(g: BoardGeo, col: number, row: number, base = 0.72) {
  const p = project(g, (col + 0.5) / 8, (row + base) / 8);
  return { x: p.x * g.C, y: p.y * g.C, s: p.s, cell: (g.S * g.C) / 8 };
}

/** Measure a container's width and keep the geometry in sync with it. */
export function useBoardGeo(ref: RefObject<HTMLElement | null>, minSq = 40): BoardGeo {
  const [width, setWidth] = useState(() => Math.min(480, typeof window === 'undefined' ? 360 : window.innerWidth));
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => { const w = Math.round(el.getBoundingClientRect().width); if (w) setWidth(w); };
    measure();
    if (typeof ResizeObserver === 'undefined') { window.addEventListener('resize', measure); return () => window.removeEventListener('resize', measure); }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return useMemo(() => makeGeo(width, minSq), [width, minSq]);
}
