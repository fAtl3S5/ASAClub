import { useEffect, useId, useRef } from 'react';

/**
 * Живой Атлант: тот же портрет, но глаза светятся холодным светом, смотрят на
 * зрителя (и следят за пальцем/курсором), моргают, грудь тяжело дышит, а на
 * выдохе изо рта идёт пар. Всё нарисовано поверх картинки в её координатах.
 */
const L_EYE = '654,604 736,622 808,648 792,664 736,660 686,638';
const R_EYE = '872,668 930,656 964,664 950,682 902,686';



/** Детерминированный ГПСЧ, чтобы молнии были одинаковыми при каждом рендере. */
function rng(seed: number) { let t = seed; return () => { t = (t * 1664525 + 1013904223) >>> 0; return t / 4294967296; }; }

/** Ломаная молния методом срединного смещения + ветви. */
function bolt(seed: number, from: [number, number], to: [number, number], spread: number) {
  const r = rng(seed);
  const split = (a: [number, number], b: [number, number], depth: number, amp: number): [number, number][] => {
    if (depth === 0) return [a, b];
    const mx = (a[0] + b[0]) / 2 + (r() - 0.5) * amp, my = (a[1] + b[1]) / 2 + (r() - 0.5) * amp * 0.5;
    const m: [number, number] = [mx, my];
    return [...split(a, m, depth - 1, amp * 0.55).slice(0, -1), ...split(m, b, depth - 1, amp * 0.55)];
  };
  const main = split(from, to, 4, spread);
  const branches = [Math.floor(main.length * 0.3), Math.floor(main.length * 0.6)].map((k, n) => {
    const o = main[k], dir = n ? -1 : 1, len = 34 + r() * 26;
    return split(o, [o[0] + dir * (16 + r() * 18), o[1] + len], 3, spread * 0.5);
  });
  const d = (pts: [number, number][]) => pts.map(([x, y], k) => `${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return { main: d(main), branches: branches.map(d) };
}

const BOLTS = [
  bolt(11, [150, -4], [124, 118], 26), bolt(23, [198, 56], [170, 176], 22), bolt(37, [190, 140], [160, 244], 24),
  bolt(41, [46, 244], [74, 150], 20), bolt(53, [104, -4], [86, 84], 18),
];

/** Молнии за Атлантом: тонкие вспышки по краям портрета. */
export function AtlantBolts() {
  const uid = useId().replace(/:/g, '');
  return <svg className="atlant-bolts" viewBox="0 0 200 238" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false">
    <defs>
<filter id={uid + 'b'} x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3.2" /></filter></defs>
    {BOLTS.map((b, i) => <g key={i} className={'ah-bolt ah-bolt-' + i} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <g filter={`url(#${uid}b)`} stroke="#6f95ff" opacity=".9"><path d={b.main} strokeWidth="8" />{b.branches.map((d, k) => <path key={k} d={d} strokeWidth="5" />)}</g>
      <path d={b.main} stroke="#f4f8ff" strokeWidth="1.8" />{b.branches.map((d, k) => <path key={k} d={d} stroke="#dfe9ff" strokeWidth="1" />)}
    </g>)}
  </svg>;
}

export default function AtlantFace({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = ref.current;
    if (!svg || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let idle: number | undefined;
    const set = (x: number, y: number) => { svg.style.setProperty('--gx', x.toFixed(3)); svg.style.setProperty('--gy', y.toFixed(3)); };
    const move = (e: PointerEvent) => {
      const r = svg.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width * 0.62)) / Math.max(160, window.innerWidth * 0.5);
      const dy = (e.clientY - (r.top + r.height * 0.5)) / Math.max(160, window.innerHeight * 0.5);
      set(Math.max(-1, Math.min(1, dx)), Math.max(-1, Math.min(1, dy)));
      window.clearTimeout(idle);
      idle = window.setTimeout(() => set(0, 0), 2600);
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => { window.removeEventListener('pointermove', move); window.clearTimeout(idle); };
  }, []);

  return <svg ref={ref} className={'atlant-face' + (className ? ' ' + className : '')} viewBox="0 0 1273 1280" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id={uid + 'g'} cx="50%" cy="50%" r="60%"><stop offset="0" stopColor="#c9d8f5" /><stop offset=".55" stopColor="#8aa3d8" /><stop offset="1" stopColor="#3d5bb0" /></radialGradient>
      <filter id={uid + 'b'} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="14" /></filter>
      <filter id={uid + 'm'} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="22" /></filter>
    </defs>
    <g className="ah-body">
      <image href="/brand/asa-atlant.jpg" x="0" y="0" width="1273" height="1280" preserveAspectRatio="xMidYMid slice" />
      <g className="ah-brows" fill="#02071c" filter={`url(#${uid}b)`} opacity=".62">
        <polygon points="640,574 790,598 846,634 800,626 706,610 648,600" />
        <polygon points="872,646 962,644 986,664 944,656 884,656" />
      </g>
      {[L_EYE, R_EYE].map((pts, i) => <g key={i} className={"ah-eye ah-eye-" + i}>
        <polygon points={pts} fill="#000" stroke="#000" strokeWidth="12" strokeLinejoin="round" />
        <polygon className="ah-glow" points={pts} fill="#6f95ff" filter={`url(#${uid}b)`} />
        <polygon points={pts} fill={`url(#${uid}g)`} />
        <circle className="ah-pupil" cx={i ? 919 : 742} cy={i ? 673 : 646} r={i ? 8.5 : 12} fill="#7fa6ff" />
        <circle className="ah-pupil" cx={i ? 919 : 742} cy={i ? 673 : 646} r={i ? 3.6 : 5} fill="#01040f" />
        <polygon points={i ? '872,668 930,656 964,664 958,672 930,666 878,680' : '654,604 736,622 808,648 800,660 736,640 664,624'} fill="#010512" opacity=".88" />
        <polygon className="ah-eyelid" points={pts} fill="#02071c" stroke="#02071c" strokeWidth="3" strokeLinejoin="round" opacity="0" />
      </g>)}
      <g className="ah-mist" fill="#eaf2ff" filter={`url(#${uid}m)`}>
        <circle cx="800" cy="858" r="34" /><circle cx="830" cy="872" r="44" /><circle cx="776" cy="880" r="30" />
      </g>
    </g>
  </svg>;
}
