import { useId } from 'react';
import type { Asset } from '../api/manager';

const homeOrder = ['apartment', 'house', 'mansion'];
const carOrder = ['city-car', 'sport-car', 'super-car'];
const tierOf = (asset: Asset) => asset.category === 'arena' ? asset.level :
  Math.max(1, (asset.category === 'home' ? homeOrder : carOrder).indexOf(asset.key) + 1);

function Arena({ level, metal, glass }: { level: number; metal: string; glass: string }) {
  const top = 90 - level * 7;
  return <>
    <path d="M22 139 207 106 305 148 119 187Z" fill="#1b304a" stroke="#45617e" />
    <path d={`M38 ${top + 39} 217 ${top + 10} 286 ${top + 40}V148L111 178 38 146Z`} fill={metal} stroke="#8ca9bb" />
    <path d={`M38 ${top + 39} 111 ${top + 69} 286 ${top + 40}V148L111 178V${top + 69}`} fill="#14283d" stroke="#456d8d" />
    {Array.from({ length: level + 2 }, (_, row) => <path key={row} d={`M113 ${top + 78 + row * 7} 281 ${top + 50 + row * 7}`} stroke={row % 2 ? '#36b3ef' : '#60829b'} strokeWidth="4" />)}
    <path d={`M30 ${top + 39}Q94 ${top - 9} 205 ${top + 3}L294 ${top + 39}Q214 ${top + 82} 109 ${top + 75}Z`} fill={metal} stroke="#bee0ee" strokeWidth="2" />
    <path d={`M60 ${top + 35}Q120 ${top + 7} 199 ${top + 18}L260 ${top + 41}Q199 ${top + 66} 113 ${top + 59}Z`} fill="#152d43" stroke="#50c5ed" strokeWidth="3" />
    <path d={`M78 ${top + 36}Q132 ${top + 17} 193 ${top + 25}L242 ${top + 41}Q179 ${top + 60} 119 ${top + 51}Z`} fill={glass} />
    {[0, 1, 2, 3, 4].map(i => <path key={i} d={`M${110 + i * 25} ${top + 20 + i * 2} ${87 + i * 31} ${top + 51 + i % 2 * 5}`} stroke="#c1efff" strokeOpacity=".55" />)}
    <path d="M145 151 194 143V162L145 171Z" fill="#69dcff" stroke="#213d55" strokeWidth="3" />
    <path d="M169 147V166M146 159 192 151" stroke="#20445e" strokeWidth="2" />
    {level >= 2 && <path d={`M48 ${top + 25}V${top - 15}M278 ${top + 27}V${top - 13}`} stroke="#819dad" strokeWidth="4" />}
    {level >= 2 && <g fill="#e0f8ff"><rect x="34" y={top - 20} width="28" height="8" rx="2" /><rect x="264" y={top - 18} width="28" height="8" rx="2" /></g>}
    {level >= 4 && <g fill="#ffd269"><path d={`M78 ${top + 16}V${top - 10}l23 4-23 7M238 ${top + 18}V${top - 8}l23 4-23 7`} /><path d={`M106 ${top + 74} 286 ${top + 44}`} stroke="#ffd269" strokeWidth="3" /></g>}
    <text x="180" y={top + 93} fill="#e8faff" fontSize="11" fontWeight="900" transform={`rotate(-9 180 ${top + 93})`}>ASA ARENA</text>
  </>;
}

