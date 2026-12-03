import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, Check, Gem, Gift, Lock, Trophy } from 'lucide-react';
import { sfx } from './HockeySound';
import { achievementApi, type Achievement, type AchievementList } from '../api/hockey';
import { money } from './HockeyUi';
import { CupShelf } from './HockeyPlayoff';
import { AchMedal, MEDAL_TIER_LABEL, medalTier } from './HockeyAchMedals';
import LockerDialog from './locker/LockerDialog';
import '../locker.css';
import '../hm7-shell.css';
import './hockey-achievements.css';

const errText = (e: unknown) => (e as Error).message || 'Не получилось. Попробуйте ещё раз.';
const fmt = (n: number) => n.toLocaleString('ru-RU');
type Reward = { coins: number; crystals: number };
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : 0;
// Current servers return both currencies; older versions returned only a coin amount.
function rewardOf(a: Achievement): Reward {
  const r = (a as { reward?: unknown }).reward;
  if (typeof r === 'number') return { coins: num(r), crystals: 0 };
  if (r && typeof r === 'object') return { coins: num((r as Record<string, unknown>).coins), crystals: num((r as Record<string, unknown>).crystals) };
  return { coins: 0, crystals: 0 };
}
const hasReward = (r: Reward) => r.coins > 0 || r.crystals > 0;
const ready = (a: Achievement) => a.unlocked && !a.claimed && hasReward(rewardOf(a));
const rewardText = (r: Reward) => [r.coins > 0 ? `${money(r.coins)} ₳` : '', r.crystals > 0 ? `${fmt(r.crystals)} ◆` : ''].filter(Boolean).join(' и ') || 'медаль';
const stateOf = (a: Achievement) => a.unlocked ? 'earned' : a.current > 0 ? 'progress' : 'locked';
const share = (a: Achievement) => Math.max(0, Math.min(1, a.current / Math.max(1, a.target)));
const tierOfAch = (a: Achievement) => { const r = rewardOf(a); return medalTier(r.coins + r.crystals * 1000); };
const stateLine = (a: Achievement) => ready(a) ? 'Награда ждёт' : a.unlocked ? 'Получено' : a.current > 0 ? `${fmt(a.current)} из ${fmt(a.target)}` : 'Закрыто';
function Medal({ a, size }: { a: Achievement; size?: number }) {
  return <AchMedal id={a.id} tier={tierOfAch(a)} state={stateOf(a)} share={share(a)} size={size} />;
}
function RewardAmounts({ reward, plus = false }: { reward: Reward; plus?: boolean }) {
  return <span className="hm-ach-amounts">
    {reward.coins > 0 && <b className="coins hk-num">{plus ? '+' : ''}{money(reward.coins)} <span aria-label="монет">₳</span></b>}
    {reward.crystals > 0 && <b className="crystals hk-num"><Gem size={17} aria-hidden="true" />{plus ? '+' : ''}{fmt(reward.crystals)}<span className="sr-only"> кристаллов</span></b>}
  </span>;
}

