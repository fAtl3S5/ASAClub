import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { lookColors, useLook, type CompanionLook } from './companionCustom';
import type { CompanionAction } from './Companion3DScene';
import PetSpecies, { EyeColor } from './CompanionPets';
import './CompanionArt.css';
import './CompanionTricks.css';
import './CompanionLife.css';

/**
 * Companions drawn in the ASA brand language: cobalt, white and a touch of gold, flat gloss, large friendly eyes.
 * One SVG per species, animated with CSS only (breathing, blinking, tricks), so the home screen costs no WebGL context.
 */
export interface CompanionArtProps {
  look?: CompanionLook;
  petKey?: string | null;
  skinKey?: string | null;
  accessoryKey?: string | null;
  bowlKey?: string | null;
  stageKey?: string | null;   // the scene under the companion (pet_stage_*)
  action?: CompanionAction | 'pet' | null;
  actionToken?: number;
  className?: string;
  compact?: boolean;
  interactive?: boolean;
  label?: string;
  onInteract?: () => void;
  /** How the companion feels: it changes the breathing, the eyes and the idle moves. */
  mood?: 'happy' | 'calm' | 'wait';
  /** The big stage of the companion page: eyes follow the finger, a rim light, a reflection on the ice. */
  lively?: boolean;
}

const SKINS: Record<string, [string, string]> = {
  default: ['#2f69e5', '#123998'], neon: ['#3fd18b', '#0f6b4a'], royal: ['#8a7bff', '#3b2fa8'], crimson: ['#f0556b', '#8e1f33'],
  solar: ['#f5b53a', '#b26f0b'], glacier: ['#56d0d0', '#1d7c86'], graphite: ['#5b6b80', '#222c3a'],
  aurora: ['#6fe3c9', '#6b4fd8'], gold: ['#ffd76a', '#b8860b'],
};
const BOWLS: Record<string, string> = { titanium: '#aeb6c6', aurora: '#5ee3c2', champion: '#e8c77f', carbon: '#3a3f4b', porcelain: '#f4f6fb', pulse: '#7f9cff' };
const W = '#f4f6fb', INK = '#0a1330', GOLD = '#d9b25f', GOLD2 = '#f1d48f', GLOW = '#7f9cff';
const T = (x: number, y: number) => `translate(${x} ${y})`;
function Accessory({ k, c1 }: { k: string; c1: string }): ReactNode {
  switch (k) {
    case 'visor': return <rect x="26" y="40" width="68" height="16" rx="8" fill="#7fe6ff" opacity=".42" stroke="#bdf3ff" strokeWidth="1.4" />;
    case 'medal': return <g><path d="M52 90l6 12 4-12z" fill={c1} /><circle cx="60" cy="104" r="7" fill={GOLD} stroke={GOLD2} strokeWidth="1.6" /></g>;
    case 'captain': return <g><circle cx="38" cy="92" r="8" fill={GOLD} stroke={GOLD2} strokeWidth="1.6" /><text x="38" y="96" fontSize="11" fontWeight="800" textAnchor="middle" fill="#4a3200" fontFamily="Oswald, sans-serif">C</text></g>;
    case 'scarf': return <g><path d="M34 88q26 12 52 0v9q-26 12-52 0z" fill={W} /><path d="M34 88q26 12 52 0v3q-26 12-52 0z" fill="#b8c7ea" /><rect x="72" y="92" width="11" height="20" rx="5" fill={W} /></g>;
    case 'headset': return <g fill="none" stroke={GOLD} strokeWidth="4" strokeLinecap="round"><path d="M26 54C24 22 96 22 94 54" /><path d="M94 56q0 12-14 14" strokeWidth="2.6" /></g>;
    case 'jetpack': return <g><rect x="16" y="66" width="10" height="26" rx="5" fill="#3a4a66" /><rect x="94" y="66" width="10" height="26" rx="5" fill="#3a4a66" /><path className="ca-flame" d="M21 94q-5 12 0 18 5-6 0-18zM99 94q-5 12 0 18 5-6 0-18z" fill="#ffb14a" /></g>;
    case 'ushanka': return <g><path d="M30 44q30-30 60 0v8H30z" fill="#6b4b2a" /><path d="M30 44q30-22 60 0" fill="none" stroke="#a37b4f" strokeWidth="5" strokeLinecap="round" /><path d="M30 50q-6 6-4 18 6-4 10-10zM90 50q6 6 4 18-6-4-10-10z" fill="#a37b4f" /><circle cx="60" cy="40" r="4.5" fill={GOLD} stroke={GOLD2} strokeWidth="1.2" /></g>;
    case 'glasses': return <g><path d="M30 48h60" stroke="#2b2f3a" strokeWidth="2.4" /><path d="M34 48q0 13 12 13t12-13zM62 48q0 13 12 13t12-13z" fill="#8fd6ff" opacity=".85" stroke="#2b2f3a" strokeWidth="2" /><path d="M38 51q6-2 12 0M66 51q6-2 12 0" stroke="#fff" strokeWidth="1.6" opacity=".8" /></g>;
    case 'santa': return <g><path d="M30 46q6-30 50-28 12 6 6 26z" fill="#d8352b" /><path d="M28 44q32-10 62 2v10H28z" fill={W} /><circle cx="86" cy="22" r="7" fill={W} /><path d="M30 46q6-30 50-28" fill="none" stroke="#ff8a80" strokeWidth="2" opacity=".6" /></g>;
    case 'beard': return <g><path d="M34 70q4 22 26 26 22-4 26-26-8 10-26 8-18 2-26-8z" fill="#3b2a1a" /><path d="M40 74q6 12 20 14 14-2 20-14" fill="none" stroke="#6b4b2a" strokeWidth="2" /><path d="M48 66q12 6 24 0" fill="none" stroke="#3b2a1a" strokeWidth="4" strokeLinecap="round" /></g>;
    case 'crown': return <g className="ca-crown"><path d="M34 42l8-14 10 10 8-16 8 16 10-10 8 14-4 10H38z" fill={GOLD} stroke={GOLD2} strokeWidth="1.6" strokeLinejoin="round" /><rect x="38" y="48" width="44" height="6" fill="#b8860b" /><circle cx="60" cy="36" r="3" fill="#ff5a7a" /><circle cx="47" cy="42" r="2.4" fill="#5ee3ff" /><circle cx="73" cy="42" r="2.4" fill="#5ee3ff" /></g>;
    default: return null;
  }
}

