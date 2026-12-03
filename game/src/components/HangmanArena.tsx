import { useId, useState, type CSSProperties } from 'react';

const PILE = [[163, 207], [195, 207], [179, 198], [132, 207], [226, 207], [147, 198], [211, 198]];
const HEAP = [7, 6, 6, 5, 5, 4, 3, 2].flatMap((count, row) =>
  Array.from({ length: count }, (_, col) => [179 + (col - (count - 1) / 2) * 21 + ((row * 7 + col * 13) % 5) - 2, 199 - row * 12]));

function Puck({ x, y, index = 0, heap = false }: { x: number; y: number; index?: number; heap?: boolean }) {
  return <g transform={`translate(${x} ${y})`}>
    <g className={`lgc-hm-drop latest${heap ? ' heap' : ''}`} style={{ '--i': index } as CSSProperties}>
      <path className="lgc-hm-trail" d="M0 -10V-40" />
      <ellipse cy="5" rx="15" ry="5" fill="#0a1425" />
      <path d="M-15 0v4c0 7 30 7 30 0V0" fill="#15263c" />
      <ellipse rx="15" ry="5" fill="#314861" stroke="#7891aa" strokeWidth=".7" />
      <ellipse cx="-3" cy="-1" rx="8" ry="2" fill="#7792ad" opacity=".32" />
    </g>
  </g>;
}

