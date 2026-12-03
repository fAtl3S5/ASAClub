import { memo, useId } from 'react';
import { BoardGeo, cellQuad, poly, project } from './board3d';

/**
 * The static board: soft floor shadow, thick front face, bevelled rim, 64 lit squares, an inlay line and a glossy sheen.
 * One SVG, re-rendered only when the geometry changes. Colours come from CSS custom properties on the parent
 * (--b3-light, --b3-dark, --b3-rim, --b3-rim-hi, --b3-slab, --b3-slab-lo, --b3-inlay), so chess and checkers share it.
 */
function Board3DArt({ geo, playable }: { geo: BoardGeo; playable?: (col: number, row: number) => boolean }) {
  const id = useId().replace(/:/g, '');
  const r = geo.rim;
  const outer = [project(geo, -r, -r), project(geo, 1 + r, -r), project(geo, 1 + r, 1 + r), project(geo, -r, 1 + r)];
  const inner = [project(geo, 0, 0), project(geo, 1, 0), project(geo, 1, 1), project(geo, 0, 1)];
  const nl = outer[3], nr = outer[2];
  const t = geo.slab;
  const shrink = 1 - t * 0.35;
  const slab = [nl, nr, { x: 0.5 + (nr.x - 0.5) * shrink, y: nr.y + t }, { x: 0.5 + (nl.x - 0.5) * shrink, y: nl.y + t }];
  const H = Math.ceil(geo.height * 1000) + 20;
  const cells = [];
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const light = (row + col) % 2 === 0;
    cells.push(<polygon key={row * 8 + col} className={light ? 'b3-light' : 'b3-dark'} data-play={playable?.(col, row) || undefined}
      points={poly(cellQuad(geo, col, row))} />);
  }
  const floorY = (nl.y + t) * 1000;
  return <svg className="b3-art" viewBox={`0 0 1000 ${H}`} preserveAspectRatio="xMidYMin meet" aria-hidden="true" focusable="false"
    style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: `${(H / 1000) * 100}%`, overflow: 'visible', pointerEvents: 'none' }}>
    <defs>
      <radialGradient id={`${id}f`} cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="#000" stopOpacity=".65" /><stop offset=".6" stopColor="#000" stopOpacity=".28" /><stop offset="1" stopColor="#000" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: 'var(--b3-slab)' }} /><stop offset="1" style={{ stopColor: 'var(--b3-slab-lo)' }} />
      </linearGradient>
      <linearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: 'var(--b3-rim-hi)' }} /><stop offset="1" style={{ stopColor: 'var(--b3-rim)' }} />
      </linearGradient>
      <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity=".26" /><stop offset=".34" stopColor="#fff" stopOpacity=".06" />
        <stop offset=".5" stopColor="#fff" stopOpacity=".12" /><stop offset=".56" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity=".22" />
      </linearGradient>
    </defs>
    <ellipse cx="500" cy={floorY - 6} rx={(nr.x - nl.x) * 560} ry={28 + t * 600} fill={`url(#${id}f)`} />
    <polygon points={poly(slab)} fill={`url(#${id}s)`} />
    <polyline points={poly([slab[3], slab[2]])} fill="none" stroke="#000" strokeOpacity=".5" strokeWidth="3" />
    <polyline points={poly([{ x: nl.x, y: nl.y + 2 / 1000 }, { x: nr.x, y: nr.y + 2 / 1000 }])} fill="none" style={{ stroke: 'var(--b3-inlay)' }} strokeOpacity=".55" strokeWidth="1.6" />
    <polygon points={poly(outer)} fill={`url(#${id}r)`} />
    <polyline points={poly([outer[3], outer[2]])} fill="none" style={{ stroke: 'var(--b3-rim-hi)' }} strokeWidth="2.5" strokeOpacity=".9" />
    <g>{cells}</g>
    <polygon points={poly(inner)} fill={`url(#${id}g)`} pointerEvents="none" />
    <polygon className="b3-inlay" points={poly(inner)} fill="none" strokeWidth={r ? 2.4 : 0} />
  </svg>;
}

export default memo(Board3DArt);
