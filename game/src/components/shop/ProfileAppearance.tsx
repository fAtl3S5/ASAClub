import CompanionEmblem from './CompanionEmblem';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { FeedBowl } from '../home/StatIcons';
import { request } from '../../api/client';
import Companion3D, { type CompanionAction } from './Companion3D';
import './ProfileAppearance.css';

export type AppearanceTheme = 'ice' | 'storm' | 'aurora';
export interface ProfileAppearanceData {
  pack_key: string | null;
  theme: AppearanceTheme | null;
  pet_owned: boolean;
  pet_key: string | null;
  pet_name: string | null;
  pet_equipped: boolean;
  pet_last_fed_at: string | null;
  pet_next_feed_at: string | null;
  pet_can_feed: boolean;
  pet_bond_xp: number;
  pet_bond_level: number;
  pet_level_xp: number;
  pet_next_level_xp: number;
  pet_mood: 'рад' | 'спокоен' | 'ждёт внимания' | null;
  pet_title: string;
  pet_boost_cost: number;
  pet_skin_key: string | null;
  pet_accessory_key: string | null;
  pet_bowl_key: string | null;
  pet_stage_key: string | null;
  frame_key: string | null;
  scene_key: string | null;
  celebration_key: string | null;
  title_key: string | null;
  title: string | null;
  xp_boost_until: string | null;
}

/** The win animation of the games is read without a request: the last known choice is kept on the phone. */
export const CELEBRATION_KEY = 'asa.celebration';
export function rememberCelebration(key: string | null | undefined) {
  try { if (key) localStorage.setItem(CELEBRATION_KEY, key); else localStorage.removeItem(CELEBRATION_KEY); } catch { /* storage may be unavailable */ }
}

function normalizeAppearance(payload: unknown): ProfileAppearanceData | null {
  if (!payload || typeof payload !== 'object') return null;
  const envelope = payload as Record<string, unknown>;
  const value = 'appearance' in envelope ? envelope.appearance : envelope;
  if (!value || typeof value !== 'object') return null;
  const data = value as Record<string, unknown>;
  return {
    pack_key: typeof data.pack_key === 'string' && data.pack_key.trim() ? data.pack_key.slice(0, 128) : null,
    theme: data.theme === 'ice' || data.theme === 'storm' || data.theme === 'aurora' ? data.theme : null,
    pet_owned: data.pet_owned === true,
    pet_key: typeof data.pet_key === 'string' ? data.pet_key : null,
    pet_name: typeof data.pet_name === 'string' ? data.pet_name.trim().slice(0, 48) : null,
    pet_equipped: data.pet_owned === true && data.pet_equipped === true,
    pet_last_fed_at: typeof data.pet_last_fed_at === 'string' ? data.pet_last_fed_at : null,
    pet_next_feed_at: typeof data.pet_next_feed_at === 'string' ? data.pet_next_feed_at : null,
    pet_can_feed: data.pet_can_feed === true,
    pet_bond_xp: typeof data.pet_bond_xp === 'number' ? Math.max(0, data.pet_bond_xp) : 0,
    pet_bond_level: typeof data.pet_bond_level === 'number' ? Math.max(0, data.pet_bond_level) : 0,
    pet_level_xp: typeof data.pet_level_xp === 'number' ? Math.max(0, data.pet_level_xp) : 0,
    pet_next_level_xp: typeof data.pet_next_level_xp === 'number' ? Math.max(1, data.pet_next_level_xp) : 50,
    pet_mood: data.pet_mood === 'рад' || data.pet_mood === 'спокоен' || data.pet_mood === 'ждёт внимания' ? data.pet_mood : null,
    pet_title: typeof data.pet_title === 'string' ? data.pet_title : 'Новичок',
    pet_boost_cost: typeof data.pet_boost_cost === 'number' ? data.pet_boost_cost : 2,
    pet_skin_key: typeof data.pet_skin_key === 'string' ? data.pet_skin_key : null,
    pet_accessory_key: typeof data.pet_accessory_key === 'string' ? data.pet_accessory_key : null,
    pet_bowl_key: typeof data.pet_bowl_key === 'string' ? data.pet_bowl_key : null,
    pet_stage_key: typeof data.pet_stage_key === 'string' ? data.pet_stage_key : null,
    frame_key: typeof data.frame_key === 'string' ? data.frame_key : null,
    scene_key: typeof data.scene_key === 'string' ? data.scene_key : null,
    celebration_key: typeof data.celebration_key === 'string' ? data.celebration_key : null,
    title_key: typeof data.title_key === 'string' ? data.title_key : null,
    title: typeof data.title === 'string' ? data.title.slice(0, 40) : null,
    xp_boost_until: typeof data.xp_boost_until === 'string' ? data.xp_boost_until : null,
  };
}