function Aura({ kind, tint }: { kind: string; tint: string }) {
  const dots = [[22, 30], [96, 24], [14, 70], [104, 64], [30, 100], [90, 96], [60, 12]];
  if (kind === 'glow') return <g className="ca-aura ca-aura-glow"><circle cx="60" cy="64" r="50" fill={tint} opacity=".28" /><circle cx="60" cy="64" r="36" fill={tint} opacity=".2" /></g>;
  return <g className={'ca-aura ca-aura-' + kind} fill={kind === 'embers' ? '#ff8a3c' : kind === 'snow' ? '#eaf3ff' : tint}>
    {dots.map(([x, y], i) => kind === 'sparks'
      ? <path key={i} style={{ animationDelay: `${i * 0.35}s` }} d={`M${x} ${y - 4}l1.200 2.800 2.800 1.200-2.800 1.200L${x} ${y + 4}l-1.200-2.800-2.800-1.200 2.800-1.200z`} />
      : <circle key={i} style={{ animationDelay: `${i * 0.45}s` }} cx={x} cy={y} r={kind === 'snow' ? 1.800 : 1.500} />)}
  </g>;
}

const PETS = new Set(['hockey_robot', 'polar_bear', 'goalie_penguin', 'white_wolf', 'horse', 'snowman', 'bison', 'mammoth', 'snow_leopard', 'ember', 'dragon', 'atlant']);
const DURATION: Record<string, number> = { wave: 1600, hop: 1250, turn: 1450, feed: 3400, celebrate: 1800, signature: 2400, pet: 1600 };