/** Crisp vector arena + one small, detailed transparent goalie asset. */
export default function HangmanArena({ misses, won, lost }: { misses: number; won: boolean; lost: boolean }) {
  const id = useId().replace(/:/g, '');
  const [imageFailed, setImageFailed] = useState(false);
  const url = (name: string) => `url(#${id}-${name})`;
  return <div className="lgc-hm-scene hm-arena-v2" data-misses={misses}>
    <div className="hm-arena-score" aria-label={`Промахи ${misses} из 7`}>
      <span className="hm-arena-label">ДОМАШНИЙ ЛЁД</span>
      <div className="hm-arena-misses"><span>Промахи</span><div className="hm-arena-dots" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => <i key={i} data-on={i < misses} />)}</div><b>{misses}/7</b></div>
    </div>
    <svg viewBox="0 0 358 236" role="img" aria-label={won ? 'Вратарь празднует победу на домашней арене' : lost ? 'Вратаря завалило шайбами' : `Вратарь в сине-белой форме защищает ворота. Промахи: ${misses} из 7`}>
      <defs>
        <linearGradient id={`${id}-ice`} x2="0" y2="1"><stop stopColor="#a9d3e7"/><stop offset=".5" stopColor="#e7f5fa"/><stop offset="1" stopColor="#d3e8f2"/></linearGradient>
        <linearGradient id={`${id}-seats`} x2="0" y2="1"><stop stopColor="#0a172c"/><stop offset="1" stopColor="#204c78"/></linearGradient>
        <linearGradient id={`${id}-post`}><stop stopColor="#911c32"/><stop offset=".38" stopColor="#ff6b74"/><stop offset=".58" stopColor="#f1495f"/><stop offset="1" stopColor="#b02139"/></linearGradient>
        <linearGradient id={`${id}-backnet`} x2="0" y2="1"><stop stopColor="#5c8ba8"/><stop offset="1" stopColor="#9ac3d4"/></linearGradient>
        <radialGradient id={`${id}-spot`}><stop stopColor="#c7eeff" stopOpacity=".4"/><stop offset="1" stopColor="#d4f2ff" stopOpacity="0"/></radialGradient>
        <pattern id={`${id}-net`} width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 0H8V8" fill="none" stroke="#e5f9ff" strokeWidth=".7" opacity=".75"/></pattern>
        <pattern id={`${id}-crowd`} width="25" height="15" patternUnits="userSpaceOnUse"><path d="M3 11c0-6 9-6 9 0M15 7c0-5 7-5 7 0" fill="#7fb3d3" opacity=".3"/><circle cx="7.5" cy="4" r="2" fill="#bbd5dc" opacity=".6"/><circle cx="18.5" cy="1" r="1.7" fill="#e5b85f" opacity=".7"/></pattern>
      </defs>
      <rect width="358" height="236" fill={url('ice')}/>
      <path d="M0 0H358V53Q179 68 0 53Z" fill={url('seats')}/>
      <path d="M0 1H358V53Q179 68 0 53Z" fill={url('crowd')}/>
      <path d="M0 20Q179 35 358 20M0 38Q179 53 358 38" fill="none" stroke="#10273e" strokeWidth="4"/>
      <ellipse cx="179" cy="62" rx="170" ry="100" fill={url('spot')}/>
      <path d="M0 54Q179 69 358 54V83Q179 92 0 83Z" fill="#e2eff5"/>
      <path d="M0 54Q179 69 358 54" fill="none" stroke="#66c9f0" strokeWidth="3"/>
      <path d="M0 83Q179 92 358 83" fill="none" stroke="#dca952" strokeWidth="4"/>
      {[30, 82, 134, 224, 276, 328].map(x => <path key={x} d={`M${x} 59v26`} stroke="#8db4c7" strokeWidth="1" opacity=".7"/>)}
      <path d="M0 204H358" stroke="#ce5465" strokeWidth="2" opacity=".75"/>
      <path d="M83 204c0 36 192 36 192 0" fill="#7ac5e3" fillOpacity=".35" stroke="#d75969" strokeWidth="1.8"/>
      <path d="M72 232 97 215M274 221l16 8M18 135l34 9M313 157l28-6M53 179l17-3" stroke="#fff" strokeWidth="1.2" opacity=".65"/>
      <ellipse cx="179" cy="202" rx="118" ry="9" fill="#315e7d" opacity=".16"/>
      {/* Rear cage and separate side panels give the net visible depth. */}
      <path d="M69 94 94 77H264L289 94V199L264 185H94L69 199Z" fill={url('backnet')}/>
      <path d="M69 94 94 77H264L289 94V199L264 185H94L69 199Z" fill={url('net')}/>
      <path d="M94 77V185H264V77M69 94 94 77M264 77 289 94M69 199 94 185M264 185 289 199" fill="none" stroke="#afcbd5" strokeWidth="2"/>
      <path d="M72 199V98q0-7 7-7H279q7 0 7 7V199" fill="none" stroke="#7b2535" strokeWidth="9" strokeLinecap="round"/>
      <path d="M72 198V98q0-7 7-7H279q7 0 7 7V198" fill="none" stroke={url('post')} strokeWidth="6" strokeLinecap="round"/>
      <path d="M75 101V193M82 93H277" stroke="#ffced3" opacity=".8" strokeWidth="1.2" strokeLinecap="round"/>
      <ellipse cx="179" cy="208" rx="63" ry="6" fill="#163b59" opacity=".23"/>
      <g className="hm-arena-keeper" key={lost ? 'loss' : won ? 'win' : 'play'}>
        {!imageFailed ? <image href="/assets/games/hangman-goalie-v2.webp" x="103" y="64" width="158" height="150" preserveAspectRatio="xMidYMax meet" onError={() => setImageFailed(true)}/>
          : <g aria-label="Эмблема вратаря"><path d="M147 116h64v53l-32 24-32-24Z" fill="#2863a0" stroke="#f0c25e" strokeWidth="3"/><path d="m161 145 12 12 23-26" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round"/></g>}
      </g>
      {PILE.slice(0, Math.min(misses, 7)).map(([x,y], i) => <Puck key={i} x={x} y={y}/>)}
      {lost && HEAP.map(([x,y], i) => <Puck key={`heap${i}`} x={x} y={y} index={i} heap/>)}
      {won && <g className="hm-arena-stars" fill="#ffe29a" stroke="#b98526" strokeWidth=".5"><path d="m112 109 2 5 6 1-4 4 1 6-5-3-5 3 1-6-4-4 6-1Z"/><path d="m253 103 2 5 6 1-4 4 1 6-5-3-5 3 1-6-4-4 6-1Z"/></g>}
    </svg>
  </div>;
}