/** Call once in the page; pass the result to any number of visual components. */
export function useProfileAppearance() {
  const [appearance, setAppearance] = useState<ProfileAppearanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const pending = useRef<Promise<ProfileAppearanceData | null> | null>(null);
  useEffect(() => {
    let alive = true;
    // Keep the same promise during StrictMode's effect replay; no global user cache.
    if (!pending.current) {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 8000);
      pending.current = request<unknown>('/api/shop-collection', { signal: controller.signal })
        .then(normalizeAppearance).catch(() => null).finally(() => clearTimeout(timeout));
    }
    pending.current.then(value => { if (alive) { setAppearance(value); setLoading(false); if (value) rememberCelebration(value.celebration_key); } });
    return () => { alive = false; };
  }, []);
  return { appearance, loading };
}

export interface ProfileAppearanceProps {
  appearance: ProfileAppearanceData | null;
  children: ReactNode;
  variant?: 'home' | 'profile' | 'preview';
  className?: string;
  style?: CSSProperties;
  petImageSrc?: string;
}

type PetTrick = CompanionAction;

function PetCompanion({ appearance, live = false }: { appearance: ProfileAppearanceData; live?: boolean }) {
  const name = appearance.pet_name || 'ASA Бот';
  const [trick, setTrick] = useState<PetTrick | null>(null);
  const [trickToken, setTrickToken] = useState(0);
  const [care, setCare] = useState(appearance);
  const [feeding, setFeeding] = useState(false);
  const [feedError, setFeedError] = useState(false);
  const [burst, setBurst] = useState(0);
  const trickIndex = useRef(0);
  const clearTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => setCare(appearance), [appearance]);
  const playTrick = useCallback((forced?: PetTrick) => {
    if (!live) return;
    if (clearTimer.current) clearTimeout(clearTimer.current);
    // level 3 and up unlocks the celebration and the turn in the cycle (the companion's perk ladder)
    const base: PetTrick[] = care.pet_key && care.pet_key !== 'hockey_robot'
      ? ['signature', 'wave', 'signature', 'hop'] : ['wave', 'hop', 'signature', 'celebrate', 'turn'];
    const tricks: PetTrick[] = care.pet_bond_level >= 3 ? [...base, 'celebrate', 'turn'] : base;
    const next = forced || tricks[trickIndex.current++ % tricks.length];
    setTrick(null);
    requestAnimationFrame(() => { setTrick(next); setTrickToken(value => value + 1); });
    clearTimer.current = setTimeout(() => setTrick(null), next === 'signature' ? 2800 : 1100);
  }, [live, care.pet_key]);
  // The 3D scene owns autonomous timing; this component sends user actions only.
  useEffect(() => () => { if (clearTimer.current) clearTimeout(clearTimer.current); }, []);
  async function feed() {
    if (feeding || !care.pet_can_feed) return;
    setFeeding(true);
    setFeedError(false);
    try {
      const result = await request<{ appearance: ProfileAppearanceData }>('/api/shop-collection/pet/feed', {
        method: 'POST', body: JSON.stringify({ product_key: care.pet_key }),
      });
      setCare(result.appearance);
      playTrick('feed');
      setBurst(value => value + 1);
      setTimeout(() => setBurst(0), 1600);
    } catch { setFeedError(true); }
    finally { setFeeding(false); }
  }
  const progress = Math.min(100, Math.round((care.pet_level_xp / Math.max(1, care.pet_next_level_xp)) * 100));
  if (live) return <div className="appearance-pet appearance-pet--live" data-trick={trick || undefined} data-pet-level={care.pet_bond_level >= 15 ? 'legend' : care.pet_bond_level >= 5 ? 'partner' : undefined}
    data-skin={care.pet_skin_key?.replace('pet_skin_', '') || undefined}
    data-accessory={care.pet_accessory_key?.replace('pet_accessory_', '') || undefined}
    data-bowl={care.pet_bowl_key?.replace('pet_bowl_', '') || undefined}>
    <div className="appearance-pet-actor">
      <Companion3D petKey={care.pet_key} skinKey={care.pet_skin_key} accessoryKey={care.pet_accessory_key}
        bowlKey={care.pet_bowl_key} stageKey={care.pet_stage_key} action={trick} actionToken={trickToken} compact
        look={care.pet_bond_level >= 15 ? { aura: 'glow' } : undefined}
        mood={care.pet_mood === 'рад' ? 'happy' : care.pet_mood === 'ждёт внимания' ? 'wait' : 'calm'}
        label={`Компаньон ${name}`} onInteract={() => playTrick()} />
    </div>
    <div className="appearance-pet-meta">
      <span className="appearance-pet-overline"><CompanionEmblem petKey={care.pet_key} size={14} className="ape" />Компаньон</span>
      <strong className="appearance-pet-name">{name}</strong>
      <span className="appearance-pet-status" aria-live="polite"><i className="appearance-pet-lvl">LVL {care.pet_bond_level}</i>{feedError ? 'Попробуйте ещё раз' : care.pet_mood || 'спокоен'}</span>
      <span className="appearance-pet-progress" aria-label={`Прогресс уровня ${progress}%`}><i style={{ width: `${progress}%` }} /></span>
    </div>
    <div className="appearance-pet-side">
      <button type="button" className="appearance-pet-feed" onClick={() => void feed()} data-burst={burst || undefined}
        disabled={feeding || !care.pet_can_feed} aria-label={care.pet_can_feed ? `Покормить ${name}` : `${name} уже сыт`}>
        <span className="feed-sheen" aria-hidden="true" />
        <span className="feed-sparks" aria-hidden="true"><i /><i /><i /></span>
        <span className="feed-burst" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></span>
        <span className="appearance-pet-feed-icon" aria-hidden="true"><FeedBowl size={34} /></span>
        <span>{care.pet_can_feed ? (feeding ? 'Кормим…' : 'Кормить') : 'Сыт'}</span>
      </button>
      <Link to="/companion" className="appearance-pet-more">Прокачка</Link>
    </div>
  </div>;
  return <span className="appearance-pet" aria-label={`Компаньон: ${name}`} title={name}>
    <span className="appearance-pet-avatar" aria-hidden="true"><Companion3D petKey={care.pet_key}
      skinKey={care.pet_skin_key} accessoryKey={care.pet_accessory_key} bowlKey={care.pet_bowl_key} stageKey={care.pet_stage_key}
      compact interactive={false} /></span>
    <span className="appearance-pet-name">{name}</span>
  </span>;
}

