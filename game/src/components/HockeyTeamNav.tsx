import { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { Prestige } from '../api/hockey';
import { isLowEndDevice, isLowPower, onLowPowerChange } from '../lib/devicePerf';
import type { NavigateFn } from './HockeyUi';
import '../hockey-team-nav.css';

type Section = 'squad' | 'base' | 'perks' | 'achievements';
type Achievements = { unlocked: number; total: number; to_claim: number };

/** Small game-specific equipment illustrations; vector details remain crisp on every screen. */
function SectionIcon({ kind }: { kind: Section }) {
  const id = useId();
  const colour = kind === 'base' ? ['#a7f0e7', '#369aaf'] : kind === 'achievements'
    ? ['#fff0a5', '#c89038'] : kind === 'perks' ? ['#ded3ff', '#8874df'] : ['#b2dbff', '#457fc9'];
  const paint = `url(#${id}-paint)`, metal = `url(#${id}-metal)`, dark = '#172c45';
  return (
    <svg className="hm-team-icon" viewBox="0 0 72 72" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-paint`} x1="14" y1="7" x2="59" y2="64" gradientUnits="userSpaceOnUse"><stop stopColor={colour[0]} /><stop offset=".48" stopColor={colour[1]} /><stop offset="1" stopColor={colour[0]} /></linearGradient>
        <linearGradient id={`${id}-metal`} x1="20" y1="6" x2="48" y2="65" gradientUnits="userSpaceOnUse"><stop stopColor="#f3f9ff" /><stop offset=".48" stopColor="#b7cce2" /><stop offset="1" stopColor="#6e8da9" /></linearGradient>
      </defs>
      <ellipse cx="36" cy="64" rx="25" ry="4" fill="#071322" opacity=".5" />
      {kind === 'squad' && <>
        <path d="m23 12-12 6-7 18 10 6 7-10v27h30V32l7 10 10-6-7-18-12-6c-3 4-6 6-13 6s-10-2-13-6Z" fill={paint} stroke={dark} strokeWidth="2" strokeLinejoin="round" />
        <path d="m23 12 7 12h12l7-12-7-3H30Z" fill={dark} stroke="#d7eafd" strokeWidth="1.2" />
        <path d="m32 13 8 7m0-7-8 7M9 28l10 5m34 0 10-5M21 50h30M21 54h30" stroke={metal} strokeWidth="3" />
        <path d="M31 30h11L33 45" stroke="#f7fcff" strokeWidth="4" strokeLinejoin="round" />
        <path d="M25 28v19m22-19v19" stroke="#fff" opacity=".14" />
        <path d="M23 59h26" stroke="#f7fcff" strokeWidth="1.5" opacity=".75" />
      </>}
      {kind === 'base' && <>
        <path d="M8 36c0-14 12-24 28-24s28 10 28 24" fill={paint} stroke={dark} strokeWidth="2" />
        <path d="M13 34c0-7 8-17 23-19 15 2 23 10 23 19M36 14v20m-4-19c-9 7-12 12-12 19m20-19c9 7 12 12 12 19" stroke="#edfaff" strokeWidth="1.5" opacity=".8" />
        <path d="M8 34h56v24H8Z" fill="#305c75" stroke={dark} strokeWidth="2" />
        <path d="M5 34h62v6H5z" fill={metal} stroke={dark} strokeWidth="1.5" />
        <path d="M14 44h10v6H14zm34 0h10v6H48z" fill="#9febef" />
        <path d="M28 58V44h16v14" fill="#142c40" stroke="#85b6c9" strokeWidth="1.5" />
        <path d="M31 48h10M36 48v10M5 59h62M10 62h52" stroke={metal} strokeWidth="2" />
        <path d="M36 12V3l13 3-13 4" fill="#ffdb79" stroke="#ffdb79" strokeWidth="1.5" strokeLinejoin="round" />
      </>}
      {kind === 'perks' && <>
        <path d="m36 7 25 10v21c0 13-13 23-25 29C24 61 11 51 11 38V17Z" fill={paint} stroke={dark} strokeWidth="2" strokeLinejoin="round" />
        <path d="m36 14 18 7v17c0 9-8 17-18 22-10-5-18-13-18-22V21Z" fill="#28365f" stroke="#d2d5ff" strokeWidth="1.5" />
        <path d="m39 21-17 23h13l-3 14 19-26H38Z" fill={metal} stroke="#b1f1ff" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="m5 25 4 3-4 3m62-6-4 3 4 3M5 40l4 1m58-1-4 1" stroke="#b9a6ed" strokeWidth="2" strokeLinecap="round" />
        <path d="m39 25-10 15h9" stroke="#fff" opacity=".8" strokeWidth="1.2" />
      </>}
      {kind === 'achievements' && <>
        <path d="M23 16H12v8c0 9 6 14 15 14M49 16h11v8c0 9-6 14-15 14" stroke="#bb8434" strokeWidth="6" />
        <path d="M23 15H12v8c0 9 6 14 15 14M49 15h11v8c0 9-6 14-15 14" stroke="#ffe4a0" strokeWidth="3" />
        <path d="M22 10h28l-2 17c-1 10-7 16-12 16S25 37 24 27Z" fill={paint} stroke="#a47638" strokeWidth="1.5" />
        <path d="M32 41v11h8V41" fill={paint} stroke="#e4be75" strokeWidth="1.5" />
        <path d="M26 52h20v6H26z" fill={metal} stroke={dark} strokeWidth="1.5" />
        <path d="M21 58h30v7H21z" fill="#25425b" stroke="#7c9db9" strokeWidth="1.5" />
        <path d="m36 17 3 6 6 1-4 4 1 6-6-3-6 3 1-6-4-4 6-1Z" fill="#fff0ba" stroke="#a87934" strokeWidth="1.2" />
        <path d="M25 12h21M29 62h14" stroke="#fff8d6" strokeWidth="1.5" />
      </>}
    </svg>
  );
}

export default function HockeyTeamNav({ onNavigate, prestige, achievements }: { onNavigate: NavigateFn; prestige?: Prestige; achievements: Achievements | null }) {
  const nav = useRef<HTMLElement>(null);
  const [animate, setAnimate] = useState(false);
  useEffect(() => {
    const el = nav.current;
    if (!el || isLowEndDevice() || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    const update = () => setAnimate(visible && !document.hidden && !reduced.matches && !isLowPower());
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }, { threshold: .05 });
    observer?.observe(el);
    reduced.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    const unlisten = onLowPowerChange(update);
    return () => { observer?.disconnect(); reduced.removeEventListener('change', update); document.removeEventListener('visibilitychange', update); unlisten(); };
  }, []);
  const items: { id: Section; title: string; kicker: string; note: string }[] = [
    { id: 'squad', title: 'Состав', kicker: 'На льду', note: 'Звенья, тактика и вратари' },
    { id: 'base', title: 'База и раздевалка', kicker: 'Территория клуба', note: prestige ? `Престиж: ${prestige.title}` : 'Город, арена и форма' },
    { id: 'achievements', title: 'Достижения', kicker: 'История побед', note: achievements ? achievements.to_claim > 0 ? `Забери награды: ${achievements.to_claim}` : `Получено ${achievements.unlocked} из ${achievements.total}` : 'Значки и награды' },
    { id: 'perks', title: 'Перки', kicker: 'Преимущество в игре', note: 'Бонусы для твоих игроков' },
  ];
  return <nav ref={nav} className="hm8-tiles hm-team-nav" aria-label="Управление командой" data-animate={animate ? 'true' : 'false'}>
    {items.map(item => <button key={item.id} type="button" className="hm8-tile hm-team-action" data-tile={item.id}
      aria-label={item.id === 'achievements' && achievements ? `Достижения: получено ${achievements.unlocked} из ${achievements.total}${achievements.to_claim > 0 ? `, наград к получению: ${achievements.to_claim}` : ''}` : item.title}
      onClick={() => item.id === 'perks' ? onNavigate('shop', undefined, { store: 'perks' }) : onNavigate(item.id)}>
      <span className="hm8-tile-top"><span className="hm8-tile-ico"><SectionIcon kind={item.id} /></span>
        {item.id === 'achievements' && !!achievements?.to_claim ? <span className="hm8-tile-dot hk-num" aria-hidden="true">+{achievements.to_claim}</span> : <ArrowUpRight className="hm8-tile-arrow" size={18} aria-hidden="true" />}
      </span>
      <span className="hm8-tile-text"><span className="hm8-tile-kicker">{item.kicker}</span><b>{item.id === 'base' ? <>База и<br />раздевалка</> : item.title}</b><small>{item.note}</small></span>
    </button>)}
  </nav>;
}
