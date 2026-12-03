import { useId } from 'react';

/** The drawn wheel of fortune for the entry card: eight sectors, a gold rim with lamps and a pointer. No images. */
export default function WheelArt({ size = 112, spinning = false }: { size?: number; spinning?: boolean }) {
  const id = 'h7w' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const fills = ['b', 'd', 'g', 'd', 'b', 'd', 'v', 'd'];
  const point = (angle: number, radius: number) => { const a = angle * Math.PI / 180; return [50 + radius * Math.sin(a), 50 - radius * Math.cos(a)]; };
  return <svg className={`h7-wheel-art${spinning ? ' is-live' : ''}`} viewBox="0 0 100 104" width={size} height={size * 1.04} aria-hidden="true">
    <defs>
      <linearGradient id={id + 'b'} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#6f97f0" /><stop offset="1" stopColor="#1c47a8" /></linearGradient>
      <linearGradient id={id + 'd'} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#27345c" /><stop offset="1" stopColor="#111830" /></linearGradient>
      <linearGradient id={id + 'g'} x1="0" y1="0" x2=".7" y2="1"><stop stopColor="#fff3b8" /><stop offset=".5" stopColor="#ffd65a" /><stop offset="1" stopColor="#d88812" /></linearGradient>
      <linearGradient id={id + 'v'} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#c3adff" /><stop offset="1" stopColor="#5a3fd0" /></linearGradient>
      <radialGradient id={id + 's'} cx=".35" cy=".3" r=".8"><stop stopColor="#fff" stopOpacity=".3" /><stop offset=".6" stopColor="#fff" stopOpacity="0" /></radialGradient>
    </defs>
    <ellipse cx="50" cy="99" rx="30" ry="4" fill="#000" opacity=".45" />
    <circle cx="50" cy="52" r="47" fill={`url(#${id}g)`} />
    <circle cx="50" cy="52" r="43.500" fill="#0b1020" />
    <g transform="translate(0 2)"><g className="h7-wheel-rotor">
      {fills.map((fill, index) => {
        const [x0, y0] = point(index * 45, 41), [x1, y1] = point(index * 45 + 45, 41);
        const [cx, cy] = point(index * 45 + 22.500, 28);
        return <g key={index}>
          <path d={`M50 50L${x0.toFixed(2)} ${y0.toFixed(2)}A41 41 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z`} fill={`url(#${id}${fill})`} stroke="#0b1020" strokeWidth=".8" />
          {fill === 'd' ? <circle cx={cx} cy={cy} r="4.200" fill={`url(#${id}g)`} stroke="#8a5a0a" strokeWidth=".6" />
            : <path d={`M${cx} ${cy - 5}l1.500 3.300 3.600.400-2.700 2.400.800 3.500-3.200-1.800-3.200 1.800.800-3.500-2.700-2.400 3.600-.400z`} fill={fill === 'g' ? '#7a4a00' : '#fff'} opacity=".92" />}
        </g>;
      })}
    </g></g>
    <circle cx="50" cy="52" r="41" fill={`url(#${id}s)`} />
    {Array.from({ length: 12 }, (_, index) => { const [x, y] = point(index * 30 + 15, 45.200); return <circle key={index} className="h7-wheel-lamp" style={{ animationDelay: `${index * -150}ms` }} cx={x} cy={y + 2} r="1.500" fill={index % 2 ? '#fff' : '#ffe9a6'} />; })}
    <circle cx="50" cy="52" r="10" fill={`url(#${id}g)`} stroke="#fff6d2" strokeWidth="1" />
    <circle cx="50" cy="52" r="5.500" fill="#1c47a8" stroke="#fff" strokeWidth="1" />
    <path d="M42 1h16l-2.500 9L50 17l-5.500-7z" fill={`url(#${id}g)`} stroke="#fff6d2" strokeWidth="1.200" strokeLinejoin="round" />
    <circle cx="50" cy="6.500" r="2.200" fill="#1c47a8" stroke="#fff" strokeWidth=".8" />
  </svg>;
}
