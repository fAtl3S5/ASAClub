import type { Play } from './league';

export type Point = [number, number];
const bounded = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
const direction = (event?: Play) => (!event || event.home ? 1 : -1);
export const translate = ([x, y]: Point) => 'translate(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px)';

export const slot = (p: Play, action: 'from' | 'to') => (p.extraMove === action ? 6 : p[action]);
export function puckEnd(p?: Play): Point {
  if (!p) return [300, 145];
  const side = direction(p);
  if (p.shot)
    return [
      300 + side * (p.goal ? 264 : 245),
      145 + (p.goal ? (p.tick % 2 ? -15 : 15) : Math.sin(p.tick * 0.71) * 12),
    ];
  return blade(layout(p), side, slot(p, 'to'));
}

export function blade(spots: Point[][], side: number, i: number): Point {
  const [x, y] = spots[side === 1 ? 0 : 1][i];
  return [x + side * 20, y + side * 10];
}

// The crease and shooter are fixed points. Move supporting skaters away from
// an occupied lane so a long-range shot can't put two uniforms on top of one another.
export function layout(p?: Play) {
  const t = p?.tick || 0,
    dir = direction(p);
  const spots: Point[][] = [[], []];
  const used: Point[] = [];
  for (const [team, side] of [1, -1].entries()) {
    const g: Point = [300 - side * 245, 145 + Math.sin(t * 0.71) * 12];
    spots[team][5] = g;
    if (team || !p?.empty) used.push(g);
  }
  const ordered = Array.from({ length: 10 }, (_, n) => n);
  if (p?.empty) ordered.push(10);
  if (p?.shot) {
    const first = p.extraMove === 'to' ? 10 : (p.home ? 0 : 5) + p.to;
    ordered.unshift(...ordered.splice(first, 1));
  }
  for (const n of ordered) {
    const team = n >= 5 && n < 10 ? 1 : 0,
      i = n === 10 ? 6 : n % 5,
      side = team === 0 ? 1 : -1;
    const front = i < 3;
    let x = 0,
      y = 0;
    if (!p) {
      x = 300 - side * [72, 24, 72, 138, 138][i];
      y = [72, 145, 218, 101, 189][i];
    } else if (p.shot && side === dir && slot(p, 'to') === i && p.x != null && p.y != null) {
      x = 300 + p.x * 2.7;
      y = 145 + p.y * 2.45;
    } else if (i === 6) {
      x = dir === 1 ? 446 : 238;
      y = 145;
    } else {
      const push = p.shot ? 137 : 55;
      x = 300 + dir * push + side * (front ? 34 : -84) + 22 * Math.sin(t * 0.44 + i * 1.34 + side);
      y = 145 + (front ? (i - 1) * 75 : i === 3 ? -51 : 51) + Math.cos(t * 0.62 + side * 2 + i) * 25;
    }
    let best: Point = [x, y];
    for (let j = 0; j < 64; j++) {
      const radius = 10 * Math.sqrt(j),
        angle = j * 2.4;
      best = [bounded(x + Math.cos(angle) * radius, 53, 547), bounded(y + Math.sin(angle) * radius, 29, 261)];
      if (used.every(([u, v]) => Math.hypot(u - best[0], v - best[1]) >= 34)) break;
    }
    spots[team][i] = best;
    if (i !== 4 || p?.advantage !== -side) used.push(best);
  }
  return spots;
}

export function glide(prev: Point, dest: Point, curve: number, duration: number) {
  const [x, y] = prev,
    dx = dest[0] - x,
    dy = dest[1] - y;
  const r = Math.max(1, Math.hypot(dx, dy));
  const bend = Math.min(16, r * 0.13) * curve;
  const mid: Point = [x + dx * 0.56 - (bend * dy) / r, bounded(y + dy * 0.56 + (bend * dx) / r, 25, 265)];
  return {
    '--old': translate(prev),
    '--arc': translate(mid),
    '--new': translate(dest),
    animationDuration: duration + 'ms',
  };
}
