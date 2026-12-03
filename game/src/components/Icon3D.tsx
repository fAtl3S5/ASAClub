import { memo, useId, type CSSProperties, type ComponentType } from 'react';
import {
  Anchor, Apple, Award, Bandage, BatteryCharging, Bell, BookOpen, Bot, Brain, Briefcase, CalendarCheck, Camera, ChartColumn,
  ChessKnight, Circle, CircleCheck, CircleDot, CircleHelp, CigaretteOff, Clapperboard, ClipboardCheck, Clock, Coffee, Crown,
  Diamond, Dna, Droplet, Dumbbell, FlaskConical, Flag, Flame, Gamepad2, Gem, Gift, Hand, Handshake, Hash, Heart, HeartPulse,
  House, Key, Landmark, Layers, ListChecks, ListOrdered, Lock, Medal, Megaphone, MessagesSquare, Mic, Package, Pencil,
  PersonStanding, Pill, Rocket, Route, Ruler, Search, Settings, Shield, Shirt, ShoppingBag, Snowflake, Sparkles, Star, Swords,
  Target, Ticket, Trophy, User, Users, VenetianMask, Video, Wallet, Wrench, X, Zap,
  type LucideProps,
} from 'lucide-react';
import { XpBolt } from './home/StatIcons';
import { ICON_ALIASES, ICON_ART, ICON_GLYPHS, ICON_TONES, type Icon3DName, type IconTone } from './icon3dData';

export type { Icon3DName, IconTone } from './icon3dData';

export interface Icon3DProps {
  name: Icon3DName | string;
  size?: number;
  tone?: IconTone;
  /** auto: a plain glyph at 32px and below, the glyph on its own plate above; full / lite force one of them. */
  detail?: 'auto' | 'full' | 'lite';
  className?: string;
  style?: CSSProperties;
}

// The ASA icon set: one line family (1.9px strokes, round joins) in the arena's colours. Large icons sit on a square
// plate lit along its top edge, like the tiles they live in; small ones are the bare glyph. The hockey sticks, the puck and
// the coin are drawn here, the rest come from lucide.
type Glyph = ComponentType<LucideProps>;
const stroke = { fill: 'none', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const custom = (paths: string[], extra?: (c: string) => JSX.Element) => function CustomGlyph({ color = 'currentColor', strokeWidth = 1.9, ...rest }: LucideProps) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" {...rest as object}>
      {paths.map((d, i) => <path key={i} d={d} stroke={String(color)} {...stroke} strokeWidth={strokeWidth} />)}
      {extra?.(String(color))}
    </svg>
  );
};
const Sticks = custom(['M5 3.5 13.2 17h5.3', 'M19 3.5 10.8 17H5.5'], c => <ellipse cx="12" cy="20.2" rx="3" ry="1.2" fill={c} />);
const Puck = custom(['M4 9.5c0-1.9 3.6-3.5 8-3.5s8 1.6 8 3.5-3.6 3.5-8 3.5-8-1.6-8-3.5Z', 'M4 9.5v4.2c0 1.9 3.6 3.5 8 3.5s8-1.6 8-3.5V9.5']);
const CoinGlyph = custom(['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', 'M8.6 16.4 12 7.4l3.4 9', 'M9.3 12.9h5.4', 'M8.4 14.9h7.2']);