export default function HockeyAchievementsSection({ onChanged }: { onChanged?: () => void }) {
  const [data, setData] = useState<AchievementList | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{ id: string; reward: Reward } | null>(null);
  const section = useRef<HTMLElement>(null), busyRef = useRef(false), mounted = useRef(true);
  const confirmed = useRef(new Set<string>());
  const load = useCallback(async () => {
    try {
      const next = await achievementApi.list();
      if (!mounted.current) return;
      // A failed/stale refresh must never make a successfully collected reward claimable again.
      const items = next.items.map(a => confirmed.current.has(a.id) ? { ...a, claimed: true } : a);
      setData({ ...next, items, to_claim: items.filter(ready).length });
    } catch (e) { if (mounted.current) setError(errText(e)); }
  }, []);
  useEffect(() => { mounted.current = true; void load(); return () => { mounted.current = false; }; }, [load]);
  useEffect(() => {
    if (!section.current || typeof IntersectionObserver === 'undefined') return;
    // Each card arrives once when it enters view; nothing loops below the screen.
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { (entry.target as HTMLElement).dataset.seen = 'true'; observer.unobserve(entry.target); }
    }), { threshold: .12 });
    section.current.querySelectorAll('.hm-ach-card').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [data?.items.length]);

  const claim = async (a: Achievement) => {
    if (busyRef.current || !ready(a) || confirmed.current.has(a.id)) return;
    busyRef.current = true; setBusy(a.id); setError(''); sfx.prepare();
    try {
      const result = await achievementApi.claim(a.id) as unknown as Record<string, unknown>;
      const paid = result.reward && typeof result.reward === 'object' ? result.reward as Record<string, unknown> : null;
      const got = paid ? { coins: num(paid.coins), crystals: num(paid.crystals) }
        : typeof result.reward === 'number' ? { coins: num(result.reward), crystals: 0 } : rewardOf(a);
      confirmed.current.add(a.id);
      // The shared wallet still needs the new balance if the player left this section during the request.
      onChanged?.();
      if (!mounted.current) return;
      setData(previous => previous ? { ...previous, items: previous.items.map(item => item.id === a.id ? { ...item, claimed: true } : item), to_claim: Math.max(0, previous.to_claim - 1) } : previous);
      setReceipt({ id: a.id, reward: got }); sfx.achievement();
      await load();
    } catch (e) {
      if (mounted.current) { setError(errText(e)); await load(); }
    } finally { busyRef.current = false; if (mounted.current) setBusy(''); }
  };
  const close = () => { setOpenId(null); setReceipt(null); };

  if (!data) return <section className="hk-section hm7-achs hm-achievements" aria-label="Достижения"><h2 className="hm7-h">Достижения</h2><p className="hm7-lead" role={error ? 'alert' : 'status'}>{error || 'Готовим зал славы…'}</p>{error && <button type="button" className="hm-ach-retry" onClick={() => { setError(''); void load(); }}>Попробовать снова</button>}</section>;
  const order = (a: Achievement) => ready(a) ? 0 : !a.unlocked ? 1 - share(a) * .99 : 2;
  const list = [...data.items].sort((a, b) => order(a) - order(b));
  const waiting = data.items.filter(ready);
  const open = openId ? data.items.find(a => a.id === openId) : undefined;
  const received = open && receipt?.id === open.id ? receipt : null;

  return <>
    <section ref={section} className="hk-section hm7-achs hm-achievements" aria-label="Достижения" aria-hidden={!!open}>
      <header className="hm-ach-hero">
        <div className="hm-ach-hero-title"><span className="hm-ach-eyebrow"><Trophy size={14} aria-hidden="true" /> История твоего клуба</span><h2 className="hm7-h">Достижения</h2><p>Каждая медаль — шаг к величию.</p></div>
        <div className="hm-ach-total hk-num" aria-label={`Получено ${data.unlocked} из ${data.total}`}><b>{data.unlocked}</b><span>из {data.total}</span></div>
        <span className="hm-ach-track" aria-hidden="true"><i style={{ width: `${data.unlocked / Math.max(1, data.total) * 100}%` }} /></span>
        <span className={`hm-ach-summary${waiting.length ? ' ready' : ''}`}>{waiting.length ? <Gift size={15} aria-hidden="true" /> : <Trophy size={15} aria-hidden="true" />}{waiting.length ? `Наград к получению: ${waiting.length}` : 'Играй, развивай клуб, пополняй коллекцию'}</span>
      </header>
      {error && <div className="hm-ach-error" role="alert"><span>{error}</span><button type="button" disabled={!!busy} onClick={() => { setError(''); void load(); }}>Обновить</button></div>}
      <CupShelf />
      <ul className="hm7-ach-grid" aria-label="Все достижения">
        {list.map(a => {
          const state = stateOf(a), reward = rewardOf(a), tier = tierOfAch(a);
          return <li key={a.id}>
            <button type="button" className={`hm7-ach hm-ach-card ${state} tier-${tier}${ready(a) ? ' ready' : ''}`} aria-haspopup="dialog"
              onClick={() => { setReceipt(null); setOpenId(a.id); sfx.ui('open'); }}
              aria-label={`${a.title}: ${stateLine(a).toLowerCase()}. ${a.about}. Награда: ${rewardText(reward)}`}>
              <span className="hm-ach-card-top"><span>{MEDAL_TIER_LABEL[tier]}</span>{a.unlocked ? <Check size={13} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}</span>
              <span className="hm-ach-medal-stage"><Medal a={a} size={86} /></span>
              <strong className="hm7-ach-name">{a.title}</strong>
              <span className="hm-ach-card-bottom">{ready(a)
                ? <><span className="hm-ach-small-reward">{rewardText(reward)}</span><span className="hm7-ach-claim">Забрать <ArrowRight size={14} aria-hidden="true" /></span></>
                : a.unlocked ? <span className="hm-ach-collected"><Check size={13} aria-hidden="true" /> Получено</span>
                  : <><span className="hm-ach-progress-label hk-num">{fmt(Math.min(a.current, a.target))} / {fmt(a.target)}</span><span className="hm-ach-track" aria-hidden="true"><i style={{ width: `${share(a) * 100}%` }} /></span></>}
              </span>
            </button>
          </li>;
        })}
      </ul>
    </section>
    {open && <LockerDialog title={open.title} onClose={close} className={`hm-ach-dialog${received ? ' is-celebrating' : ''}`} footer={<>
      {error && <p className="hm-ach-error" role="alert">{error}</p>}
      {received ? <button type="button" className="hm-ach-collect" onClick={close}>К достижениям <ArrowRight size={18} aria-hidden="true" /></button>
        : ready(open) ? <button type="button" className="hm-ach-collect" disabled={!!busy} onClick={() => void claim(open)}><Gift size={19} aria-hidden="true" />{busy === open.id ? 'Начисляем…' : `Забрать ${rewardText(rewardOf(open))}`}</button>
          : <p className={`hm-ach-done${open.unlocked ? '' : ' locked'}`}>{open.unlocked ? <Check size={18} aria-hidden="true" /> : <Lock size={17} aria-hidden="true" />}{open.unlocked ? hasReward(rewardOf(open)) ? 'Награда получена' : 'Достижение получено' : 'Выполни условие, чтобы получить награду'}</p>}
    </>}>
      <div className={`hm-ach-display hm7-ach-big ${stateOf(open)}`}>
        <span className="hm-ach-halo" aria-hidden="true" />
        {received && <span className="hm-ach-sparks" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ '--angle': `${i * 36}deg`, '--distance': `${74 + i % 3 * 18}px`, '--delay': `${i % 3 * 50}ms` } as CSSProperties} />)}</span>}
        <Medal a={open} size={156} />
        <span className={`hm7-ach-tier tier-${tierOfAch(open)}`}>{MEDAL_TIER_LABEL[tierOfAch(open)]}</span>
      </div>
      {received ? <div className="hm-ach-receipt" role="status"><span><Check size={17} aria-hidden="true" /> Награда получена</span><RewardAmounts reward={received.reward} plus /><p>Ещё одна победа в истории клуба.</p></div>
        : <><p className="hm-ach-description">{open.about}</p>
          {!open.unlocked && <div className="hm-ach-detail-progress"><span>Твой прогресс <b className="hk-num">{fmt(Math.min(open.current, open.target))} / {fmt(open.target)}</b></span><span className="hm-ach-track" aria-hidden="true"><i style={{ width: `${share(open) * 100}%` }} /></span></div>}
          {hasReward(rewardOf(open)) && <div className="hm-ach-prize"><span>Награда</span><RewardAmounts reward={rewardOf(open)} /></div>}
        </>}
    </LockerDialog>}
  </>;
}
