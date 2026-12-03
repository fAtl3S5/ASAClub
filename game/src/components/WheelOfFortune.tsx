import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { api } from '../api/client';
import { ChevronDown, Coins, Gift, RefreshCw, RotateCw, SkipForward } from 'lucide-react';
import { PrizeDialog, useReducedMotion } from './PrizeExperience';
import HubSheet from './HubSheet';
import './wheel-arcade.css';
import '../asa-hut-theme.css';
import '../hut-rewards.css';

type Prize = { key: string; label: string; glyph: string; type: string; color: string };
type SpinResult = Awaited<ReturnType<typeof api.wheelSpin>>;

const CX = 200, CY = 200, R = 162;
const SPIN_MS = 5600;

// точка на окружности: угол θ (град) от верха по часовой стрелке
function pt(angleDeg: number, radius: number) {
  const a = (angleDeg * Math.PI) / 180;
  return { x: CX + radius * Math.sin(a), y: CY - radius * Math.cos(a) };
}

function sectorPath(a0: number, a1: number) {
  const p0 = pt(a0, R), p1 = pt(a1, R);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M ${CX} ${CY} L ${p0.x} ${p0.y} A ${R} ${R} 0 ${large} 1 ${p1.x} ${p1.y} Z`;
}

function Glyph({ glyph, x, y, id, size = 32 }: { glyph: string; x: number; y: number; id: string; size?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${size / 40})`} className="wheel-prize-glyph">
    {glyph === 'gem' ? <>
      <path d="M-13-15H13L21-3 0 21-21-3Z" fill={`url(#${id}-gold)`} stroke="#fff3c3" strokeWidth="1.6" />
      <path d="m-13-15 7 12H6l7-12M-21-3H21M-6-3 0 21 6-3 0-15Z" fill="#fff3a0" stroke="#d89112" strokeWidth=".8" />
      <path d="m0-15 6 12H21L13-15Z" fill="#fff9db" />
      <path d="M6-3H21L0 21Z" fill="#e69116" />
    </> : glyph === 'card' ? <>
      <rect x="-15" y="-18" width="29" height="38" rx="4" fill="#1d4bae" stroke="#b5bfd7" transform="rotate(-11)" />
      <rect x="-13" y="-21" width="29" height="38" rx="4" fill={`url(#${id}-silver)`} stroke="#fff" strokeWidth="1.3" />
      <path d="M-9-16H12V9H-9Z" fill={`url(#${id}-blue)`} />
      <circle cx="1" cy="-8" r="5" fill="#f1f3f8" />
      <path d="M-7 5q1-9 8-9t9 9v2H-7Z" fill="#c3cbde" />
      <path d="M-7 12H9" stroke="#2358ca" strokeWidth="2" strokeLinecap="round" />
      <path d="m10-17 1.5 3 3.5.5-2.5 2.5.5 3.5-3-1.5-3 1.5.5-3.5L5-13.5l3.5-.5Z" fill="#ffe17c" />
    </> : <>
      <circle cx="1" cy="2" r="19" fill="#a9610b" stroke="#ffce52" strokeWidth="1.5" />
      <circle r="19" fill={`url(#${id}-gold)`} stroke="#fff2b4" strokeWidth="1.5" />
      <circle r="14.5" fill="none" stroke="#bb7717" strokeWidth="1.5" />
      <path d="M-10-10a14 14 0 0 1 20 0" fill="none" stroke="#fff9dc" strokeWidth="2" strokeLinecap="round" />
      <text x="0" y="7" textAnchor="middle" fontSize="23" fontWeight="900" fill="#9f5909">₳</text>
    </>}
  </g>;
}

function prizeCopy(prize: Prize) {
  if (prize.glyph === 'card') return { value: prize.label.replace(/^Карта\s*/i, ''), unit: 'КАРТА' };
  const amount = prize.label.match(/\d[\d\s]*/)?.[0].trim();
  return { value: amount || prize.label, unit: prize.type === 'jackpot' ? 'ДЖЕКПОТ' : amount ? 'МОНЕТ' : '' };
}

function prizeFinish(prize: Prize, index: number) {
  if (prize.type === 'jackpot') return 'gold';
  if (prize.type === 'card_rare') return 'mint';
  if (prize.type === 'card_epic') return 'rose';
  return index % 2 ? 'ice' : 'blue';
}