export default function CompanionArt({ petKey, skinKey, accessoryKey, bowlKey, stageKey, action, actionToken, className = '', compact, interactive = true, label = 'Компаньон', onInteract, look, mood, lively }: CompanionArtProps) {
  const uid = useId().replace(/:/g, '');
  const key = petKey && PETS.has(petKey) ? petKey : 'hockey_robot';
  const stored = useLook(key);
  const merged = look ? { ...stored, ...look } : stored;
  const colors = lookColors(merged);
  const aura = merged.aura || 'none';
  const skinName = skinKey?.replace('pet_skin_', '') || 'default';
  const paidSkin = skinName !== 'default' && !!SKINS[skinName];
  // a bought skin always wins for the body colour; the free palette applies to the standard coat
  const [c1, c2] = paidSkin ? SKINS[skinName] : colors.body || SKINS[skinName] || SKINS.default;
  const bowl = BOWLS[bowlKey?.replace('pet_bowl_', '') || ''] || '#8fa4d6';
  const stage = stageKey?.replace('pet_stage_', '') || '';
  const [motion, setMotion] = useState<string>('idle');
  const timer = useRef<number>();
  useEffect(() => {
    if (!action) return;
    setMotion(action);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMotion('idle'), DURATION[action] || 1500);
    return () => window.clearTimeout(timer.current);
  }, [action, actionToken]);
  const moodRef = useRef(mood);
  moodRef.current = mood;
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    // idle life: now and then the companion looks around; a happy one also hops or waves, a waiting one mostly sits still
    const id = window.setInterval(() => setMotion(current => {
      if (current === 'look') return 'idle';
      if (current !== 'idle') return current;
      const roll = Math.random();
      if (moodRef.current === 'happy') return roll < .4 ? 'look' : roll < .55 ? 'hop' : roll < .7 ? 'wave' : 'idle';
      if (moodRef.current === 'wait') return roll < .25 ? 'look' : 'idle';
      return roll < .5 ? 'look' : 'idle';
    }), 5200);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    if (motion !== 'hop' && motion !== 'wave') return;
    // the idle hop and wave end by themselves (an action from the page has its own timer above)
    const end = window.setTimeout(() => setMotion(current => current === motion ? 'idle' : current), DURATION[motion]);
    return () => window.clearTimeout(end);
  }, [motion]);
  // the eyes follow the finger or the mouse: two CSS variables on the root, no re-render
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = root.current;
    if (!lively || !node || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let rest = 0;
    const onMove = (event: PointerEvent) => {
      const box = node.getBoundingClientRect();
      const dx = event.clientX - (box.left + box.width / 2), dy = event.clientY - (box.top + box.height * .42);
      const far = Math.max(40, Math.hypot(dx, dy));
      node.style.setProperty('--gaze-x', (dx / far * 1.6).toFixed(2));
      node.style.setProperty('--gaze-y', (dy / far * 1.2).toFixed(2));
      window.clearTimeout(rest);
      rest = window.setTimeout(() => { node.style.setProperty('--gaze-x', '0'); node.style.setProperty('--gaze-y', '0'); }, 2600);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onMove, { passive: true });
    return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerdown', onMove); window.clearTimeout(rest); };
  }, [lively]);
  const accessory = accessoryKey?.replace('pet_accessory_', '') || '';
  return <div ref={root} className={`companion-3d companion-art ${compact ? 'companion-3d--compact' : ''} ${lively ? 'companion-art--lively' : ''} ${className}`.trim()} data-mood={mood} data-pet-key={key} data-companion-state={motion} data-aura={aura} data-stage={stage || undefined} data-skin={skinName} data-view="front">
    <svg viewBox="0 0 120 120" role="img" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={uid + 'b'} x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor={c1} /><stop offset="1" stopColor={c2} /></linearGradient>
        <linearGradient id={uid + 'l'} x1="0" y1="0" x2="0.5" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#c3d1f2" /></linearGradient>
        <linearGradient id={uid + 'd'} x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stopColor="#223a86" /><stop offset="1" stopColor="#0a1330" /></linearGradient>
        <linearGradient id={uid + 'beam'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fe6ff" stopOpacity=".5" /><stop offset="1" stopColor="#7fe6ff" stopOpacity="0" /></linearGradient>
        <radialGradient id={uid + 'eye'} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#bfeaff" /><stop offset="1" stopColor="#3f78f0" /></radialGradient>
      </defs>
      {stage === 'ice' && <g className="ca-stage"><ellipse cx="60" cy="112" rx="52" ry="8" fill="#dfe9f6" /><ellipse cx="60" cy="112" rx="52" ry="8" fill="none" stroke="#2b5fe0" strokeWidth="1.2" opacity=".7" /><circle cx="60" cy="112" r="9" fill="none" stroke="#e23b3b" strokeWidth="1.2" /><path d="M20 112h80" stroke="#e23b3b" strokeWidth="1" opacity=".6" /></g>}
      {stage === 'arena' && <g className="ca-stage"><path d="M0 0h120v40H0z" fill="#0a1330" /><path d="M6 0l26 44H0zM114 0L88 44h32z" fill="#7f9cff" opacity=".22" /><circle cx="6" cy="2" r="3" fill="#ffe08a" /><circle cx="114" cy="2" r="3" fill="#ffe08a" /><ellipse cx="60" cy="112" rx="54" ry="8" fill="#1b2a56" /><ellipse cx="60" cy="112" rx="54" ry="8" fill="none" stroke="#5a88eb" strokeWidth="1.2" /><path d="M0 20h120" stroke="#5a88eb" strokeWidth="1" opacity=".35" strokeDasharray="3 3" /></g>}
      {stage === 'cup' && <g className="ca-stage"><rect x="20" y="100" width="80" height="14" rx="3" fill="#3a2a05" /><rect x="26" y="96" width="68" height="6" rx="2" fill={GOLD} /><path d="M100 70h10v12a5 5 0 0 1-10 0z" fill={GOLD} stroke={GOLD2} strokeWidth="1.2" /><rect x="103" y="82" width="4" height="8" fill={GOLD2} /><rect x="99" y="90" width="12" height="4" rx="1" fill={GOLD2} /><g fill="#dfe9f6">{[[14, 30], [30, 18], [96, 26], [108, 48], [8, 60], [112, 14]].map(([x, y], i) => <rect key={i} x={x} y={y} width="3" height="5" transform={`rotate(${i * 40} ${x} ${y})`} />)}</g></g>}
      {stage === 'cosmos' && <g className="ca-stage"><rect x="0" y="0" width="120" height="120" fill="#060a1f" rx="0" /><g className="ca-stage-stars" fill="#fff">{[[8, 10], [30, 6], [52, 14], [78, 8], [104, 18], [112, 44], [10, 50], [26, 96], [98, 100], [70, 4]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 1.6 : 1} />)}</g><circle cx="98" cy="30" r="10" fill="#8a7bff" /><ellipse cx="98" cy="30" rx="15" ry="4" fill="none" stroke="#c9beff" strokeWidth="1.4" transform="rotate(-18 98 30)" /><ellipse cx="60" cy="112" rx="50" ry="8" fill="#2a2360" /><ellipse cx="60" cy="112" rx="50" ry="8" fill="none" stroke="#8a7bff" strokeWidth="1.2" /></g>}
      {lively && <g className="ca-floor" aria-hidden="true">
        <defs><clipPath id={uid + 'fl'}><ellipse cx="60" cy="113" rx="50" ry="7" /></clipPath>
          <radialGradient id={uid + 'sp'} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#bfe0ff" stopOpacity=".5" /><stop offset="1" stopColor="#bfe0ff" stopOpacity="0" /></radialGradient></defs>
        {!stage && <><ellipse cx="60" cy="113" rx="50" ry="7" fill="#1d2f66" /><ellipse cx="60" cy="113" rx="50" ry="7" fill={`url(#${uid}sp)`} /><ellipse cx="60" cy="113" rx="50" ry="7" fill="none" stroke="#7fa6ff" strokeWidth=".8" opacity=".5" /></>}
        <g clipPath={`url(#${uid}fl)`}><use href={`#${uid}pet`} transform="translate(0 222) scale(1 -1)" opacity=".2" /></g>
      </g>}
      <ellipse cx="60" cy="113" rx="36" ry="5" fill="#000" opacity=".4" className="ca-shadow" />
      {aura !== 'none' && <Aura kind={aura} tint={colors.accent || c1} />}
      <EyeColor.Provider value={colors.eye}><g className="ca-pet" id={uid + 'pet'}><PetSpecies k={key} c1={c1} c2={c2} g={uid} accent={colors.accent} tinted={!!colors.body || skinKey !== 'default' && !!skinKey} />{accessory && <Accessory k={accessory} c1={c1} />}</g></EyeColor.Provider>
      <g className="ca-bowl"><ellipse cx="97" cy="107" rx="14" ry="5" fill={bowl} /><path d="M83 104q14 12 28 0z" fill={bowl} /><ellipse cx="97" cy="104" rx="12" ry="3" fill="#0a1330" opacity=".55" /><circle className="ca-kibble" cx="94" cy="103" r="2" fill={GOLD} /><circle className="ca-kibble" cx="100" cy="102.5" r="2" fill={GOLD2} />
        <g className="ca-feed-pile"><circle cx="97" cy="101" r="2.2" fill={GOLD} /><circle cx="91" cy="102.5" r="1.8" fill={GOLD2} /><circle cx="103" cy="102" r="1.8" fill={GOLD} /><circle cx="97" cy="98.5" r="1.9" fill={GOLD2} /></g>
      </g>
      <g className="ca-feed-fx" aria-hidden="true">
        <g className="ca-crumbs"><circle cx="86" cy="96" r="1.3" fill={GOLD} /><circle cx="92" cy="92" r="1.1" fill={GOLD2} /><circle cx="100" cy="94" r="1.2" fill={GOLD} /><circle cx="106" cy="97" r="1" fill={GOLD2} /></g>
        <g className="ca-hearts"><path d="M60 30c-3-5-10-3-8 3 1 3 5 6 8 8 3-2 7-5 8-8 2-6-5-8-8-3z" fill="#ff6b8a" /><path d="M78 24c-2-4-8-2-6 2 1 2 4 5 6 6 2-1 5-4 6-6 2-4-4-6-6-2z" fill="#ff8aa3" /><path d="M42 26c-2-4-8-2-6 2 1 2 4 5 6 6 2-1 5-4 6-6 2-4-4-6-6-2z" fill="#ff8aa3" /></g>
        <g className="ca-zzz" fill="#cfe0ff" fontFamily="Oswald, sans-serif" fontWeight="700"><text x="84" y="34" fontSize="9">z</text><text x="91" y="26" fontSize="7">z</text><text x="96" y="20" fontSize="5">z</text></g>
        <g className="ca-yum"><path d="M60 14l2 5 5 1-4 3 1 5-4-2-4 2 1-5-4-3 5-1z" fill={GOLD} /><path d="M80 12l1.4 3.4 3.6.7-2.8 2 .7 3.6-2.9-1.5-2.9 1.5.7-3.6-2.8-2 3.6-.7z" fill={GOLD2} /><path d="M40 12l1.4 3.4 3.6.7-2.8 2 .7 3.6-2.9-1.5-2.9 1.5.7-3.6-2.8-2 3.6-.7z" fill={GOLD2} /></g>
      </g>
    </svg>
    {interactive && <button type="button" className="companion-3d-hit" onClick={() => onInteract?.()} aria-label={`${label}. Поздороваться`} title="Поздороваться с компаньоном" />}
  </div>;
}
