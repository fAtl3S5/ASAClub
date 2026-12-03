import { memo, useId } from 'react';

/**
 * Sculpted Staunton pieces drawn as stacked turned solids (plinth, body, collar, head) seen from slightly above.
 * Each solid is a lathe silhouette with cylinder shading, a curved front edge and a lit top face, so the pieces
 * read as 3D at any size without WebGL. Pearl-white vs obsidian with a cool rim light; kings and queens get a gold collar.
 */
type Pt = [number, number];
const CX = 32, E = 0.3;

function spline(points: Pt[]): string {
  // Catmull-Rom through the points → cubic Béziers
  let d = '';
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i], p1 = points[i], p2 = points[i + 1], p3 = points[i + 2] ?? p2;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  return d;
}

/** A turned solid from radii [r, y] listed bottom → top: silhouette (with curved front bottom) and its top face. */
function solid(pr: Pt[]) {
  const right: Pt[] = pr.map(([r, y]) => [CX + r, y]);
  const left: Pt[] = [...pr].reverse().map(([r, y]) => [CX - r, y]);
  const [rb, yb] = pr[0], [rt, yt] = pr[pr.length - 1];
  const d = `M${CX + rb},${yb}${spline(right)} A${rt},${rt * E} 0 0 0 ${CX - rt},${yt}${spline(left)} A${rb},${rb * E} 0 0 0 ${CX + rb},${yb} Z`;
  return { d, top: { cy: yt, rx: rt, ry: rt * E } };
}

type Part = { kind: 'solid'; pr: Pt[]; face?: boolean; gold?: boolean; hollow?: boolean }
  | { kind: 'ball'; cx?: number; cy: number; r: number }
  | { kind: 'path'; d: string; detail?: string };

const plinth = (r: number): Part => ({ kind: 'solid', pr: [[r, 72], [r, 68], [r - 1.2, 66.6], [r - 2.6, 66]], face: true });

const PIECES: Record<string, Part[]> = {
  p: [plinth(14),
    { kind: 'solid', pr: [[9.5, 66], [7.6, 61], [5.6, 53], [5, 49.5]] },
    { kind: 'solid', pr: [[9, 50.5], [9.2, 48.8], [8.6, 47.6]], face: true },
    { kind: 'ball', cy: 39.5, r: 8.6 }],
  r: [plinth(15.5),
    { kind: 'solid', pr: [[11.2, 66], [9.8, 58], [9.3, 46], [10.4, 40]] },
    { kind: 'solid', pr: [[12.6, 40.5], [12.6, 30]], face: true, hollow: true },
    { kind: 'path', d: 'M20.4,32.6 h4.9 v-6.4 h-4.9 Z M29.5,34 h5 v-6.4 h-5 Z M38.7,32.6 h4.9 v-6.4 h-4.9 Z' }],
  b: [plinth(14.5),
    { kind: 'solid', pr: [[10, 66], [7.4, 58], [5.4, 49], [5.4, 46.5]] },
    { kind: 'solid', pr: [[9.4, 47.6], [9.6, 45.6], [8.8, 44.6]], face: true },
    { kind: 'path', d: 'M25.2,44.8 C20.4,39.6 22.4,31.6 32,23 C41.6,31.6 43.6,39.6 38.8,44.8 C36,46 28,46 25.2,44.8 Z', detail: 'M36.6,29.6 L30.4,37.2' },
    { kind: 'ball', cy: 20.6, r: 3.3 }],
  q: [plinth(16),
    { kind: 'solid', pr: [[11, 66], [8.2, 57], [6.2, 46], [6.6, 41]] },
    { kind: 'solid', pr: [[10.4, 42.4], [10.6, 40.2], [9.8, 39.2]], face: true, gold: true },
    { kind: 'path', d: 'M24,39.6 C22.8,35 20.6,30 18.6,24.6 L24.4,29.4 L26.6,20.8 L30,28.4 L32,18.6 L34,28.4 L37.4,20.8 L39.6,29.4 L45.4,24.6 C43.4,30 41.2,35 40,39.6 C36,41 28,41 24,39.6 Z' },
    { kind: 'ball', cx: 18.6, cy: 23.6, r: 2 }, { kind: 'ball', cx: 26.6, cy: 19.8, r: 2 }, { kind: 'ball', cx: 37.4, cy: 19.8, r: 2 },
    { kind: 'ball', cx: 45.4, cy: 23.6, r: 2 }, { kind: 'ball', cy: 15.6, r: 3.2 }],
  k: [plinth(16.5),
    { kind: 'solid', pr: [[11.4, 66], [8.6, 57], [6.6, 45], [7, 41]] },
    { kind: 'solid', pr: [[10.8, 42.4], [11, 40.2], [10.2, 39.2]], face: true, gold: true },
    { kind: 'solid', pr: [[8, 39.4], [10.4, 32], [11.6, 28.4], [9.6, 25.4], [4.6, 23.6]] },
    { kind: 'path', d: 'M30,24 V17.4 H25.6 V13.4 H30 V8.6 H34 V13.4 H38.4 V17.4 H34 V24 Z' }],
  n: [plinth(15.5),
    { kind: 'path', d: 'M21.8,66.4 C21,59.6 23.4,53.4 28.4,48.4 C24.4,47.6 19.6,47 15.4,45 C11.6,43.4 9.8,40 11.6,36.4 C14.6,31.6 19.4,26.4 22.6,20.6 L24.4,13.6 L27.6,8.8 L29.8,13.4 C36.4,12.8 43.4,16.6 47,25 C50.6,34 50,48 46.4,57.8 C45.4,60.6 44.6,63.6 44.4,66.4 C37,68.2 29,68.2 21.8,66.4 Z',
      detail: 'M30.6,14.6 C37.4,15.8 42.4,21 44.6,29 M33.8,16.4 C40,21 41.8,28 42.4,36 M14.6,39.6 C17,38.6 18.6,38.8 20,40 M22.6,41 C25.2,44.4 26.6,46.2 28.4,48.4' }],
};