/** Scenes behind the profile card: pure SVG, no raster assets. */
export function SceneBackdrop({ scene }: { scene: string }) {
  return <span className="appearance-backdrop appearance-scene" data-scene={scene} aria-hidden="true">
    <svg viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice">
      {scene === 'arena' && <g>
        <rect width="320" height="160" fill="#07102a" />
        {[40, 120, 200, 280].map(x => <path key={x} d={`M${x} -10 L${x - 70} 170 L${x + 70} 170 Z`} fill="#8fb4ff" opacity=".10" />)}
        {[40, 120, 200, 280].map(x => <circle key={x} cx={x} cy="0" r="7" fill="#ffe08a" />)}
        <g fill="#13224a">{Array.from({ length: 8 }, (_, i) => <rect key={i} x="0" y={78 + i * 9} width="320" height="5" />)}</g>
        <g fill="#2c4b99">{Array.from({ length: 40 }, (_, i) => <rect key={i} x={i * 8 + 2} y={80 + (i % 3) * 9} width="4" height="3" />)}</g>
        <rect y="150" width="320" height="10" fill="#dfe9f6" /><rect y="152" width="320" height="1.5" fill="#e23b3b" />
      </g>}
      {scene === 'locker' && <g>
        <rect width="320" height="160" fill="#2a1d12" />
        {Array.from({ length: 8 }, (_, i) => <g key={i}><rect x={i * 40 + 4} y="8" width="32" height="104" rx="2" fill="#5b3f26" /><rect x={i * 40 + 8} y="14" width="24" height="36" rx="1" fill="#3f2b18" /><rect x={i * 40 + 8} y="56" width="24" height="50" rx="1" fill="#3f2b18" /><circle cx={i * 40 + 30} cy="78" r="1.6" fill="#d9b25f" /></g>)}
        <rect y="118" width="320" height="42" fill="#1c130a" /><rect x="10" y="118" width="300" height="8" rx="3" fill="#8a6a44" />
        <rect x="18" y="126" width="6" height="22" fill="#6b4b2a" /><rect x="296" y="126" width="6" height="22" fill="#6b4b2a" />
        <ellipse cx="160" cy="20" rx="140" ry="30" fill="#ffd98a" opacity=".12" />
      </g>}
      {scene === 'night' && <g>
        <rect width="320" height="160" fill="#030818" />
        <g fill="#fff">{[[12, 14], [48, 30], [90, 10], [140, 26], [176, 8], [220, 22], [262, 12], [300, 34], [30, 52], [250, 48], [120, 44], [200, 50]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 4 === 0 ? 1.8 : 1} opacity={.5 + (i % 3) * .2} />)}</g>
        <circle cx="270" cy="30" r="12" fill="#eaf3ff" /><circle cx="265" cy="26" r="10" fill="#030818" />
        <path d="M0 96 L320 96 L320 160 L0 160 Z" fill="#1b3f8f" /><path d="M0 96 L320 96 L320 104 L0 104 Z" fill="#dfe9f6" />
        <path d="M160 104 L160 160" stroke="#e23b3b" strokeWidth="2" /><circle cx="160" cy="134" r="14" fill="none" stroke="#e23b3b" strokeWidth="2" />
        <rect x="0" y="100" width="320" height="60" fill="url(#iceGlow)" opacity=".5" />
        <defs><linearGradient id="iceGlow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9cc2ff" /><stop offset="1" stopColor="#1b3f8f" stopOpacity="0" /></linearGradient></defs>
      </g>}
      {scene === 'gym' && <g>
        <rect width="320" height="160" fill="#14171d" />
        <g fill="#20242c">{Array.from({ length: 10 }, (_, i) => <rect key={i} x={i * 32} y="0" width="30" height="110" />)}</g>
        <rect y="110" width="320" height="50" fill="#232a33" /><g fill="#1a1f27">{Array.from({ length: 16 }, (_, i) => <rect key={i} x={i * 20} y="110" width="18" height="50" />)}</g>
        <rect x="30" y="40" width="6" height="80" fill="#5b6b80" /><rect x="284" y="40" width="6" height="80" fill="#5b6b80" />
        <rect x="24" y="72" width="272" height="6" rx="3" fill="#aeb6c6" />
        {[36, 52, 252, 268].map(x => <rect key={x} x={x} y="56" width="12" height="38" rx="2" fill="#2b2f3a" stroke="#5b6b80" strokeWidth="1.5" />)}
        <ellipse cx="160" cy="24" rx="110" ry="18" fill="#ffffff" opacity=".07" />
      </g>}
    </svg>
  </span>;
}