function timeUntil(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'скоро';
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h} ч ${m} мин` : `${m} мин`;
}

/** `inline` draws the wheel as a part of a page (the wheel screen); without it the wheel opens as a dialog over a page. */
export default function WheelOfFortune({ open, onClose, onCoins, inline = false }: {
  open: boolean; onClose: () => void; onCoins?: (c: number) => void; inline?: boolean;
}) {
  const [prizes, setPrizes] = useState<Prize[]>([]);
  const [freeOk, setFreeOk] = useState(false);
  const [nextFree, setNextFree] = useState<string | null>(null);
  const [cost, setCost] = useState(150);
  const [coins, setCoins] = useState(0);
  const [rot, setRot] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'request' | 'animation'>('idle');
  const [result, setResult] = useState<SpinResult | null>(null);
  const [landingIndex, setLandingIndex] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sheet, setSheet] = useState(false);   // the result sheet of the wheel screen
  const alive = useRef(false);
  const locked = useRef(false);
  const statusId = useRef(0);
  const onCoinsRef = useRef(onCoins);
  onCoinsRef.current = onCoins;
  const reduced = useReducedMotion();
  const artId = `asa-wheel-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  async function refresh() {
    if (locked.current) return;
    const id = ++statusId.current;
    setLoading(true); setReady(false); setError(''); setLandingIndex(null);
    try {
      const status = await api.wheelStatus();
      if (!alive.current || id !== statusId.current) return;
      setPrizes(status.prizes); setFreeOk(status.free_available);
      setNextFree(status.next_free_at); setCost(status.spin_cost); setCoins(status.coins);
      setReady(status.prizes.length > 0);
      if (!status.prizes.length) setError('Призы пока недоступны.');
    } catch {
      if (alive.current && id === statusId.current) setError('Не удалось загрузить колесо. Проверь соединение.');
    } finally {
      if (alive.current && id === statusId.current) setLoading(false);
    }
  }
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; ++statusId.current; };
  }, []);
  useEffect(() => { if (open) void refresh(); }, [open]);

  function finish() { setPhase('idle'); locked.current = false; setSheet(true); }
  useEffect(() => {
    if (phase !== 'animation') return;
    if (reduced || !open) { finish(); return; }
    const timer = window.setTimeout(finish, SPIN_MS + 200);
    return () => clearTimeout(timer);
  }, [phase, reduced, open]);

  async function spin() {
    if (locked.current || !ready || (!freeOk && coins < cost)) return;
    locked.current = true; ++statusId.current;
    setError(''); setResult(null); setLandingIndex(null); setSheet(false); setPhase('request');
    try {
      const response = await api.wheelSpin();
      if (!alive.current) return;
      if (!response.ok || !response.prize?.key) throw new Error('Invalid spin response');
      setResult(response); setCoins(response.coins);
      setFreeOk(response.free_available); setNextFree(response.next_free_at); setCost(response.spin_cost);
      // A changed catalog must not animate to a different prize. The server result remains visible.
      if (!Number.isInteger(response.prize_index) || prizes[response.prize_index]?.key !== response.prize.key) {
        setReady(false); setError('Список призов обновился. Твой результат показан ниже.'); finish();
      } else {
        const segment = 360 / prizes.length;
        const target = (360 - (response.prize_index + .5) * segment) % 360;
        setLandingIndex(response.prize_index);
        setRot(current => current + 360 * 6 + ((target - current % 360 + 360) % 360));
        if (reduced) finish(); else setPhase('animation');
      }
      // The animation never controls balances or awards.
      try { onCoinsRef.current?.(response.coins); } catch { /* Parent rendering must not invalidate a confirmed prize. */ }
    } catch {
      if (!alive.current) return;
      setReady(false);
      setError('Результат прокрута не подтверждён. Обнови статус перед следующей попыткой.');
      finish();
    }
  }

  if (!open) return null;
  const segment = 360 / (prizes.length || 1);
  const busy = phase !== 'idle';
  const canPaid = coins >= cost;
  const close = phase === 'request' ? undefined : phase === 'animation' ? finish : onClose;
  const landed = result !== null && landingIndex !== null && phase === 'idle';
  const stage = <>
    {loading && <p role="status" className="prize-muted">Загружаем призы...</p>}
    {!!prizes.length && <div className="wheel-stage">
      <svg className="wheel-art" viewBox="0 0 400 400" role="img" aria-label="Колесо призов ASA">
        <defs>
          <linearGradient id={`${artId}-silver`} x1="0" y1="0" x2=".7" y2="1"><stop stopColor="#fff" /><stop offset=".22" stopColor="#dde2ed" /><stop offset=".48" stopColor="#898d98" /><stop offset=".55" stopColor="#edeff5" /><stop offset="1" stopColor="#264a99" /></linearGradient>
          <linearGradient id={`${artId}-blue`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#618dec" /><stop offset=".45" stopColor="#2f69e5" /><stop offset="1" stopColor="#173a86" /></linearGradient>
          <linearGradient id={`${artId}-ice`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#23448b" /><stop offset=".45" stopColor="#35373c" /><stop offset="1" stopColor="#18191b" /></linearGradient>
          <linearGradient id={`${artId}-gold`} x1="0" y1="0" x2=".7" y2="1"><stop stopColor="#fff8ce" /><stop offset=".35" stopColor="#ffe278" /><stop offset=".62" stopColor="#f4b533" /><stop offset="1" stopColor="#d88812" /></linearGradient>
          <linearGradient id={`${artId}-mint`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#b6c0d8" /><stop offset=".4" stopColor="#2a64e0" /><stop offset="1" stopColor="#103481" /></linearGradient>
          <linearGradient id={`${artId}-rose`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#cdb8ff" /><stop offset=".4" stopColor="#7d5cf0" /><stop offset="1" stopColor="#36208a" /></linearGradient>
          <linearGradient id={`${artId}-gloss`} x1="0" y1="0" x2=".5" y2="1"><stop stopColor="#fff" stopOpacity=".35" /><stop offset=".48" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#141517" stopOpacity=".18" /></linearGradient>
        </defs>
        <circle cx={CX} cy={CY + 4} r="191" fill="#0b0c0d" stroke="#050506" strokeWidth="5" />
        <circle cx={CX} cy={CY} r="190" fill={`url(#${artId}-silver)`} stroke="#dce1ec" strokeWidth="1.5" />
        <circle cx={CX} cy={CY} r="185" fill={`url(#${artId}-blue)`} stroke="#143f9c" strokeWidth="2" />
        <circle cx={CX} cy={CY} r="175" fill="#0d0e0f" stroke="#5a88eb" strokeWidth="2" />
        <circle cx={CX} cy={CY} r="169" fill={`url(#${artId}-gold)`} stroke="#faffee" strokeWidth="1" />
        <g className="wheel-rotor" data-rotation={rot} data-segments={prizes.length}
          style={{ transform: `rotate(${rot}deg)`, transition: phase === 'animation' && !reduced ? undefined : 'none' }}
          onTransitionEnd={event => { if (event.target === event.currentTarget && event.propertyName === 'transform' && phase === 'animation') finish(); }}>
          {prizes.map((prize, index) => {
            const copy = prizeCopy(prize), finish = prizeFinish(prize, index);
            const winning = landed && landingIndex === index;
            return <g key={prize.key} className={`wheel-sector${winning ? ' is-winning' : ''}`} data-index={index} data-prize={prize.key}>
              <title>{prize.label}</title>
              <path className="wheel-sector-face" d={sectorPath(index * segment, (index + 1) * segment)} fill={`url(#${artId}-${finish})`} stroke="#b2bcd5" strokeOpacity=".55" strokeWidth="1.2" />
              <path className="wheel-sector-highlight" d={sectorPath(index * segment + .7, (index + 1) * segment - .7)} fill="#fff1a2" fillOpacity=".2" stroke="#fff7c5" strokeWidth="3" />
              <g className="wheel-sector-copy" data-finish={finish} transform={`translate(${CX} ${CY}) rotate(${(index + .5) * segment})`}>
                <Glyph glyph={prize.glyph} x={0} y={-130} id={artId} size={prizes.length > 12 ? 25 : 33} />
                <text className="wheel-sector-value" x="0" y={inline ? -94 : -98} textAnchor="middle" fontSize={Math.min(inline ? 23 : 19, 62 / Math.max(copy.value.length * .62, 1))} fontWeight="900">{copy.value}</text>
                {!(inline && copy.unit === 'МОНЕТ') && <text className="wheel-sector-unit" x="0" y={inline ? -80 : -84} textAnchor="middle" fontSize="8.5" fontWeight="800">{copy.unit}</text>}
              </g>
            </g>;
          })}
          <circle cx={CX} cy={CY} r={R} fill="none" stroke="#f3cd78" strokeWidth="2" />
        </g>
        <circle cx={CX} cy={CY} r={R - 2} fill={`url(#${artId}-gloss)`} pointerEvents="none" />
        {Array.from({ length: 48 }, (_, index) => { const point = pt(index * 7.5, 180); return <g key={index}><circle cx={point.x} cy={point.y} r="3.2" fill="#202124" /><circle className="wheel-lamp" style={{ '--lamp-delay': `${index * -25}ms` } as CSSProperties} cx={point.x} cy={point.y} r="1.9" fill={index % 3 ? '#d5dbe9' : '#ffe7a8'} /></g>; })}
        {[45, 135, 225, 315].map(angle => { const point = pt(angle, 190); return <g key={angle}><circle cx={point.x} cy={point.y} r="3" fill="#17367a" stroke="#eceff5" /><path d={`M${point.x - 1.3} ${point.y}h2.6`} stroke="#bdc6db" /></g>; })}
        <g className="wheel-medallion">
          <circle cx={CX} cy={CY + 3} r="49" fill="#141517" opacity=".5" />
          <circle cx={CX} cy={CY} r="47" fill={`url(#${artId}-silver)`} stroke="#f9f9fc" strokeWidth="1.5" />
          <circle cx={CX} cy={CY} r="40" fill={`url(#${artId}-blue)`} stroke="#1b4091" strokeWidth="2" />
          <path d="M167 187a36 36 0 0 1 66 0q-33-11-66 0" fill="#ccd3e4" opacity=".5" />
          <text x={CX} y={CY + 10} textAnchor="middle" fill="#fff" fontSize="29" fontWeight="700" fontFamily="Oswald, sans-serif" letterSpacing="2">ASA</text>
          <path d="M184 220h32" stroke="#5a88eb" strokeWidth="2" strokeLinecap="round" />
          <path d="m194 175 6-4 6 4-6 4Z" fill="#ffe598" />
        </g>
        <g className="wheel-pointer-art" aria-hidden="true" transform={inline ? 'translate(200 4) scale(1.35)' : 'translate(200 10)'}>
          <path d="M-17 0Q0-8 17 0L15 20 0 42-15 20Z" fill="#27282d" transform="translate(0 3)" />
          <path d="M-17 0Q0-8 17 0L15 20 0 36-15 20Z" fill={`url(#${artId}-gold)`} stroke="#fff6d2" strokeWidth="1.5" />
          <path d="M-9 3H9L8 17 0 26-8 17Z" fill="#fff7bd" /><circle cy="7" r="4" fill="#2356c3" stroke="#fff" />
        </g>
      </svg>
    </div>}
  </>;
  const style = { '--wheel-spin-duration': `${SPIN_MS}ms` } as CSSProperties;
  const spinButton = phase === 'animation' ? <button className={inline ? 'h7-btn line wide' : 'ah-btn line wheel-spin-button wheel-skip'} onClick={finish}><SkipForward size={18} /> Показать результат</button>
    : <button className={inline ? `h7-btn wide h7-wheel-spin${freeOk ? ' gold' : ''}` : `ah-btn ${freeOk ? 'gold' : 'primary'} wheel-spin-button`} disabled={busy || loading || !ready || (!freeOk && !canPaid)} onClick={() => void spin()}>
      <RotateCw size={18} /> {phase === 'request' ? 'Получаем результат…' : freeOk ? (inline ? 'Крутить бесплатно' : 'Бесплатный прокрут') : `Крутить за ${cost} ₳`}
    </button>;
  const catalog = <details className="wheel-catalog"><summary>Все призы <span>{prizes.length}</span><ChevronDown size={17} /></summary>
    <p className="wheel-odds-note">Размер сектора не отражает вероятность выигрыша.</p>
    <ol className="wheel-prizes" aria-label="Призы колеса">{prizes.map((prize, index) =>
      <li key={prize.key} data-finish={prizeFinish(prize, index)} aria-current={landed && landingIndex === index}>
        <svg viewBox="-25 -25 50 50" width="30" height="30" aria-hidden="true"><Glyph glyph={prize.glyph} x={0} y={0} id={artId} size={38} /></svg>
        <span>{prize.label}</span></li>)}</ol>
  </details>;
  const errorBox = error && <div className={inline ? 'h7-error' : 'error-box hr-error'} role="alert">{error}<br />
    <button className={inline ? 'h7-link' : 'ah-btn line'} disabled={loading || busy} onClick={() => void refresh()}><RefreshCw size={16} /> Обновить статус</button>
  </div>;

  if (inline) return <div className="wheel-arcade h7 h7-wheel" data-phase={phase} data-landed={landed} style={style}>
    <div className="h7-wheel-chips">
      <span className="h7-chip gold"><Coins size={16} aria-hidden="true" /><b>{coins.toLocaleString('ru-RU')} ₳</b></span>
      <span className={`h7-chip${freeOk ? ' ok' : ''}`}><Gift size={16} aria-hidden="true" />{loading ? 'Обновляем…' : freeOk ? 'Можно крутить бесплатно' : nextFree ? `Бесплатно через ${timeUntil(nextFree)}` : `${cost} ₳ за спин`}</span>
    </div>
    {stage}
    <p className="h7-wheel-phase" aria-live="polite">{phase === 'request' ? 'Получаем результат…' : phase === 'animation' ? 'Колесо крутится…' : landed && result ? `Выпало: ${result.prize.label}` : ready ? 'Крути колесо и забирай приз' : ''}</p>
    {errorBox}
    {spinButton}
    {ready && !freeOk && <p className="h7-quest-note h7-wheel-note">{canPaid ? `Бесплатный спин раз в сутки. Сейчас спин стоит ${cost} ₳.` : `Не хватает ${Math.max(0, cost - coins)} ₳ на платный спин.`}</p>}
    {catalog}
    {sheet && result && <HubSheet title="Твой приз" kicker="Колесо фортуны" onClose={() => setSheet(false)} className="h7-prize-sheet">
      <div className="h7-prize">
        <svg viewBox="-25 -25 50 50" width="96" height="96" aria-hidden="true"><Glyph glyph={result.prize.glyph} x={0} y={0} id={artId} size={44} /></svg>
        <strong>{result.prize.label}</strong>
        {result.reward_text.replace(/\s/g, '') !== result.prize.label.replace(/\s/g, '') && <span>{result.reward_text}</span>}
        {result.card_drop && <span>{result.card_drop.name} · рейтинг {result.card_drop.rating}</span>}
      </div>
      <button type="button" className="h7-btn gold wide" onClick={() => setSheet(false)}>Забрать</button>
      {!freeOk && <p className="h7-quest-note h7-wheel-note">{nextFree ? `Следующий бесплатный спин через ${timeUntil(nextFree)}.` : ''} Ещё один спин стоит {cost} ₳.</p>}
    </HubSheet>}
  </div>;

  return <PrizeDialog title="Колесо фортуны" onClose={close} variant="wheel">
    <div className="wheel-arcade" data-phase={phase} data-landed={landed} style={style}>
    <div className="wheel-account"><span className="wheel-credit"><Coins size={18} /><b>{coins.toLocaleString('ru-RU')}</b><small>ASA</small></span>
      <span className={`wheel-ticket${freeOk ? ' is-free' : ''}`}><Gift size={16} />{loading ? 'Обновляем...' : freeOk ? 'Бесплатно' : `${cost} ASA / прокрут`}</span></div>
    {stage}
    <div className="wheel-feedback" aria-live="polite">
      {result && phase === 'idle' ? <div className="wheel-result" role="status">
        <svg viewBox="-25 -25 50 50" width="52" height="52" aria-hidden="true"><Glyph glyph={result.prize.glyph} x={0} y={0} id={artId} size={40} /></svg>
        <div><small>Твой приз</small><strong>{result.prize.label}</strong><span>{result.reward_text}</span>
          {result.card_drop && <span>{result.card_drop.name} · {result.card_drop.rating}</span>}</div>
      </div> : <span className="wheel-phase-label">{phase === 'request' ? 'Получаем результат...' : phase === 'animation' ? 'Колесо вращается' : ready ? 'Монеты и карты игроков' : ''}</span>}
    </div>
    {errorBox}
    {spinButton}
    {!freeOk && nextFree && <p className="prize-muted">Бесплатный прокрут через {timeUntil(nextFree)}</p>}
    {ready && !freeOk && !canPaid && <p className="prize-muted">Не хватает {Math.max(0, cost - coins)} ₳</p>}
    {catalog}
    </div>
  </PrizeDialog>;
}