const SHADES = {
  w: { body: ['#7f8daa', '#dfe6f2', '#ffffff', '#f1f4fa', '#c3cde0', '#6f7c99'], face: ['#ffffff', '#d4ddeb'], stroke: '#2b3757', rim: '#ffffff', eye: '#2b3757' },
  b: { body: ['#020308', '#1b2440', '#4b5a82', '#27324f', '#0e1424', '#020308'], face: ['#6b7ba3', '#252f4b'], stroke: '#0a0f1c', rim: '#9fc0ff', eye: '#9fc0ff' },
};
const OFFS = [0, 0.16, 0.36, 0.55, 0.8, 1];

function ChessPiece({ type, color, className = 'chess-piece-art', shadow = true }: {
  type: string; color: 'w' | 'b'; className?: string; shadow?: boolean;
}) {
  const id = useId().replace(/:/g, '');
  const c = SHADES[color];
  const parts = PIECES[type] ?? PIECES.p;
  const flip = type === 'n' && color === 'b' ? `translate(${CX * 2} 0) scale(-1 1)` : undefined;
  const sw = color === 'w' ? 1.15 : 1;
  return <svg className={className} viewBox="0 0 64 80" aria-hidden="true" focusable="false" data-piece={type}>
    <defs>
      <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="0">{c.body.map((s, i) => <stop key={i} offset={OFFS[i]} stopColor={s} />)}</linearGradient>
      <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1"><stop stopColor={c.face[0]} /><stop offset="1" stopColor={c.face[1]} /></linearGradient>
      <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="0">
        <stop stopColor="#7a5418" /><stop offset=".3" stopColor="#f3cd78" /><stop offset=".45" stopColor="#fff1c6" /><stop offset=".7" stopColor="#d7a447" /><stop offset="1" stopColor="#6a4512" />
      </linearGradient>
      <radialGradient id={`${id}s`} cx=".36" cy=".3" r=".75">
        <stop stopColor={color === 'w' ? '#ffffff' : '#7d8db6'} /><stop offset=".45" stopColor={color === 'w' ? '#e8edf6' : '#2a3554'} />
        <stop offset="1" stopColor={color === 'w' ? '#7f8daa' : '#03050b'} />
      </radialGradient>
    </defs>
    {shadow && <ellipse cx="32" cy="72.5" rx="19" ry="5.4" fill="#02040b" opacity=".45" />}
    <g transform={flip} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
      {parts.map((part, i) => {
        if (part.kind === 'ball') {
          return <circle key={i} cx={part.cx ?? CX} cy={part.cy} r={part.r} fill={`url(#${id}s)`} />;
        }
        if (part.kind === 'path') {
          return <g key={i}>
            <path d={part.d} fill={`url(#${id}b)`} />
            {part.detail && <path d={part.detail} fill="none" stroke={c.eye} strokeWidth={1.1} opacity=".55" />}
            {type === 'n' && <circle cx="25.4" cy="24.6" r="1.7" fill={c.eye} stroke="none" />}
          </g>;
        }
        const s = solid(part.pr);
        return <g key={i}>
          <path d={s.d} fill={part.gold ? `url(#${id}g)` : `url(#${id}b)`} />
          {part.face && <ellipse cx={CX} cy={s.top.cy} rx={s.top.rx} ry={s.top.ry}
            fill={part.hollow ? (color === 'w' ? '#5d6a88' : '#03050b') : part.gold ? '#ffe7a8' : `url(#${id}f)`} />}
          {part.hollow && <ellipse cx={CX} cy={s.top.cy + 0.6} rx={s.top.rx - 2.4} ry={(s.top.rx - 2.4) * E}
            fill={color === 'w' ? '#3a4562' : '#000'} stroke="none" />}
        </g>;
      })}
    </g>
    <path d="M27,70.6 C29,71.4 35,71.4 37,70.6" fill="none" stroke={c.rim} strokeWidth="1" opacity={color === 'w' ? 0.7 : 0.45} />
  </svg>;
}

export default memo(ChessPiece);