/** Cosmetic container only: never computes or changes earned rank, XP or balances. */
export function ProfileAppearance({ appearance, children, variant = 'profile', className = '', style, petImageSrc }: ProfileAppearanceProps) {
  const theme = appearance?.pack_key ? appearance.theme : null;
  const hasPet = appearance?.pet_owned && appearance.pet_equipped;
  const frame = appearance?.frame_key?.replace('frame_', '') || '';
  const scene = appearance?.scene_key?.replace('scene_', '') || '';
  return <div className={`profile-appearance profile-appearance--${variant} ${className}${frame ? ` hm-frame hm-frame-${frame}` : ''}`.trim()}
    data-theme={theme || undefined} data-frame={frame || undefined} data-scene={scene || undefined} style={style}>
    {theme && !scene && <span className="appearance-backdrop" aria-hidden="true"><img src="/asa-ice-athlete.png" alt="" /></span>}
    {scene && <SceneBackdrop scene={scene} />}
    {children}
    {hasPet && appearance && <PetCompanion appearance={appearance} live={variant === 'home'} />}
  </div>;
}

export interface ProfileAppearancePreviewProps {
  appearance?: ProfileAppearanceData | null;
  theme?: AppearanceTheme;
  name?: string;
  rankLabel?: string;
  petName?: string;
  petEquipped?: boolean;
  petImageSrc?: string;
}

/** Product previews are pure and never fetch or equip anything. */
export function ProfileAppearancePreview({ appearance, theme, name = 'Атлет ASA', rankLabel = 'Ваш текущий ранг', petName = 'ASA Бот', petEquipped = false, petImageSrc }: ProfileAppearancePreviewProps) {
  const preview = appearance === undefined ? {
    pack_key: theme ? 'preview' : null, theme: theme || null,
    pet_owned: petEquipped, pet_key: petEquipped ? 'hockey_robot' : null,
    pet_equipped: petEquipped, pet_name: petName, pet_last_fed_at: null,
    pet_next_feed_at: null, pet_can_feed: true, pet_bond_xp: 0,
    pet_bond_level: petEquipped ? 1 : 0, pet_mood: petEquipped ? 'спокоен' as const : null,
    pet_level_xp: 0, pet_next_level_xp: 50, pet_title: 'Новичок', pet_boost_cost: 2, pet_skin_key: null,
    pet_accessory_key: null, pet_bowl_key: null, pet_stage_key: null, frame_key: null,
    scene_key: null, celebration_key: null, title_key: null, title: null, xp_boost_until: null,
  } : appearance;
  return <ProfileAppearance appearance={preview} variant="preview" petImageSrc={petImageSrc}>
    <div className="appearance-preview-player"><span className="appearance-preview-avatar" aria-hidden="true"><Shield size={27} /></span>
      <span><strong>{name}</strong><span className="appearance-rank">{rankLabel}</span></span>
    </div>
  </ProfileAppearance>;
}

export default ProfileAppearance;