// Hand-drawn artwork for the two currencies: a minted gold coin and a faceted cobalt crystal.
function RichCoin({ id, ...common }: { id: string } & Record<string, unknown>) {
  return <svg {...common} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" data-rich="coin">
    <defs>
      <linearGradient id={`${id}-r`} x1="6" y1="3" x2="26" y2="29" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#fff0bd" /><stop offset=".45" stopColor="#e9c66f" /><stop offset="1" stopColor="#b9862a" /></linearGradient>
      <linearGradient id={`${id}-f`} x1="10" y1="6" x2="22" y2="27" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#f8e4aa" /><stop offset="1" stopColor="#d6a847" /></linearGradient>
    </defs>
    <circle cx="16" cy="16" r="14.6" fill={`url(#${id}-r)`} stroke="#8a5f12" strokeWidth=".9" />
    <circle cx="16" cy="16" r="11.2" fill={`url(#${id}-f)`} stroke="#a6761e" strokeWidth="1" />
    <path d="M16 8.2 22.4 23h-3l-1.1-2.9h-4.6L12.6 23h-3zM14.4 17.6h3.2L16 13.4z" fill="#8a5f12" fillRule="evenodd" />
    <path d="M7.4 11.5A10.2 10.2 0 0 1 14 6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity=".75" />
    <circle className="ri-glint" cx="23.6" cy="8.4" r="1.4" fill="#fff" />
  </svg>;
}
function RichGem({ id, ...common }: { id: string } & Record<string, unknown>) {
  return <svg {...common} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" data-rich="gem">
    <defs>
      <linearGradient id={`${id}-a`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a9e6ff" /><stop offset="1" stopColor="#4aa0ff" /></linearGradient>
      <linearGradient id={`${id}-b`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4f8dff" /><stop offset="1" stopColor="#123998" /></linearGradient>
    </defs>
    <path d="M9 4h14l7 8-14 17L2 12z" fill={`url(#${id}-b)`} stroke="#0c2a78" strokeWidth=".9" strokeLinejoin="round" />
    <path d="M9 4h14l7 8H2z" fill={`url(#${id}-a)`} />
    <path d="M2 12h28M9 4l4 8 3 17M23 4l-4 8-3 17M13 12l3-8 3 8" stroke="#ffffff" strokeOpacity=".7" strokeWidth=".9" strokeLinejoin="round" />
    <path d="M10.5 5.4 8 10" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity=".85" />
    <path className="ri-glint" d="M25 3.2v3.6M23.2 5h3.6" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
  </svg>;
}

function RichXp({ id, ...common }: { id: string } & Record<string, unknown>) {
  return <svg {...common} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" data-rich="xp">
    <defs>
      <linearGradient id={`${id}-a`} x1="16" y1="2" x2="16" y2="16" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#d4e0ff" /><stop offset="1" stopColor="#6f95ff" /></linearGradient>
      <linearGradient id={`${id}-b`} x1="16" y1="16" x2="16" y2="30" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#3f6fe0" /><stop offset="1" stopColor="#0f2f86" /></linearGradient>
    </defs>
    <path d="M16 2 29 16 16 30 3 16Z" fill={`url(#${id}-b)`} stroke="#0c2a78" strokeWidth=".9" strokeLinejoin="round" />
    <path d="M16 2 29 16H3Z" fill={`url(#${id}-a)`} />
    <path d="M3 16h26M16 2v28M9.5 9 16 16l6.5-7" stroke="#fff" strokeOpacity=".55" strokeWidth=".8" strokeLinejoin="round" />
    <path className="ri-star" d="M16 9.4l1.9 4.7 4.7 1.9-4.7 1.9L16 22.6l-1.9-4.7-4.7-1.9 4.7-1.9z" fill="#fff" />
    <path d="M7.6 12.2 12 6.6" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity=".8" />
    <path className="ri-glint" d="M25.6 3.4v3.4M23.9 5.1h3.4" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
  </svg>;
}
function RichFlame({ id, ...common }: { id: string } & Record<string, unknown>) {
  return <svg {...common} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" data-rich="fire">
    <defs>
      <linearGradient id={`${id}-o`} x1="16" y1="30" x2="16" y2="2" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#e8381f" /><stop offset=".55" stopColor="#ff7a2e" /><stop offset="1" stopColor="#ffc15a" /></linearGradient>
      <linearGradient id={`${id}-i`} x1="16" y1="29" x2="16" y2="13" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#ffb13a" /><stop offset="1" stopColor="#fff3b0" /></linearGradient>
    </defs>
    <path className="ri-flame" d="M16.6 1.6c1.6 6.6 9.6 9.6 9.6 18.1A10.2 10.2 0 0 1 16 30 10.2 10.2 0 0 1 5.8 19.7c0-4.4 2.2-7.6 4.6-9.7.1 3.5 1.2 5.6 3.4 6.2-1.4-5.6-.6-10.5 2.8-14.6Z" fill={`url(#${id}-o)`} stroke="#b8240f" strokeWidth=".8" strokeLinejoin="round" />
    <path className="ri-flame-in" d="M16 14c1.7 3.4 5.7 5.4 5.7 10a5.7 5.7 0 0 1-11.4 0c0-2.4 1.2-4.2 2.6-5.4.1 1.8.8 2.8 1.9 2.9-.8-2.8-.5-5.1 1.2-7.5Z" fill={`url(#${id}-i)`} />
    <path d="M9.6 19c.2-2.2 1.2-3.8 2.6-5" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" opacity=".55" />
  </svg>;
}

const GLYPH: Record<string, Glyph> = {
  routine: ClipboardCheck, quiz: CircleHelp, battle: Sticks, strength: Dumbbell, nutrition: Apple, recovery: BatteryCharging,
  mobility: PersonStanding, habits: ListChecks, body: Ruler, health: HeartPulse, target: Target, books: BookOpen,
  films: Clapperboard, legends: Landmark, club: Shield, manager: Briefcase, cards: Layers, chess: ChessKnight, checkers: CircleDot,
  anchor: Anchor, puck: Puck, coach: MessagesSquare, constructor: Wrench, program: CalendarCheck, video: Video, anon: VenetianMask,
  psych: Brain, rehab: Bandage, path: Route, pass: Award, home: House, play: Gamepad2, shop: ShoppingBag, ai: Bot, swords: Swords,
  spark: Sparkles, coin: CoinGlyph, xp: Zap, gem: Gem, fire: Flame, chest: Package, trophy: Trophy, crown: Crown, medal: Medal,
  medal2: Medal, medal3: Medal, lock: Lock, check: CircleCheck, star: Star, key: Key, bolt: Zap, clock: Clock, snow: Snowflake,
  heart: Heart, flag: Flag, gift: Gift, ticket: Ticket, user: User, search: Search, edit: Pencil, camera: Camera, bell: Bell,
  close: X, mic: Mic, drop: Droplet, wallet: Wallet, people: Users, chart: ChartColumn, dot: Circle, whistle: Megaphone,
  jersey: Shirt, dna: Dna, glove: Hand, gear: Settings, rocket: Rocket, handshake: Handshake, sequence: ListOrdered,
  numbers: Hash, lab: FlaskConical, supplement: Pill, caffeine: Coffee, tobacco: CigaretteOff,
};

const BRAND_TONE = ['#ffffff', '#f4f4f2', '#6f95ec', '#2a5cc6'] as const;
const GOLD_GLYPHS = new Set(['coin', 'trophy', 'crown', 'medal', 'medal2', 'medal3', 'chest', 'gift', 'ticket']);

function own<T extends object>(values: T, key: string): T[keyof T] | undefined {
  return Object.prototype.hasOwnProperty.call(values, key) ? values[key as keyof T] : undefined;
}

export const Icon3D = memo(function Icon3D({ name, size = 24, tone, detail = 'auto', className, style }: Icon3DProps) {
  const reactId = useId();
  const id = `asai-${reactId.replace(/[^a-zA-Z0-9_-]/g, c => `-${c.charCodeAt(0).toString(16)}-`)}`;
  const resolved = String(own(ICON_ALIASES, name) ?? name);
  const line = own(ICON_GLYPHS, resolved);
  const art = own(ICON_ART, resolved);
  const pixels = Number.isFinite(size) && size > 0 ? size : 24;
  const plate = !line && (detail === 'full' || (detail === 'auto' && pixels > 32));
  const toneName: IconTone = tone && own(ICON_TONES, tone) ? tone : (art?.primary as IconTone | undefined) ?? 'ice';
  // the brand book is black, white and one blue: every icon is drawn in it; gold is kept for money and prizes
  const [hi, mid, base, deep] = toneName === 'gold' && GOLD_GLYPHS.has(resolved) ? ICON_TONES.gold : BRAND_TONE;
  const Glyph = own(GLYPH, resolved) ?? Circle;
  const common = {
    width: pixels, height: pixels, className, 'aria-hidden': true, focusable: false, 'data-icon': resolved,
    'data-icon-detail': line ? 'glyph' : plate ? 'full' : 'lite',
    style: { display: 'inline-block', verticalAlign: 'middle', flexShrink: 0, overflow: 'visible', ...style } as CSSProperties,
  } as const;

  if (resolved === 'coin') return <RichCoin id={id} {...common} />;
  if (resolved === 'gem') return <RichGem id={id} {...common} />;
  if (resolved === 'xp' && pixels >= 28) return <XpBolt size={pixels} className={className} />;
  if (resolved === 'fire' && pixels >= 28) return <RichFlame id={id} {...common} />;
  // the small arrows and ticks of buttons stay the colour of their text
  if (line) {
    return (
      <svg {...common} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d={line} stroke={tone && own(ICON_TONES, tone) ? mid : 'currentColor'} strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    );
  }
  if (!plate) {
    return (
      <svg {...common} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id={`${id}-s`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="24" y2="24"><stop offset="0" stopColor={hi} /><stop offset=".55" stopColor={mid} /><stop offset="1" stopColor={base} /></linearGradient>
        </defs>
        <Glyph x={0} y={0} width={24} height={24} color={`url(#${id}-s)`} strokeWidth={pixels <= 20 ? 2.1 : 1.9} />
      </svg>
    );
  }
  // a plate: a dark tile tinted with the tone, a thin edge lit along the top, the glyph glowing faintly on it
  return (
    <svg {...common} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={`${id}-p`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={base} stopOpacity=".42" /><stop offset="1" stopColor="#0a1124" stopOpacity=".92" /></linearGradient>
        <linearGradient id={`${id}-e`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={mid} stopOpacity=".95" /><stop offset="1" stopColor={deep} stopOpacity=".35" /></linearGradient>
        <linearGradient id={`${id}-s`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="24" y2="24"><stop offset="0" stopColor={hi} /><stop offset=".5" stopColor={mid} /><stop offset="1" stopColor={base} /></linearGradient>
        <radialGradient id={`${id}-g`} cx=".5" cy=".42" r=".55"><stop offset="0" stopColor={mid} stopOpacity=".38" /><stop offset="1" stopColor={mid} stopOpacity="0" /></radialGradient>
      </defs>
      <rect x="1.5" y="1.5" width="45" height="45" fill={`url(#${id}-p)`} stroke={`url(#${id}-e)`} strokeWidth="1.2" />
      <rect x="1.5" y="1.5" width="45" height="2.6" fill={mid} />
      <rect x="4" y="4" width="40" height="40" fill={`url(#${id}-g)`} />
      <Glyph x={10} y={11} width={28} height={28} color={mid} strokeWidth={4.4} opacity={0.2} />
      <Glyph x={10} y={11} width={28} height={28} color={`url(#${id}-s)`} strokeWidth={1.9} />
    </svg>
  );
});

export default Icon3D;
