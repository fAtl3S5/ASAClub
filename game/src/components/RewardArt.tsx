import type { ReactNode } from 'react';

// The pictures of what a case can give, drawn one by one for this game on one 64-unit grid: layered flat colour,
// a thin dark outline, a light edge, one sparkle. No stock icons, no outline-only glyphs.
// Used in the opening reel's cells and under the prize when it has risen out of the case.
const LINE = { stroke: '#0b1428', strokeOpacity: 0.55, strokeWidth: 1.2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

const Sparkle = ({ x, y, s = 4, o = 1 }: { x: number; y: number; s?: number; o?: number }) => (
  <path d={`M${x} ${y - s}v${s * 2}M${x - s} ${y}h${s * 2}`} stroke="#ffffff" strokeWidth={1.4} strokeLinecap="round" opacity={o} fill="none" />
);

// A stack of `n` coins standing on `cy`: dark rim under a bright face, the top coin carrying the mark.
function Stack({ cx, cy, n, r = 17, top = true }: { cx: number; cy: number; n: number; r?: number; top?: boolean }) {
  const ry = r * 0.36, t = 5.5;
  const coins: ReactNode[] = [];
  for (let i = 0; i < n; i += 1) {
    const y = cy - i * (t + 0.6);
    const last = i === n - 1;
    coins.push(
      <g key={i} {...LINE}>
        <path d={`M${cx - r} ${y}v${t}a${r} ${ry} 0 0 0 ${r * 2} 0v${-t}z`} fill="#b87a14" />
        <path d={`M${cx - r + 3} ${y + t * 0.5}v1.600M${cx - r * 0.4} ${y + t + ry * 0.9}v-1.800M${cx + r * 0.4} ${y + t + ry * 0.9}v-1.800M${cx + r - 3} ${y + t * 0.5}v1.600`} stroke="#8a5a12" strokeWidth={1} fill="none" />
        <ellipse cx={cx} cy={y} rx={r} ry={ry} fill={last ? '#ffe58f' : '#ffd65a'} />
      </g>,
    );
  }
  const ty = cy - (n - 1) * (t + 0.6);
  return (
    <g>
      {coins}
      {top && (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx={cx} cy={ty} rx={r * 0.72} ry={ry * 0.72} stroke="#c98a1a" strokeWidth={1.1} />
          <path d={`M${cx - 2.800} ${ty + 1.500}l2.800-5 2.800 5M${cx - 1.800} ${ty - 0.300}h3.600`} stroke="#8a5a12" strokeWidth={1.3} />
          <path d={`M${cx - r * 0.7} ${ty - ry * 0.2}q${r * 0.2} ${-ry * 0.7} ${r * 0.6} ${-ry * 0.8}`} stroke="#ffffff" strokeOpacity={0.75} strokeWidth={1.1} />
        </g>
      )}
    </g>
  );
}

function Coins({ amount }: { amount: number }) {
  if (amount >= 1000) {
    // a full bag with a coin on its belly and two stacks at its feet
    return (
      <g>
        <Stack cx={14} cy={55} n={2} r={11} top={false} />
        <Stack cx={50} cy={55} n={3} r={11} top={false} />
        <g {...LINE}>
          <path d="M22 24c-9 9-12 24-3 32h26c9-8 6-23-3-32z" fill="#9c6a2c" />
          <path d="M22 24c1 3 4.500 5 10 5s9-2 10-5l-3-8H25z" fill="#b9843a" />
          <path d="M24 16c1.500-3 3-5 8-5s6.500 2 8 5c-3 1.800-5 2-8 2s-5-0.200-8-2z" fill="#d9a050" />
          <path d="M23 24.500c3 2.200 6 3 9 3s6-0.800 9-3" fill="none" stroke="#ffd65a" strokeWidth={2.200} />
          <circle cx="32" cy="42" r="8.500" fill="#ffd65a" />
        </g>
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="32" cy="42" r="6" stroke="#c98a1a" strokeWidth={1.100} />
          <path d="M29 45.500l3-6 3 6M30 43.600h4" stroke="#8a5a12" strokeWidth={1.400} />
          <path d="M24 34c-2 4-2.500 9-1 13" stroke="#ffffff" strokeOpacity={0.4} strokeWidth={1.300} />
        </g>
        <Sparkle x={53} y={14} /><Sparkle x={10} y={28} s={3} o={0.8} />
      </g>
    );
  }
  if (amount >= 300) {
    return (
      <g>
        <Stack cx={21} cy={53} n={4} r={14} top={false} />
        <Stack cx={44} cy={55} n={2} r={12} />
        <g {...LINE}><ellipse cx="21" cy="32" rx="14" ry="5" fill="#ffe58f" /></g>
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="21" cy="32" rx="10" ry="3.600" stroke="#c98a1a" strokeWidth={1.100} />
          <path d="M18.500 33.400l2.500-4.600 2.500 4.600M19.400 31.700h3.200" stroke="#8a5a12" strokeWidth={1.300} />
        </g>
        <Sparkle x={50} y={16} /><Sparkle x={9} y={16} s={3} o={0.8} />
      </g>
    );
  }
  if (amount >= 50) {
    return (<g><Stack cx={32} cy={50} n={3} r={19} /><Sparkle x={52} y={13} /></g>);
  }
  // a single coin face-on, a thin one lying behind it
  return (
    <g>
      <g {...LINE}>
        <ellipse cx="38" cy="53" rx="14" ry="5" fill="#b87a14" />
        <ellipse cx="38" cy="50.500" rx="14" ry="5" fill="#ffd65a" />
        <circle cx="30" cy="30" r="20" fill="#b87a14" />
        <circle cx="28.500" cy="28.500" r="20" fill="#ffd65a" />
      </g>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="28.500" cy="28.500" r="14.500" stroke="#c98a1a" strokeWidth={1.300} />
        <path d="M23 35l5.500-10.500L34 35M25.300 31h6.400" stroke="#8a5a12" strokeWidth={2} />
        <path d="M14 22a15 15 0 0 1 9-8.500" stroke="#ffffff" strokeOpacity={0.8} strokeWidth={1.500} />
      </g>
      <Sparkle x={51} y={14} />
    </g>
  );
}

// A lightning bolt in a ring of progress; with coins beside it when the prize gives both.
function Xp({ bundle }: { bundle: boolean }) {
  const bolt = 'M36 10 18 36h11l-3 18 20-27H33z';
  return (
    <g>
      <circle cx="32" cy="32" r="24" fill="#0e2a2e" fillOpacity={0.55} stroke="#6fffc8" strokeOpacity={0.3} strokeWidth={2.500} />
      <circle cx="32" cy="32" r="24" fill="none" stroke="#6fffc8" strokeWidth={2.500} strokeLinecap="round" strokeDasharray="108 43" transform="rotate(-90 32 32)" />
      <path d={bolt} fill="#6fffc8" {...LINE} transform={bundle ? 'translate(-5 -1)' : undefined} />
      <path d="M34.500 15 23 33" stroke="#ffffff" strokeOpacity={0.65} strokeWidth={1.300} strokeLinecap="round" transform={bundle ? 'translate(-5 -1)' : undefined} />
      {bundle && <Stack cx={47} cy={53} n={2} r={10} top={false} />}
      <Sparkle x={52} y={12} s={3.500} />
    </g>
  );
}

function Crystal() {
  return (
    <g>
      <g {...LINE}>
        <path d="M8 24 20 9l8 15z" fill="#8fe6ff" />
        <path d="M20 9h24l-8 15h-8z" fill="#e9fcff" />
        <path d="M44 9l12 15H36z" fill="#7fdcf2" />
        <path d="M8 24h20l4 33z" fill="#3aa6d4" />
        <path d="M28 24h8l-4 33z" fill="#bff4ff" />
        <path d="M36 24h20L32 57z" fill="#1f6fa8" />
      </g>
      <path d="M13 24 21 13" stroke="#ffffff" strokeOpacity={0.85} strokeWidth={1.300} strokeLinecap="round" fill="none" />
      <Sparkle x={52} y={8} s={4.500} /><Sparkle x={10} y={42} s={3} o={0.8} />
    </g>
  );
}

// A player card in the tier's colours with a number, a face and a stat line; a second card behind it.
function Card({ legend }: { legend: boolean }) {
  const frame = legend ? '#ffe58f' : '#d6b8ff';
  const face = legend ? '#f0b43a' : '#8a4fe0';
  const ink = legend ? '#3a2700' : '#ffffff';
  const back = legend ? '#6b4b0a' : '#4a1f8a';
  return (
    <g>
      <g transform="rotate(11 32 32)" {...LINE}>
        <rect x="19" y="8" width="30" height="46" rx="4" fill={back} />
        <rect x="22" y="11" width="24" height="40" rx="2.500" fill={legend ? '#8a5a12' : '#5b2aa8'} stroke="none" />
      </g>
      <g transform="rotate(-8 32 32)">
        <rect x="15" y="8" width="33" height="48" rx="4.500" fill={frame} {...LINE} />
        <rect x="18" y="11" width="27" height="42" rx="3" fill={face} />
        <text x="21.500" y="25" fontFamily="Oswald, sans-serif" fontSize="12" fontWeight="700" fill={ink}>{legend ? '91' : '83'}</text>
        <path d="M21.500 28.500h6" stroke={ink} strokeOpacity={0.55} strokeWidth={1.500} strokeLinecap="round" />
        <circle cx="34.500" cy="31" r="6" fill={ink} fillOpacity={0.5} />
        <path d="M22 51c1-9 6-13 12.500-13S46 42 47 51z" fill={ink} fillOpacity={0.5} />
        <path d="M18 41.500h27" stroke={frame} strokeOpacity={0.85} strokeWidth={1} />
        <path d="M18 11h11L18 27z" fill="#ffffff" fillOpacity={0.25} />
        {legend && <path d="M38 14l1.200 2.600 2.800.4-2 2 .5 2.800-2.500-1.300-2.500 1.300.5-2.800-2-2 2.800-.4z" fill="#3a2700" fillOpacity={0.7} />}
      </g>
      {legend && <><Sparkle x={52} y={10} s={4.500} /><Sparkle x={9} y={34} s={3} o={0.8} /></>}
    </g>
  );
}

// «Раскраска компаньона»: the pet's head, a brush and three drops of paint.
function Skin() {
  return (
    <g>
      <g {...LINE}>
        <circle cx="15" cy="21" r="6" fill="#c98a4b" />
        <circle cx="41" cy="21" r="6" fill="#c98a4b" />
        <ellipse cx="28" cy="34" rx="20" ry="17" fill="#e0a458" />
      </g>
      <circle cx="15" cy="21" r="2.800" fill="#8a5a2a" /><circle cx="41" cy="21" r="2.800" fill="#8a5a2a" />
      <circle cx="20" cy="31" r="2.400" fill="#2a1d14" /><circle cx="36" cy="31" r="2.400" fill="#2a1d14" />
      <circle cx="20.800" cy="30.200" r="0.800" fill="#ffffff" /><circle cx="36.800" cy="30.200" r="0.800" fill="#ffffff" />
      <ellipse cx="28" cy="40" rx="8" ry="5.500" fill="#f2c88a" />
      <path d="M25.500 38.500h5l-2.500 3z" fill="#4a2f1c" />
      <path d="M28 41.500v2.500M24.500 44q3.500 2.200 7 0" stroke="#4a2f1c" strokeWidth={1.200} strokeLinecap="round" fill="none" />
      <g transform="translate(4 -6)">
        <g {...LINE}>
          <path d="M49 6l8 8-17 17-6.500-1.500-1.500-6.500z" fill="#ffd65a" />
          <path d="M34 29.500c-5 0-6 5-9.500 6.500 5 1 12-1.500 11-8.500z" fill="#ff7a59" />
        </g>
        <path d="M52 8.500l5 5" stroke="#ffffff" strokeOpacity={0.7} strokeWidth={1.200} strokeLinecap="round" />
      </g>
      <circle cx="50" cy="52" r="4.500" fill="#ff7a59" {...LINE} /><circle cx="39" cy="57" r="3.500" fill="#6fffc8" {...LINE} /><circle cx="58" cy="43" r="3" fill="#6f9bff" {...LINE} />
    </g>
  );
}

function Gift() {
  return (
    <g>
      <g {...LINE}>
        <rect x="10" y="26" width="44" height="30" rx="3" fill="#2f69e5" />
        <rect x="7" y="19" width="50" height="10" rx="3" fill="#6f9bff" />
        <path d="M29 19h6v37h-6z" fill="#ffd65a" />
        <path d="M32 19c-4-9-14-8-12-3s9 3 12 3zM32 19c4-9 14-8 12-3s-9 3-12 3z" fill="#ffd65a" />
      </g>
      <Sparkle x={52} y={10} />
    </g>
  );
}

/** What kind of prize a key names: coins_300, xp_150, crystal_1, card_legend, skin. */
export function rewardKind(prizeKey: string): { kind: 'coins' | 'xp' | 'bundle' | 'crystal' | 'card' | 'legend' | 'skin' | 'gift'; amount: number } {
  const key = prizeKey.toLowerCase();
  const n = Number(key.split('_')[1]) || 0;
  if (key.startsWith('crystal')) return { kind: 'crystal', amount: n };
  if (key.startsWith('card') || key.startsWith('athlete')) return { kind: key.includes('legend') ? 'legend' : 'card', amount: 0 };
  if (key === 'skin') return { kind: 'skin', amount: 0 };
  if (key.startsWith('xp')) return { kind: n >= 50 ? 'bundle' : 'xp', amount: n };
  if (key.startsWith('coins')) return { kind: 'coins', amount: n };
  return { kind: 'gift', amount: 0 };
}

export default function RewardArt({ prizeKey, size = 80 }: { prizeKey: string; size?: number }) {
  const { kind, amount } = rewardKind(prizeKey);
  return (
    <svg className="reward-art" data-reward={kind} width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      {kind === 'coins' && <Coins amount={amount} />}
      {(kind === 'xp' || kind === 'bundle') && <Xp bundle={kind === 'bundle'} />}
      {kind === 'crystal' && <Crystal />}
      {(kind === 'card' || kind === 'legend') && <Card legend={kind === 'legend'} />}
      {kind === 'skin' && <Skin />}
      {kind === 'gift' && <Gift />}
    </svg>
  );
}
