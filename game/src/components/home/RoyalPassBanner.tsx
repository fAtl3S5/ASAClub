import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Crown, Gift } from 'lucide-react';
import { api } from '../../api/client';
import { useMembership } from '../membership/useMembership';
import './royal-pass-banner.css';

type Pass = Awaited<ReturnType<typeof api.battlePass>>;

export default function RoyalPassBanner() {
  const [pass, setPass] = useState<Pass | null>(null);
  const { info, locked } = useMembership();
  useEffect(() => {
    // A passive banner must not open the membership paywall just by entering Play.
    if (!info || locked) { setPass(null); return; }
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastRead = 0;
    const load = () => api.battlePass().then(value => {
      if (!alive) return;
      setPass(value); lastRead = Date.now();
      if (timer) clearTimeout(timer);
      if (value.season_ends_at) {
        const remaining = new Date(value.season_ends_at).getTime() - (value.server_time ? new Date(value.server_time).getTime() : Date.now());
        if (Number.isFinite(remaining)) timer = setTimeout(() => void load(), Math.min(2_147_000_000, remaining < 0 ? 60_000 : Math.max(250, remaining + 150)));
      }
    }).catch(() => undefined);
    const refresh = () => { if (document.visibilityState !== 'hidden' && Date.now() - lastRead > 60_000) void load(); };
    void load(); window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', refresh);
    return () => { alive = false; if (timer) clearTimeout(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [info, locked]);
  return <Link to="/battlepass" className="hp-royal-pass" aria-label="Royal Pass: бесплатные и платные награды сезона">
    <span className="hp-royal-art" aria-hidden="true">
      <img src="/assets/royal-pass/royal-season-hero.webp" alt="" width="640" height="640" decoding="async" />
    </span>
    <span className="hp-royal-copy">
      <span className="hp-royal-kicker">Сезон на 3 месяца{pass?.season_ends_at ? <span> · до {new Date(new Date(pass.season_ends_at).getTime() - 1).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' })}</span> : null}</span>
      <strong>Royal Pass</strong>
      <span className="hp-royal-tracks"><span><Gift size={12} aria-hidden="true" /> Бесплатный</span><span><Crown size={12} aria-hidden="true" />{pass?.premium.unlocked ? 'Платный открыт' : 'Платный'}</span></span>
      <small>{pass ? `Уровень ${pass.level} из ${pass.max_level} · ${pass.points} XP` : 'Играй, получай XP и открывай награды'}</small>
      {pass && <span className="hp-royal-progress" role="progressbar" aria-label="Прогресс сезона Royal Pass" aria-valuemin={0} aria-valuemax={pass.max_level} aria-valuenow={pass.level}><i style={{ width: `${Math.max(0, Math.min(100, pass.level / Math.max(1, pass.max_level) * 100))}%` }} /></span>}
    </span>
    <span className="hp-royal-bottom">
      <span>{pass && pass.claimable > 0 ? <><Gift size={14} aria-hidden="true" />Наград к получению: {pass.claimable}</> : pass?.premium.unlocked ? <><Check size={14} aria-hidden="true" />Обе дорожки доступны</> : <>Бесплатная дорожка{pass ? ` · Платный за ${pass.premium.cost} ◆` : ''}</>}</span>
      <b>К наградам <ArrowRight size={15} aria-hidden="true" /></b>
    </span>
  </Link>;
}