function Residence({ tier, metal, glass }: { tier: number; metal: string; glass: string }) {
  const tall = tier === 1;
  return <>
    <path d="M27 143 184 112 302 158 144 193Z" fill="#284a46" stroke="#527d77" />
    <path d="M78 160 192 138 279 170 165 191Z" fill="#7d929a" />
    <path d={`M72 ${tall ? 41 : 83} 190 ${tall ? 23 : 60} 255 ${tall ? 47 : 86}V149L137 174 72 149Z`} fill={metal} stroke="#bac8d2" />
    <path d={`M137 ${tall ? 65 : 107} 255 ${tall ? 47 : 86}V149L137 174Z`} fill="#263e51" />
    <path d={`M65 ${tall ? 41 : 82} 188 ${tall ? 18 : 56} 262 ${tall ? 46 : 84} 137 ${tall ? 71 : 111}Z`} fill="#7392a5" stroke="#d9e5eb" strokeWidth="2" />
    {Array.from({ length: tall ? 4 : 2 }, (_, row) => <g key={row}>
      {[0, 1, 2, 3].map(col => <path key={col} d={`M${147 + col * 25} ${(tall ? 78 : 120) + row * 21 - col * 5}l18-3v13l-18 3Z`} fill={glass} stroke="#648a9e" />)}
      <path d={`M83 ${(tall ? 69 : 102) + row * 21}l39 15v13l-39-15Z`} fill={glass} stroke="#648a9e" />
    </g>)}
    <path d="M175 147 199 142V160L175 165Z" fill="#e6c982" /><path d="M187 145V162" stroke="#67634e" strokeWidth="2" />
    {tier >= 2 && <><path d="M35 130 85 120 122 136V165L71 176 35 161Z" fill="#a9b9bf" /><path d="M71 141 122 131V165L71 176Z" fill="#4c6d83" /><path d="M29 130 85 117 129 134 71 147Z" fill="#d5e0df" /><path d="M78 150 114 142V162L78 170Z" fill={glass} /></>}
    {tier === 3 && <><path d="M211 169 258 158 288 169 240 181Z" fill="#44d6e7" stroke="#dae9df" strokeWidth="4" /><path d="M84 77 139 97 245 77" stroke="#e2d2ad" strokeWidth="4" /><path d="M145 95V101M169 90V96M194 85V91M219 80V86" stroke="#fff0c8" strokeWidth="2" /></>}
    {[40, 278].map((x, i) => <g key={x} transform={`translate(${x} ${137 + i * 10})`}><path d="M0 0V19" stroke="#98afa3" strokeWidth="3" /><path d="M-10 4Q-14-10 0-22 14-10 10 4Z" fill="#467f67" /><path d="M-7-1 0-17" stroke="#79b292" /></g>)}
  </>;
}

function Vehicle({ tier, metal, glass }: { tier: number; metal: string; glass: string }) {
  const roof = tier === 1 ? 70 : tier === 2 ? 82 : 88;
  return <>
    <path d="M24 155 239 132 302 163 87 190Z" fill="#223249" stroke="#485c77" />
    {[84, 239].map(x => <g key={x} transform={`translate(${x} 150) rotate(-7)`}><ellipse rx="22" ry="26" fill="#090f19" stroke="#728293" strokeWidth="3" /><ellipse rx="13" ry="17" fill="#203044" stroke="#a9bfce" strokeWidth="2" />{[0, 60, 120].map(a => <path key={a} d="M0-15V15" transform={`rotate(${a})`} stroke="#c0d0db" strokeWidth="2" />)}<ellipse rx="4" ry="5" fill="#f5ba50" /></g>)}
    <path d={`M30 128 61 104 114 ${roof} 194 ${roof - 4} 239 106 282 120 291 148 263 158Q258 123 240 124T214 163L109 173Q109 130 84 127T60 163L30 150Z`} fill={metal} stroke="#b9d7e8" strokeWidth="1.5" />
    <path d={`M73 105 120 ${roof + 6} 185 ${roof + 2} 222 108 154 119Z`} fill={glass} stroke="#071c30" strokeWidth="3" />
    <path d={`M139 ${roof + 5} 150 117M70 112 65 127M156 122 151 160 207 152 216 119`} stroke="#365675" strokeWidth="2" fill="none" />
    <path d="M35 134 59 132M265 132 285 128" stroke="#dcf9ff" strokeWidth="6" />
    <path d="M36 146 61 146M267 149 285 143" stroke="#0a1d30" strokeWidth="5" />
    <path d="M115 165 211 154" stroke="#c8e5f4" strokeWidth="2" />
    <path d="M163 128 176 126" stroke="#d9eff7" strokeWidth="3" />
    {tier === 3 && <><path d="M250 114V98M270 119V102" stroke="#9fbbd1" strokeWidth="4" /><path d="M233 96 273 91 292 101 251 107Z" fill="#151e31" stroke="#95adc1" /><path d="M110 100 135 87 148 87 123 103Z" fill="#111f32" /></>}
  </>;
}

