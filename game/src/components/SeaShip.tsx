import { useId } from 'react';
import { FLEET, type Direction, type ShipType } from '../games/seabattle/engine';

function Turret({ x, y = 24, aft = false }: { x: number; y?: number; aft?: boolean }) {
  return <g transform={`translate(${x} ${y}) rotate(${aft ? 180 : 0})`}>
    <path d="M-8-7H3L8-4V4L3 7H-8Z" fill="#aebfc0" stroke="#344e59" strokeWidth="1.4" />
    <path d="M2-3H19M2 3H19" stroke="#203b49" strokeWidth="3.5" />
    <path d="M2-3H19M2 3H19" stroke="#e6ece0" strokeWidth="1.5" />
    <path d="M-6-5H1" stroke="#f2f4e6" strokeWidth="1.4" />
  </g>;
}

export default function SeaShip({ type, direction = 'hor' }: { type: ShipType; direction?: Direction }) {
  const id = useId();
  const length = FLEET.find(ship => ship.type === type)!.length * 48;
  const vertical = direction === 'vert';
  const carrier = type === 'aircraft_carrier';
  const submarine = type === 'submarine';
  const hull = submarine
    ? `M10 24Q17 12 40 12H${length - 33}Q${length - 3} 13 ${length - 5} 24Q${length - 3} 35 ${length - 33} 36H40Q17 36 10 24Z`
    : `M8 12Q${length * .57} ${carrier ? 5 : 8} ${length - 32} 12Q${length - 11} 16 ${length - 4} 24Q${length - 11} 32 ${length - 32} 36Q${length * .57} ${carrier ? 43 : 40} 8 36L5 30V18Z`;

  return <svg className="seabattle-ship-art" viewBox={vertical ? `0 0 48 ${length}` : `0 0 ${length} 48`}
    aria-hidden="true" focusable="false" data-ship-type={type}>
    <defs>
      <linearGradient id={`${id}-hull`} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#e2e9dd" /><stop offset=".4" stopColor="#a8bdbe" /><stop offset="1" stopColor="#597683" />
      </linearGradient>
      <linearGradient id={`${id}-deck`} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#819b9e" /><stop offset=".5" stopColor="#c3d0c6" /><stop offset="1" stopColor="#789196" />
      </linearGradient>
    </defs>
    <g transform={vertical ? 'translate(48 0) rotate(90)' : undefined} strokeLinejoin="round" strokeLinecap="round">
      <path d={`M8 6Q${length / 2} 1 ${length - 10} 14M8 42Q${length / 2} 47 ${length - 10} 34`}
        fill="none" stroke="#8bd9dc" strokeWidth="1" opacity=".28" />
      <path d={hull} transform="translate(0 2)" fill="#030e19" opacity=".65" />
      {submarine && <path d="M18 13L30 6H38L35 19M18 35L30 42H38L35 29M9 18V30M5 21V27" fill="#7f9b9f" stroke="#d6e3d9" strokeWidth="1.2" />}
      <path d={hull} fill={`url(#${id}-hull)`} stroke="#dbe9e2" strokeWidth="1.1" />
      <path d={hull} transform={`translate(${length * .045} 4.1) scale(.91 .83)`} fill={`url(#${id}-deck)`} stroke="#3a5661" strokeWidth="1" />
      {carrier ? <>
        <path d="M15 13H197L220 23L193 34H15Z" fill="#344e5a" stroke="#c7d2c9" strokeWidth="1" />
        <path d="M19 21H205M19 29H195" stroke="#e9e8d0" strokeWidth="1" />
        <path d="M20 25H207" stroke="#ebc36c" strokeDasharray="8 5" strokeWidth="1.5" />
        <path d="M28 15V32M35 15V32M42 15V32" stroke="#f1f0df" strokeWidth="1.3" />
        <path d="M91 7H137L143 14H88Z" fill="#203b48" stroke="#cad9d3" strokeWidth="1" />
        <rect x="101" y="8" width="27" height="5" rx="1" fill="#b1c4c5" />
        <path d="M108 6V16M102 9H118" stroke="#eef4e9" strokeWidth="1.2" />
        {[62, 100, 141, 178].map((x, i) => <g key={x} transform={`translate(${x} ${i % 2 ? 31 : 17})`}>
          <path d="M-7 0L-1-2L2-6H4L3-1L8 0L3 1L4 6H2L-1 2Z" fill="#e3e9dc" stroke="#1c3543" strokeWidth=".8" />
        </g>)}
        <path d="M157 10H188M156 38H186" stroke="#e4bd6e" strokeWidth="2" />
      </> : submarine ? <>
        <path d="M36 18H114M36 30H114" stroke="#dfe9dd" strokeWidth=".8" opacity=".7" />
        <ellipse cx="72" cy="24" rx="20" ry="9" fill="#46656d" stroke="#d6e2d9" strokeWidth="1.1" />
        <rect x="63" y="20" width="23" height="8" rx="4" fill="#b9c9c4" stroke="#314c59" strokeWidth="1" />
        <path d="M76 24V14H82M70 22V17" fill="none" stroke="#ecedda" strokeWidth="1.8" />
        <circle cx="108" cy="24" r="4" fill="#45626d" stroke="#d6e4d7" strokeWidth="1" />
        <path d="M123 21V27M127 22V26" stroke="#344f59" strokeWidth="1.4" />
      </> : type === 'battleship' ? <>
        <path d="M20 15H152M20 33H152" stroke="#e9ecda" strokeWidth=".9" />
        <path d="M67 15H113L125 24L113 33H67Z" fill="#4a6972" stroke="#d5e0d4" strokeWidth="1.3" />
        <rect x="86" y="17" width="22" height="14" rx="3" fill="#b5c9c6" stroke="#314e5c" strokeWidth="1.4" />
        <path d="M104 18V30M90 20V28" stroke="#304e5c" strokeWidth="3" />
        <rect x="70" y="19" width="9" height="10" rx="2" fill="#304b56" stroke="#a7bab9" />
        <path d="M97 12V36M91 13H103M93 35H101" stroke="#ebefdb" strokeWidth="1.6" />
        <Turret x={34} aft /><Turret x={55} aft /><Turret x={137} /><Turret x={160} />
        <path d="M80 12H91M80 36H91" stroke="#e6b967" strokeWidth="3" />
      </> : type === 'destroyer' ? <>
        <circle cx="23" cy="24" r="9" fill="#46636d" stroke="#d4dfd5" strokeWidth="1" />
        <path d="M17 24H29M23 18V30" stroke="#e9e6cb" strokeWidth="1" />
        <path d="M48 16H85L98 24L85 32H48Z" fill="#45636d" stroke="#d6e0d7" />
        <rect x="68" y="18" width="18" height="12" rx="2" fill="#bdd0cb" stroke="#36505c" />
        <path d="M81 20V28" stroke="#233f4e" strokeWidth="3" />
        <path d="M58 19V29M52 19V29" stroke="#253f4b" strokeWidth="4" />
        <path d="M73 12V36M67 14H79" stroke="#edf0df" strokeWidth="1.5" />
        <path d="M39 16V21M43 16V21M39 27V32M43 27V32" stroke="#e5bd74" strokeWidth="2.4" />
        <Turret x={108} />
      </> : <>
        <path d="M12 17H27V31H12Z" fill="#476672" stroke="#d2dfd4" />
        <path d="M12 20H22M12 28H22" stroke="#203b48" strokeWidth="3" />
        <path d="M32 15H54L65 24L54 33H32Z" fill="#d1dcd0" stroke="#3d5c67" strokeWidth="1.2" />
        <path d="M51 17L59 23M51 31L59 25M37 18V30" stroke="#284a5b" strokeWidth="3" />
        <path d="M44 16V32" stroke="#edf0dd" strokeWidth="1.4" />
        <circle cx="73" cy="24" r="5" fill="#7c999e" stroke="#2d4a59" />
        <path d="M73 24H86" stroke="#edf0de" strokeWidth="2" />
        <path d="M29 12H40M29 36H40" stroke="#e8bb69" strokeWidth="2" />
      </>}
      {!submarine && <path d={`M${length - 21} 21L${length - 12} 24L${length - 21} 27`} fill="none" stroke="#eaf0df" strokeWidth="1.3" />}
    </g>
  </svg>;
}