/** Geometry is driven only by catalog keys and server-confirmed ownership/level. */
export function EstateArt({ asset, preview = false, animate = false }: { asset: Asset; preview?: boolean; animate?: boolean }) {
  const id = useId().replace(/:/g, '');
  const level = preview ? Math.max(1, asset.level) : asset.level;
  const tier = asset.category === 'arena' ? level : tierOf(asset);
  const accent = asset.category === 'arena' ? '#4cc5ff' : asset.category === 'home' ? '#c1d4df' : ['#7dabb9', '#248fff', '#f3ae47'][tier - 1];
  return <svg className={`estate-art${animate ? ' estate-reveal' : ''}`} viewBox="0 0 320 210" width="320" height="210" role="img"
    aria-label={`${asset.name}: ${asset.level ? `во владении, уровень ${asset.level}` : preview ? 'предпросмотр покупки' : 'ещё не приобретён'}`}
    data-asset={asset.key} data-level={asset.level} data-tier={tier}>
    <defs>
      <linearGradient id={`${id}-metal`} x1="0" y1="0" x2=".7" y2="1"><stop stopColor="#effaff" /><stop offset=".35" stopColor={accent} /><stop offset="1" stopColor="#35506f" /></linearGradient>
      <linearGradient id={`${id}-glass`} x2="1" y2="1"><stop stopColor="#c1f0f8" /><stop offset=".45" stopColor="#3b83a1" /><stop offset="1" stopColor="#122e4b" /></linearGradient>
    </defs>
    <ellipse cx="165" cy="174" rx="131" ry="20" fill="#000" opacity=".24" />
    {level === 0 ? <g><path d="M24 143 185 110 297 154 136 188Z" fill="#14233a" stroke="#59738c" strokeDasharray="5 5" /><path d="M85 144 137 165 237 145M137 165V178" fill="none" stroke="#3b526c" /><text x="157" y="151" textAnchor="middle" fill="#8099b1" fontSize="11">{asset.category === 'arena' ? 'Участок арены' : asset.category === 'home' ? 'Дом не выбран' : 'Гараж пуст'}</text></g> :
      <g className="estate-model" key={`${asset.key}-${asset.level}`}>
        {asset.category === 'arena' ? <Arena level={tier} metal={`url(#${id}-metal)`} glass={`url(#${id}-glass)`} /> : asset.category === 'home' ? <Residence tier={tier} metal={`url(#${id}-metal)`} glass={`url(#${id}-glass)`} /> : <Vehicle tier={tier} metal={`url(#${id}-metal)`} glass={`url(#${id}-glass)`} />}
      </g>}
  </svg>;
}

export function EmpireScene({ assets, changed }: { assets: Asset[]; changed?: string }) {
  const select = (category: Asset['category']) => assets.filter(a => a.category === category && a.level > 0).sort((a, b) => tierOf(b) - tierOf(a))[0] ?? assets.find(a => a.category === category);
  const arena = select('arena'), home = select('home'), car = select('car');
  return <div className="empire-scene" aria-label="Твои владения в ASA City">
    <svg className="empire-ground" viewBox="0 0 640 340" aria-hidden="true"><path d="M20 208 344 97 623 223 311 334Z" fill="#13243a" stroke="#34516f" /><path d="M65 227 361 123M185 280 488 175" stroke="#253c53" strokeWidth="16" /><path d="M65 227 361 123M185 280 488 175" stroke="#7890a4" strokeDasharray="8 10" /><path d="M150 167 460 276" stroke="#354a60" strokeWidth="15" /><path d="M150 167 460 276" stroke="#95a0a5" strokeDasharray="9 10" /></svg>
    {arena && <div className="empire-arena"><EstateArt asset={arena} animate={changed === arena.key} /></div>}
    {home && <div className="empire-home"><EstateArt asset={home} animate={changed === home.key} /></div>}
    {car && <div className="empire-car"><EstateArt asset={car} animate={changed === car.key} /></div>}
  </div>;
}
