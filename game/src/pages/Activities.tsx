import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api, CaseStatus, PrizeResult, AnswerResult, ProofStatus } from '../api/client';
import DonateModal from '../components/DonateModal';
import WheelOfFortune from '../components/WheelOfFortune';
import Icon from '../components/Icon';
import CaseArtwork from '../components/CaseArtwork';
import { CaseCharge, PrizeReveal, caseArtVariant } from '../components/CaseReveal';
import { PrizeConfetti } from '../components/PrizeExperience';
import '../asa-hut-theme.css';
import '../hut-rewards.css';

const CASE_ICON: Record<string, string> = {
  '\u{1F381}': 'gift', '\u{1F380}': 'gift', '\u2694\uFE0F': 'swords',
  '\u{1F525}': 'fire', '\u{1F525}\u{1F525}': 'fire', '\u{1F451}': 'crown',
  '\u{1F49C}': 'gem', '\u{1F48E}': 'gem', '\u2728': 'sparkles', '\u2B1C': 'chest',
};
function CaseIcon({ value, size }: { value: string; size: number }) {
  return <Icon name={Object.prototype.hasOwnProperty.call(CASE_ICON, value) ? CASE_ICON[value] : 'chest'} size={size} detail="lite" />;
}
function StatusText({ text }: { text: string }) {
  return text.startsWith('\u2705 ')
    ? <><Icon name="check" size={16} />{text.slice(1)}</>
    : <>{text}</>;
}

/** "через 5 ч 12 мин" из ISO-даты */
function timeUntil(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'сейчас';
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h} ч ${m} мин` : `${m} мин`;
}

// ── Overlays: full-screen, arena look, above the bottom navigation ─────────────

function ArenaOverlay({ children, onClose, className = '' }: { children: ReactNode; onClose?: () => void; className?: string }) {
  return createPortal(<div className={`asa-hut hr-overlay hr-modal-overlay ${className}`.trim()} onClick={onClose}>{children}</div>, document.body);
}

// ── Prize Modal ───────────────────────────────────────────────────────────────

function PrizeModal({ result, emoji, onClose }: { result: PrizeResult; emoji?: string; onClose: () => void }) {
  const burst = result.prize_tier === 'legendary' ? '#f3cd78' : result.prize_tier === 'epic' ? '#a98bff' : result.prize_tier === 'rare' ? '#5a88eb' : null;
  return (
    <ArenaOverlay onClose={onClose}>
      {burst && <PrizeConfetti color={burst} />}
      <div className="hr-modal hr-modal--prize" onClick={e => e.stopPropagation()}>
        <PrizeReveal prize={result} variant={emoji ? caseArtVariant(emoji) : undefined} headline={<><Icon name="gift" size={22} detail="lite" /> {result.prize_label}</>}>
          <button className="ah-btn wide hr-claim" onClick={onClose}>Отлично! <Icon name="sparkles" size={16} detail="lite" /></button>
        </PrizeReveal>
      </div>
    </ArenaOverlay>
  );
}

// ── Reward Modal ──────────────────────────────────────────────────────────────

function RewardModal({ xp, coins, msg, onClose }: { xp?: number; coins?: number; msg?: string; onClose: () => void }) {
  return (
    <ArenaOverlay onClose={onClose}>
      <div className="hr-modal hr-modal--reward" onClick={e => e.stopPropagation()}>
        <div className="hr-modal-burst" aria-hidden="true"><i /><Icon name="sparkles" size={48} detail="lite" /></div>
        <div className="hr-modal-title">{msg || 'Отлично!'}</div>
        <div className="hr-modal-amounts">
          {xp != null && xp > 0 && <span className="hr-amount">+{xp} XP</span>}
          {coins != null && coins > 0 && <span className="hr-amount gold">+{coins} ₳</span>}
        </div>
        <button className="ah-btn primary wide" onClick={onClose}>Ура!</button>
      </div>
    </ArenaOverlay>
  );
}

// ── Section Card (collapsible) ────────────────────────────────────────────────

function Section({
  icon, title, subtitle, badge, badgeVariant = 'blue', done, children, defaultOpen = false,
}: {
  icon: React.ReactNode; title: string; subtitle?: string;
  badge?: string; badgeVariant?: string; done?: boolean;
  children: React.ReactNode; defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`hr-task${done ? ' is-done' : ''}${open ? ' is-open' : ''}`}>
      <button type="button" className="hr-task-head" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span className="hr-task-icon">{done ? <Icon name="check" size={24} /> : icon}</span>
        <span className="hr-task-copy">
          <b>{title}</b>
          {subtitle && <small>{subtitle}</small>}
        </span>
        <span className="hr-task-meta">
          {badge && <span className={`hr-badge tone-${badgeVariant}`}>{badge}</span>}
          <span className="hr-task-chev"><Icon name="chevron" size={16} detail="lite" /></span>
        </span>
      </button>
      {open && <div className="hr-task-body">{children}</div>}
    </div>
  );
}

// ── Check-in section ──────────────────────────────────────────────────────────

function CheckinSection({ done, onDone }: { done: boolean; onDone: () => void }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const needsRecovery = !msg.startsWith('✅') && msg.includes('восстановл');

  async function checkin() {
    setLoading(true); setMsg('');
    try {
      const res = await api.checkin();
      setMsg(`✅ Чек-ин выполнен! +${res.xp_gained} XP  +${res.coins_gained} ₳`);
      onDone();
    } catch (e: any) {
      setMsg(e.message);
    } finally { setLoading(false); }
  }

  return (
    <Section icon={<Icon name="check" size={24} />} title="Чек-ин" subtitle={done ? 'Выполнен сегодня' : '+5 XP +5 ₳ · Требует замер восстановления'} done={done}>
      {msg && (
        <div onClick={() => { if (needsRecovery) navigate('/recovery'); }}
          className={`hr-msg ${msg.startsWith('✅') ? 'ok' : 'err'}${needsRecovery ? ' is-link' : ''}`}>
          <StatusText text={msg} />{needsRecovery ? <>{" · нажми, чтобы перейти к замеру "}<Icon name="chevron" size={13} detail="lite" /></> : ''}
        </div>
      )}
      {!done ? (
        <button className="ah-btn primary wide" disabled={loading} onClick={checkin}>
          {loading ? 'Проверяем...' : <><Icon name="check" size={16} detail="lite" />{" Отметить чек-ин (+5 XP)"}</>}
        </button>
      ) : (
        <div className="hr-state ok">
          <Icon name="check" size={16} detail="lite" /> Выполнено сегодня
        </div>
      )}
      {!done && (
        <button className="ah-btn line wide hr-btn-sm hr-gap"
          onClick={() => navigate('/recovery')}>
          Перейти к замеру восстановления <Icon name="arrow" size={16} detail="lite" />
        </button>
      )}
      <div className="hr-hint">
        <Icon name="question" size={12} detail="lite" /> Чтобы выполнить чек-ин, сначала заполни замер восстановления.
      </div>
    </Section>
  );
}

// ── Daily Question section ────────────────────────────────────────────────────


// ── Cases section ─────────────────────────────────────────────────────────────

/** Полноэкранная анимация открытия сундука: кейс трясёт, крышка приоткрывается, из щели бьёт свет. */
function OpeningOverlay({ emoji }: { emoji: string }) {
  return (
    <ArenaOverlay className="hr-opening-overlay">
      <div className="hr-modal hr-modal--opening case-opening" role="status">
        <CaseCharge variant={caseArtVariant(emoji)} label="Открываем…" />
      </div>
    </ArenaOverlay>
  );
}

function CasesSection() {
  const [status, setStatus] = useState<CaseStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [prize, setPrize] = useState<PrizeResult | null>(null);
  const [opening, setOpening] = useState(false);
  const [animEmoji, setAnimEmoji] = useState<string | null>(null);
  const [prizeEmoji, setPrizeEmoji] = useState('🎁');   // which case the prize came from, for its artwork
  const [error, setError] = useState('');

  const load = () => { setLoading(true); api.caseStatus().then(setStatus).catch(() => {}).finally(() => setLoading(false)); };
  useEffect(load, []);

  async function open(fn: () => Promise<PrizeResult>, emoji = '🎁') {
    setOpening(true); setError(''); setAnimEmoji(emoji); setPrizeEmoji(emoji);
    const started = Date.now();
    try {
      const result = await fn();
      const wait = Math.max(0, 1900 - (Date.now() - started));
      setTimeout(() => { setAnimEmoji(null); setPrize(result); load(); setOpening(false); }, wait);
    } catch (e: any) {
      setAnimEmoji(null); setError(e.message); setOpening(false);
    }
  }

  if (loading) return <Section icon={<Icon name="chest" size={24} />} title="Сундуки" subtitle="Ежедневные и специальные награды"><div className="hr-empty">...</div></Section>;
  if (!status) return null;

  const canDaily = status.can_open_daily;
  const dailyReason = status.daily_opened ? 'Уже открыт сегодня'
    : !canDaily ? `Рутина: ${status.routine_pct ?? 0}% из ${status.routine_unlock_pct ?? 50}% для сундука`
    : 'Награда за рутину доступна';

  const cases = [
    { key: 'daily', emoji: '🎁', label: 'Ежедневный сундук', sub: dailyReason, avail: canDaily, fn: api.openDaily },
    ...((status.bonus_case_opens ?? 0) > 0 ? [{
      key: 'bonus', emoji: '⚔️', label: 'Бонусный сундук',
      sub: `Награда командной битвы · осталось ${status.bonus_case_opens}`,
      avail: true, fn: api.openBonus,
    }] : []),
    ...(status.gift_case_available ? [{ key: 'gift', emoji: '🎀', label: 'Подарочный сундук', sub: '🎁 Подарок!', avail: true, fn: api.openGift }] : []),
    ...(status.streak_case_7_available ? [{ key: 's7', emoji: '🔥', label: 'Стрик 7 дней', sub: '+7д стрик', avail: true, fn: () => api.openStreak('7') }] : []),
    ...(status.streak_case_14_available ? [{ key: 's14', emoji: '🔥🔥', label: 'Стрик 14 дней', sub: '+14д стрик', avail: true, fn: () => api.openStreak('14') }] : []),
    ...(status.streak_case_30_available ? [{ key: 's30', emoji: '👑', label: 'Легендарный стрик 30 дней', sub: '👑 Легенда!', avail: true, fn: () => api.openStreak('30') }] : []),
  ];

  return (
    <Section icon={<Icon name="chest" size={24} />} title="Сундуки" subtitle="Открой ежедневный и специальные" done={status.daily_opened} defaultOpen={canDaily}>
      {prize && <PrizeModal result={prize} emoji={prizeEmoji} onClose={() => setPrize(null)} />}
      {animEmoji && <OpeningOverlay emoji={animEmoji} />}
      {error && <div className="hr-msg err" onClick={() => setError('')}>{error}</div>}

      <div className="hr-chests">
        {cases.map(c => (
          <div key={c.key} className={`hr-chest tone-${caseArtVariant(c.key)}${c.avail ? ' is-available' : ''}${c.avail && !opening ? ' is-ready' : ''}`}
            onClick={() => c.avail && !opening && open(c.fn, c.emoji)}>
            <span className="hr-chest-art"><CaseArtwork variant={caseArtVariant(c.key)} /></span>
            <span className="hr-chest-copy">
              <b>{c.label}</b>
              <small>{c.key === 'gift' || c.key === 's30' ? c.sub.slice(c.sub.indexOf(' ') + 1) : c.sub}</small>
            </span>
            {c.avail && !opening && <span className="hr-chest-go"><Icon name="chevron" size={20} detail="lite" /></span>}
            {c.avail && opening && <div className="spinner" />}
          </div>
        ))}
      </div>

      {status.pity_counter > 0 && (
        <div className="hr-hint hr-hint--pity">
          <Icon name="gear" size={12} detail="lite" /> До улучшенного шанса: {6 - status.pity_counter} открытий
        </div>
      )}

      {/* Prize odds */}
      <div className="hr-odds">
        <div className="hr-odds-title"><Icon name="gamepad" size={13} detail="lite" /> Шансы призов</div>
        <div className="hr-odds-row">
          {[
            { emoji: '👑', label: 'Легендарная', pct: '1%', color: '#f3cd78' },
            { emoji: '💜', label: 'Эпическая', pct: '4%', color: '#a98bff' },
            { emoji: '💎', label: 'Редкая', pct: '10%', color: '#5a88eb' },
            { emoji: '✨', label: 'Хорошая', pct: '20%', color: '#6fe0a8' },
            { emoji: '⬜', label: 'Обычная', pct: '65%', color: '#b0b3bb' },
          ].map(t => (
            <div key={t.label} className="hr-odd" style={{ '--tier': t.color } as CSSProperties} title={t.label}>
              <CaseIcon value={t.emoji} size={14} /> <b className="ah-num">{t.pct}</b>
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}

// ── Codeword section ──────────────────────────────────────────────────────────

function CodewordSection() {
  const [word, setWord] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ xp: number; coins: number } | null>(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<{ has_codeword: boolean; daily_used: number; daily_cap: number; xp_reward: number } | null>(null);

  useEffect(() => { api.codewordStatus().then(setStatus).catch(() => {}); }, []);

  async function submit() {
    if (!word.trim()) return;
    setLoading(true); setError('');
    try {
      const res = await api.enterCodeword(word.trim());
      setResult({ xp: res.xp_gained, coins: res.coins_gained });
      setWord('');
      setStatus(s => s ? { ...s, daily_used: s.daily_used + 1 } : s);
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }

  if (!status?.has_codeword) return null;
  const used = status?.daily_used ?? 0;
  const cap = status?.daily_cap ?? 1;
  const done = used >= cap;

  return (
    <Section icon={<Icon name="lock" size={24} />} title="Кодовое слово"
      subtitle={done ? `Использовано сегодня (${used}/${cap})` : `+${status?.xp_reward ?? 30} XP · ${cap - used} раз осталось`}
      done={done} badge={`${used}/${cap}`} badgeVariant="gold">
      {result && <RewardModal xp={result.xp} coins={result.coins} msg="Кодовое слово принято!" onClose={() => setResult(null)} />}
      {error && <div className="hr-msg err" onClick={() => setError('')}>{error}</div>}
      <div className="hr-inline">
        <input
          className="hr-input" placeholder="Введи кодовое слово..."
          value={word} onChange={e => setWord(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && submit()}
          disabled={done}
        />
        <button className="ah-btn primary hr-btn-ok" onClick={submit}
          disabled={loading || done || !word.trim()}>
          {loading ? '...' : 'OK'}
        </button>
      </div>
    </Section>
  );
}

// ── Social Check-in section ───────────────────────────────────────────────────

function SocialSection() {
  const [url, setUrl] = useState('');
  const [platform, setPlatform] = useState('instagram');
  const [screenshotB64, setScreenshotB64] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<ProofStatus | null>(null);
  const [, setTick] = useState(0); // перерисовка таймера раз в минуту

  useEffect(() => {
    api.proofStatus('social').then(setStatus).catch(() => {});
    const t = setInterval(() => setTick(x => x + 1), 60000);
    return () => clearInterval(t);
  }, []);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setScreenshotB64(ev.target?.result as string);
    reader.readAsDataURL(file);
  }

  async function submit() {
    if (!screenshotB64) { setError('Прикрепи скриншот отметки'); return; }
    setLoading(true); setError('');
    try {
      await api.socialCheckin(url || undefined, platform, screenshotB64);
      setPending(true);
      setUrl(''); setScreenshotB64(null);
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }

  // На проверке (после отправки сейчас или с прошлого визита)
  if (pending || status?.pending) {
    return (
      <Section icon={<Icon name="chat" size={24} />} title="Отметка в соц. сетях" subtitle="На проверке" badge="На проверке" badgeVariant="gold">
        <div className="hr-state wait">
          <Icon name="clock" size={16} detail="lite" /> Заявка на проверке у админа.<br />
          <span>XP и монеты будут начислены после одобрения.</span>
        </div>
      </Section>
    );
  }

  // 24ч кулдаун после одобрения
  if (status && !status.can_submit && status.next_available_at) {
    return (
      <Section icon={<Icon name="chat" size={24} />} title="Отметка в соц. сетях" subtitle="Принято — кулдаун 24 ч" done>
        <div className="hr-state">
          <div className="hr-state-ok"><Icon name="check" size={16} detail="lite" /> Последняя отметка принята!</div>
          <div className="hr-state-sub">
            Следующую можно отправить через <b>{timeUntil(status.next_available_at)}</b>
          </div>
        </div>
      </Section>
    );
  }

  return (
    <Section icon={<Icon name="chat" size={24} />} title="Отметка в соц. сетях"
      subtitle={`+15 XP · выложено ${status?.monthly_used ?? 0} из ${status?.monthly_cap ?? 4}, осталось ${Math.max(0, (status?.monthly_cap ?? 4) - (status?.monthly_used ?? 0))} в этом месяце`}>
      {status?.last_status === 'rejected' && (
        <div className="hr-msg warn">
          <Icon name="close" size={13} detail="lite" /> Прошлая заявка отклонена — можешь отправить новую.
        </div>
      )}
      {error && <div className="hr-msg err" onClick={() => setError('')}>{error}</div>}
      <div className="hr-text">
        Сделай пост/историю об ASA Academy с отметкой и прикрепи скриншот.
      </div>
      <select className="hr-input hr-field" value={platform} onChange={e => setPlatform(e.target.value)}>
        <option value="instagram">Instagram</option>
        <option value="tiktok">TikTok</option>
        <option value="vk">ВКонтакте</option>
        <option value="youtube">YouTube</option>
        <option value="other">Другое</option>
      </select>
      <input className="hr-input hr-field" placeholder="Ссылка на пост (необязательно)"
        value={url} onChange={e => setUrl(e.target.value)} />
      <label className={`hr-file${screenshotB64 ? ' is-set' : ''}`}>
        {screenshotB64 ? <><Icon name="check" size={13} detail="lite" />{" Скриншот прикреплён"}</> : <><Icon name="notes" size={13} detail="lite" />{" Прикрепить скриншот *"}</>}
        <input type="file" accept="image/*" onChange={handleFile} style={{ display: 'none' }} />
      </label>
      <button className="ah-btn primary wide" disabled={loading || !screenshotB64} onClick={submit}>
        {loading ? 'Отправляем...' : <><Icon name="chat" size={16} detail="lite" />{" Отправить на проверку"}</>}
      </button>
    </Section>
  );
}

// ── Receipt Upload section ────────────────────────────────────────────────────

function ReceiptSection() {
  // Реферальный конкурс: чеки без кулдауна — каждый чек = отдельный приведённый человек.
  const [screenshotB64, setScreenshotB64] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<ProofStatus | null>(null);

  function reload() { api.proofStatus('receipt').then(setStatus).catch(() => {}); }
  useEffect(() => { reload(); }, []);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => { setScreenshotB64(ev.target?.result as string); setSent(false); };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function submit() {
    if (!screenshotB64) { setError('Прикрепи фото чека'); return; }
    setLoading(true); setError('');
    try {
      await api.uploadReceipt(screenshotB64);
      setSent(true);
      setScreenshotB64(null);
      reload();
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }

  const pendingCount = status?.pending_count ?? 0;

  return (
    <Section icon={<Icon name="wallet" size={24} />} title="Отправить чек" subtitle="+50 XP за каждого приведённого"
      badge={pendingCount > 0 ? `На проверке: ${pendingCount}` : undefined} badgeVariant="gold">
      {sent && (
        <div className="hr-state">
          <div className="hr-state-ok"><Icon name="check" size={16} detail="lite" /> Чек отправлен на проверку.</div>
          <div className="hr-state-sub">Можно сразу отправить следующий.</div>
        </div>
      )}
      {pendingCount > 0 && (
        <div className="hr-msg warn">
          <Icon name="clock" size={13} detail="lite" /> На проверке у админа: <b>{pendingCount}</b>
        </div>
      )}
      {error && <div className="hr-msg err" onClick={() => setError('')}>{error}</div>}
      <div className="hr-text">
        Загрузите чек об оплате атлета, которого вы привели, и нажмите «Отправить». Один чек — один человек, ограничений по количеству нет.
      </div>
      <label className={`hr-file${screenshotB64 ? ' is-set' : ''}`}>
        {screenshotB64 ? <><Icon name="check" size={13} detail="lite" />{" Фото прикреплено"}</> : <><Icon name="notes" size={13} detail="lite" />{" Прикрепить фото чека *"}</>}
        <input type="file" accept="image/*" onChange={handleFile} style={{ display: 'none' }} />
      </label>
      <button className="ah-btn primary wide" disabled={loading || !screenshotB64} onClick={submit}>
        {loading ? 'Отправляем...' : <><Icon name="notes" size={16} detail="lite" />{" Отправить чек на проверку"}</>}
      </button>
    </Section>
  );
}

// ── Workout Upload section ────────────────────────────────────────────────────

// Видео на разбор выбирается по НАПРАВЛЕНИЮ, а не по имени тренера.
// Уходит всем тренерам этого направления — кто первый подтвердит, тот и закрыл.
const SEGMENTS = [
  { key: 'ofp', label: 'ОФП', emoji: '🏋️', desc: 'Общая физическая подготовка' },
  { key: 'hockey', label: 'Хоккей', emoji: '🏒', desc: 'Лёд, техника, вратари' },
];

const MAX_VIDEO_MB = 45;
const MAX_PHOTO_MB = 15;

function WorkoutSection() {
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [videoB64, setVideoB64] = useState<string | null>(null);
  const [videoName, setVideoName] = useState('');
  const [mediaKind, setMediaKind] = useState<'video' | 'photo'>('video');
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(false);
  const [reward, setReward] = useState<{ xp: number; coins: number; msg: string } | null>(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<ProofStatus | null>(null);
  const [, setTick] = useState(0); // перерисовка таймера кулдауна

  useEffect(() => {
    api.proofStatus('workout').then(setStatus).catch(() => {});
    const t = setInterval(() => setTick(x => x + 1), 60000);
    return () => clearInterval(t);
  }, []);

  function handleMedia(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const isPhoto = file.type.startsWith('image');
    const maxMb = isPhoto ? MAX_PHOTO_MB : MAX_VIDEO_MB;
    if (file.size > maxMb * 1024 * 1024) {
      setError(`Файл слишком большой (макс. ${maxMb} МБ) — сожми или обрежь его`);
      return;
    }
    setError('');
    setMediaKind(isPhoto ? 'photo' : 'video');
    const reader = new FileReader();
    reader.onload = (ev) => {
      setVideoB64(ev.target?.result as string);
      setVideoName(file.name);
    };
    reader.readAsDataURL(file);
  }

  async function submit() {
    if (!category) { setError('Выбери направление'); return; }
    if (!videoB64) { setError('Прикрепи видео или фото тренировки — без него отправить нельзя'); return; }
    setLoading(true); setError('');
    try {
      const res = await api.uploadWorkout(desc || undefined, category, videoB64, mediaKind);
      setReward({ xp: 0, coins: 0, msg: res.message });
      setPending(true);
      setDesc(''); setCategory(null); setVideoB64(null); setVideoName(''); setMediaKind('video');
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }

  // Предыдущая тренировка на проверке
  if (pending || status?.pending) {
    return (
      <Section icon={<Icon name="dumbbell" size={24} />} title="Загрузить тренировку" subtitle="На проверке у тренера" badge="На проверке" badgeVariant="gold">
        {reward && <RewardModal msg={reward.msg} onClose={() => setReward(null)} />}
        <div className="hr-state wait">
          <Icon name="clock" size={16} detail="lite" /> Тренировка на проверке у тренера.<br />
          <span>+20 XP и +20 ₳ будут начислены после одобрения.</span>
        </div>
      </Section>
    );
  }

  // Кулдаун между отправками (как у колеса) — показываем сколько ждать
  if (status && !status.can_submit && status.next_available_at) {
    return (
      <Section icon={<Icon name="dumbbell" size={24} />} title="Загрузить тренировку" subtitle="Недавно отправлял — кулдаун" done>
        <div className="hr-state">
          <div className="hr-state-sub">
            Следующую тренировку можно отправить через <b>{timeUntil(status.next_available_at)}</b>
          </div>
        </div>
      </Section>
    );
  }

  return (
    <Section icon={<Icon name="dumbbell" size={24} />} title="Загрузить тренировку" subtitle="+20 XP и +20 ₳ · раз в 6 ч">
      {reward && <RewardModal msg={reward.msg} onClose={() => setReward(null)} />}
      {status?.last_status === 'rejected' && (
        <div className="hr-msg warn">
          <Icon name="close" size={13} detail="lite" /> Прошлая тренировка отклонена — можешь отправить новую.
        </div>
      )}
      {error && <div className="hr-msg err" onClick={() => setError('')}>{error}</div>}

      <div className="hr-label">Выбери направление:</div>
      {SEGMENTS.map(s => (
        <button key={s.key} onClick={() => setCategory(s.key)} className={`hr-option hr-option--seg${category === s.key ? ' is-picked' : ''}`}>
          <span className="hr-option-icon"><Icon name={s.key === 'hockey' ? 'hockey' : 'dumbbell'} size={20} /></span>
          <span className="hr-option-copy">
            <b>{s.label}</b>
            <small>{s.desc}</small>
          </span>
        </button>
      ))}

      {/* Видео или фото — обязательно */}
      <label className={`hr-file${videoB64 ? ' is-set' : ''}`}>
        {videoB64 ? <><Icon name="check" size={13} detail="lite" />{" "}{String(mediaKind === 'photo' ? '📸' : '🎥')}{" "}{String(videoName || 'Файл прикреплён')}</> : <><Icon name="video" size={13} detail="lite" />{" Видео или "}<Icon name="camera" size={13} detail="lite" />{" фото тренировки * (видео до "}{String(MAX_VIDEO_MB)}{" МБ)"}</>}
        <input type="file" accept="video/*,image/*" onChange={handleMedia} style={{ display: 'none' }} />
      </label>

      <input className="hr-input hr-field" placeholder="Описание тренировки (необязательно)"
        value={desc} onChange={e => setDesc(e.target.value)} />
      <button className="ah-btn primary wide"
        disabled={loading || !category || !videoB64} onClick={submit}>
        {loading ? 'Отправляем...' : <><Icon name="strength" size={16} detail="lite" />{" Отправить на проверку"}</>}
      </button>
    </Section>
  );
}

// ── Quiz section ──────────────────────────────────────────────────────────────

/** Один вариант ответа в разборе: верный — зелёный, твой неверный — красный. */
function ReviewOption({ text, right, wrong }: { text: string; right: boolean; wrong: boolean }) {
  return <div className={`hr-option hr-option--review${right ? ' is-right' : wrong ? ' is-wrong' : ''}`}>
    {(right || wrong) && <Icon name={right ? 'check' : 'close'} size={16} />}{text}
  </div>;
}

function QuizSection() {
  const [quiz, setQuiz] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [, setTick] = useState(0); // обновление таймера раз в минуту

  useEffect(() => {
    api.quiz().then(d => setQuiz(d.quiz)).catch(() => {}).finally(() => setLoading(false));
    // История викторин временно убрана — будем добавлять новую позже.
    const t = setInterval(() => setTick(x => x + 1), 60000);
    return () => clearInterval(t);
  }, []);

  // Викторина истекла, пока страница была открыта — прячем форму
  const expired = quiz?.expired || (quiz?.ends_at ? new Date(quiz.ends_at).getTime() <= Date.now() : false);
  // Сохранённый разбор: доступен 24 часа после прохождения
  const storedReview = !!(quiz?.already_done && Array.isArray(quiz?.my_answers) && quiz.my_answers.length > 0);

  if (loading) return null;
  // Нет активной викторины и нет разбора — секцию не показываем.
  if (!quiz || (expired && !storedReview)) return null;

  async function submit() {
    const qs = quiz.questions;
    if (Object.keys(answers).length < qs.length) { setError(`Ответь на все ${qs.length} вопроса`); return; }
    setSubmitting(true); setError('');
    try {
      const arr = qs.map((_: any, i: number) => answers[i] ?? 0);
      const res = await api.answerQuiz(quiz.id, arr);
      setResult(res);
      setQuiz((q: any) => ({ ...q, already_done: true, score: res.score }));
    } catch (e: any) { setError(e.message); }
    finally { setSubmitting(false); }
  }

  return (
    <Section icon={<Icon name="quiz" size={24} />} title="Викторина" subtitle={quiz.title ?? 'Ответь на вопросы'} done={quiz.already_done}>
      {result && (
        <RewardModal xp={result.xp_gained} coins={result.coins_gained}
          msg={`${result.correct_count}/${result.total_questions} верно! Получено: ${Math.round(result.score)} XP`}
          onClose={() => setResult(null)} />
      )}
      {quiz.ends_at && !quiz.already_done && (
        <div className="hr-timer">
          <Icon name="clock" size={13} detail="lite" /> До конца викторины: {timeUntil(quiz.ends_at)}
        </div>
      )}
      {result?.review ? (
        <>
          <div className="hr-result-line">
            Результат: {result.correct_count}/{result.total_questions} верно · разбор ниже
          </div>
          {quiz.questions.map((q: any, qi: number) => {
            const rv = result.review[qi] || {};
            return (
              <div key={q.id} className="hr-question">
                <div className="hr-question-text">{qi + 1}. {q.text}</div>
                {q.options.map((opt: string, oi: number) => (
                  <ReviewOption key={oi} text={opt} right={oi === rv.correct_idx} wrong={oi !== rv.correct_idx && oi === rv.your_idx} />
                ))}
              </div>
            );
          })}
        </>
      ) : storedReview ? (
        <>
          <div className="hr-result-line">
            Результат: {quiz.questions.filter((q: any, i: number) => q.correct_idx === quiz.my_answers[i]).length}/{quiz.questions.length} верно · разбор ниже
          </div>
          {quiz.review_until && (
            <div className="hr-hint hr-hint--center">
              <Icon name="clock" size={12} detail="lite" /> Разбор доступен ещё {timeUntil(quiz.review_until)}
            </div>
          )}
          {quiz.questions.map((q: any, qi: number) => {
            const yourIdx = quiz.my_answers[qi];
            return (
              <div key={q.id} className="hr-question">
                <div className="hr-question-text">{qi + 1}. {q.text}</div>
                {q.options.map((opt: string, oi: number) => (
                  <ReviewOption key={oi} text={opt} right={oi === q.correct_idx} wrong={oi !== q.correct_idx && oi === yourIdx} />
                ))}
              </div>
            );
          })}
        </>
      ) : quiz.already_done ? (
        <div className="hr-empty">
          Ты уже прошёл эту викторину <Icon name="check" size={13} detail="lite" />
        </div>
      ) : (
        <>
          {error && <div className="hr-msg err">{error}</div>}
          {quiz.questions.map((q: any, qi: number) => (
            <div key={q.id} className="hr-question">
              <div className="hr-question-text">{qi + 1}. {q.text}</div>
              {q.options.map((opt: string, oi: number) => (
                <button key={oi} onClick={() => setAnswers(a => ({ ...a, [qi]: oi }))}
                  className={`hr-option${answers[qi] === oi ? ' is-picked' : ''}`}>{opt}</button>
              ))}
            </div>
          ))}
          <button className="ah-btn primary wide"
            disabled={submitting || Object.keys(answers).length < quiz.questions.length} onClick={submit}>
            {submitting ? 'Проверяем...' : 'Ответить на викторину'}
          </button>
        </>
      )}
    </Section>
  );
}

// (Архив викторин удалён — история временно убрана, вернём позже.)

function DuelsSection() {
  const [duels, setDuels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<number | null>(null);

  const load = () => { api.duels().then(setDuels).catch(() => {}).finally(() => setLoading(false)); };
  useEffect(load, []);

  async function act(id: number, accept: boolean) {
    setBusy(id);
    try {
      if (accept) await api.acceptDuel(id); else await api.declineDuel(id);
      load();
    } catch (e: any) { alert(e.message); }
    finally { setBusy(null); }
  }

  async function cancelOwn(id: number) {
    setBusy(id);
    try { await api.cancelDuel(id); load(); }
    catch (e: any) { alert(e.message); }
    finally { setBusy(null); }
  }

  const active = duels.filter(d => d.status === 'active');
  const pending = duels.filter(d => d.status === 'pending');
  const visible = duels.filter(d => d.status === 'pending' || d.status === 'active');

  return (
    <Section icon={<Icon name="swords" size={24} />} title="Дуэли 1×1"
      subtitle={active.length ? `${active.length} активных` : pending.length ? `${pending.length} вызовов` : 'Вызови соперника из карточки атлета'}>
      {visible.length === 0 && !loading && (
        <div className="hr-empty">
          Пока нет дуэлей. Профиль <Icon name="arrow" size={13} detail="lite" /> Найти атлета <Icon name="arrow" size={13} detail="lite" /> карточка игрока <Icon name="arrow" size={13} detail="lite" /> «Вызвать на дуэль 1×1».
        </div>
      )}
      {visible.map(d => (
        <div key={d.id} className="hr-duel">
          <div className="hr-duel-names">
            <span>{d.challenger_name}</span>
            <i>vs</i>
            <span>{d.opponent_name}</span>
          </div>
          <div className="hr-duel-score">
            <b className="ah-num hr-duel-a">{d.challenger_gain} XP</b>
            <small>
              {d.status === 'pending' ? 'ожидание' : d.status === 'active' ? `идёт · ${d.days} дн` : d.status === 'declined' ? 'отклонено' : (d.winner_id ? 'завершено' : 'ничья')}
            </small>
            <b className="ah-num hr-duel-b">{d.opponent_gain} XP</b>
          </div>
          {d.status === 'finished' && d.winner_id && (
            <div className="hr-duel-winner">
              <Icon name="trophy" size={12} detail="lite" /> {d.winner_id === d.challenger_id ? d.challenger_name : d.opponent_name} +{d.reward_coins} ₳
            </div>
          )}
          {d.status === 'pending' && d.i_am_opponent && (
            <div className="hr-duel-actions">
              <button className="ah-btn line hr-btn-sm" disabled={busy === d.id} onClick={() => act(d.id, false)}>Отклонить</button>
              <button className="ah-btn primary hr-btn-sm" disabled={busy === d.id} onClick={() => act(d.id, true)}>Принять</button>
            </div>
          )}
          {d.status === 'pending' && d.i_am_challenger && (
            <div className="hr-duel-wait">
              <div className="hr-duel-note">Ждём ответа соперника…</div>
              <button className="ah-btn line wide hr-btn-sm" disabled={busy === d.id}
                onClick={() => cancelOwn(d.id)}>
                {busy === d.id ? '…' : `Отменить вызов${d.stake_coins > 0 ? ` (вернём ${d.stake_coins} ₳)` : ''}`}
              </button>
            </div>
          )}
          {d.status === 'active' && (
            <div className="hr-duel-note">
              Победителю: <b>{d.reward_coins + (d.stake_coins || 0) * 2} ₳</b>
              {d.stake_coins > 0 && <> · ставка {d.stake_coins} ₳ с каждого</>}
            </div>
          )}
          {(d.status === 'pending') && d.stake_coins > 0 && (
            <div className="hr-duel-note gold">
              Ставка: {d.stake_coins} ₳ с каждого
            </div>
          )}
        </div>
      ))}
    </Section>
  );
}

// ── Тотализатор: ставки монетами на события ──────────────────────────────────
function PredictionsSection() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Awaited<ReturnType<typeof api.predictions>> | null>(null);
  const [amounts, setAmounts] = useState<Record<number, number>>({});
  const [picked, setPicked] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  // Форма создания события (тренеры/админы)
  const [showCreate, setShowCreate] = useState(false);
  const [cTitle, setCTitle] = useState('');
  const [cOpts, setCOpts] = useState('');
  const [cHours, setCHours] = useState(24);

  const load = () => { api.predictions().then(setData).catch(e => setErr(e.message)); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (open && !data) load(); }, [open]);

  async function bet(eventId: number) {
    const option = picked[eventId];
    const amount = amounts[eventId] || 0;
    if (!option || !amount) { setErr('Выбери исход и сумму ставки'); return; }
    setBusy(true); setMsg(''); setErr('');
    try {
      const r = await api.predictionBet(eventId, option, amount);
      setMsg(`✅ Ставка принята! Баланс: ${r.coins} ₳`);
      load();
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  }

  async function create() {
    const opts = cOpts.split(/[;\n]/).map(s => s.trim()).filter(Boolean);
    setBusy(true); setMsg(''); setErr('');
    try {
      await api.predictionCreate(cTitle, opts, cHours);
      setMsg('Событие создано'); setCTitle(''); setCOpts(''); setShowCreate(false);
      load();
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  }

  async function settle(eventId: number, result: string | null) {
    setBusy(true); setMsg(''); setErr('');
    try {
      await api.predictionSettle(eventId, result);
      setMsg(result ? 'Событие рассчитано, выплаты начислены' : 'Событие отменено, ставки возвращены');
      load();
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  }

  return (
    <div className={`hr-predict${open ? ' is-open' : ''}`}>
      <button type="button" className="hr-feature tone-green hr-predict-head" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span className="hr-feature-icon"><Icon name="gamepad" size={30} detail="lite" /></span>
        <span className="hr-feature-copy">
          <span className="ah-kicker">Тотализатор</span>
          <b>Прогнозы</b>
          <small>Ставь монеты на исходы матчей и клубных битв — угадал, забрал банк</small>
        </span>
        <span className="hr-feature-go hr-predict-chev"><Icon name="chevron" size={18} detail="lite" /></span>
      </button>
      {open && (
        <div className="hr-predict-body">
          {!data ? (
            <div className="hr-empty">{err || 'Загрузка…'}</div>
          ) : (
            <>
              <div className="hr-hint">
                Как работает: выбери исход, поставь от {data.min_bet} до {data.max_bet} ₳. После события банк всех ставок
                (минус 10%) делится между угадавшими пропорционально ставке. Никто не угадал — все получают возврат.
                {' '}<Icon name="coin" size={12} detail="lite" /> У тебя: <b className="hr-gold">{data.coins} ₳</b>
              </div>
              {msg && <div className="hr-msg ok"><StatusText text={msg} /></div>}
              {err && <div className="hr-msg err" onClick={() => setErr('')}>{err}</div>}

              {data.is_staff && (
                <div className="hr-predict-staff">
                  <button className="ah-btn line wide hr-btn-sm" onClick={() => setShowCreate(v => !v)}>
                    {showCreate ? 'Скрыть форму' : <><Icon name="plus" size={16} detail="lite" />{" Создать событие (тренер)"}</>}
                  </button>
                  {showCreate && (
                    <div className="hr-predict-form">
                      <input className="hr-input" value={cTitle} onChange={e => setCTitle(e.target.value)} placeholder="Название: ЦСКА — Спартак" />
                      <input className="hr-input" value={cOpts} onChange={e => setCOpts(e.target.value)} placeholder="Исходы через ; : П1; Ничья; П2" />
                      <div className="hr-inline">
                        <span className="hr-label hr-label--inline">Приём, часов:</span>
                        <input className="hr-input hr-input--short" type="number" value={cHours} onChange={e => setCHours(Math.max(1, Number(e.target.value) || 24))} />
                        <button className="ah-btn primary hr-btn-sm hr-grow" disabled={busy} onClick={create}>Создать</button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {data.open.length === 0 && (
                <div className="hr-empty">
                  Открытых событий пока нет — загляни позже.
                </div>
              )}
              {data.open.map((e: any) => (
                <div key={e.id} className="hr-event">
                  <div className="hr-event-title">{e.title}</div>
                  <div className="hr-event-meta">
                    Банк: <b>{e.bank} ₳</b> · до конца приёма: {e.deadline ? timeUntil(e.deadline) : '—'}
                  </div>
                  {e.my_bet ? (
                    <div className="hr-event-mine">
                      Твоя ставка: {e.my_bet.amount} ₳ на «{(e.options.find((o: any) => o.key === e.my_bet.option) || {}).label || e.my_bet.option}»
                    </div>
                  ) : e.closed ? (
                    <div className="hr-hint">Приём ставок закрыт — ждём результат</div>
                  ) : (
                    <>
                      <div className="hr-event-options">
                        {e.options.map((o: any) => (
                          <button key={o.key} onClick={() => setPicked(p => ({ ...p, [e.id]: o.key }))}
                            className={`hr-event-option${picked[e.id] === o.key ? ' is-picked' : ''}`}>
                            <b>{o.label}</b>
                            <small>{o.pool_pct}% банка{o.odds ? ` · ×${o.odds}` : ''}</small>
                          </button>
                        ))}
                      </div>
                      <div className="hr-inline">
                        <input className="hr-input hr-input--bet" type="number" inputMode="numeric" placeholder={`${data.min_bet}–${data.max_bet} ₳`}
                          value={amounts[e.id] || ''} onChange={ev => setAmounts(a => ({ ...a, [e.id]: Math.max(0, Number(ev.target.value) || 0) }))} />
                        <button className="ah-btn gold hr-btn-sm hr-grow" disabled={busy} onClick={() => bet(e.id)}>Поставить</button>
                      </div>
                    </>
                  )}
                  {data.is_staff && (
                    <div className="hr-event-settle">
                      {e.options.map((o: any) => (
                        <button key={o.key} className="ah-btn line hr-btn-xs" disabled={busy}
                          onClick={() => settle(e.id, o.key)}><Icon name="flag" size={12} detail="lite" /> {o.label}</button>
                      ))}
                      <button className="ah-btn line hr-btn-xs hr-danger" disabled={busy}
                        onClick={() => settle(e.id, null)}>Отменить</button>
                    </div>
                  )}
                </div>
              ))}

              {/* История прогнозов («Прошедшие») временно убрана — вернём позже. */}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main Play Page ────────────────────────────────────────────────────────────

export default function Activities() {
  const location = useLocation();
  const navigate = useNavigate();
  const [checkinDone, setCheckinDone] = useState(false);
  const [caseRefreshKey, setCaseRefreshKey] = useState(0);
  const [showDonate, setShowDonate] = useState(false);
  const [showWheel, setShowWheel] = useState(false);

  useEffect(() => {
    const refresh = () => {
      api.me().then(u => {
        setCheckinDone(u.daily_checkin_done);

        setCaseRefreshKey(k => k + 1);
      }).catch(() => {});
    };
    refresh();
    // Re-fetch when the mini-app regains focus/visibility — otherwise the chest
    // gate can stay stale after completing tasks elsewhere
    const onVisible = () => { if (!document.hidden) refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, []);

  useEffect(() => {
    const state = location.state as { scrollTo?: string } | null;
    if (state?.scrollTo) {
      setTimeout(() => {
        const el = document.getElementById(state.scrollTo!);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 350);
    }
  }, [location.state]);

  function handleCheckinDone() {
    setCheckinDone(true);
    setCaseRefreshKey(k => k + 1);
  }

  return (
    <div className="fade-in asa-hut hr-page hr-activities">
      <header className="ah-head hr-head">
        <Link className="ah-back" to="/play" aria-label="К играм" title="К играм"><ArrowLeft size={20} /></Link>
        <div className="hr-head-copy"><span className="ah-kicker">Задания и награды</span><h1 className="ah-title">Активности</h1></div>
      </header>

      {/* 0.0 Зал легенд (10 000+ XP) — самый верх */}
      <button type="button" className="hr-feature hr-feature--hero tone-gold ah-rise" onClick={() => navigate('/legends')}>
        <span className="hr-feature-icon"><Icon name="legends" size={40} detail="lite" /></span>
        <span className="hr-feature-copy">
          <span className="ah-kicker">10 000+ XP</span>
          <b>Зал легенд ASA</b>
          <small>Элита академии. Врата открываются при 10 000 XP — приз и чат легенд</small>
        </span>
        <span className="hr-feature-go"><Icon name="chevron" size={20} detail="lite" /></span>
      </button>

      <div className="hr-feature-grid">
        {/* 0. Card game (Ultimate Team) */}
        <button type="button" className="hr-feature hr-feature--tile tone-violet ah-rise" style={{ '--i': 1 } as CSSProperties} onClick={() => navigate('/cardgame')}>
          <span className="hr-feature-icon"><Icon name="jersey" size={36} /></span>
          <span className="hr-feature-copy">
            <b>Собери свою команду</b>
            <small>Собирай карты игроков, строй состав и сражайся PVE / PVP</small>
          </span>
        </button>

        {/* 0.2 Шахматы */}
        <button type="button" className="hr-feature hr-feature--tile tone-cyan ah-rise" style={{ '--i': 2 } as CSSProperties} onClick={() => navigate('/chess')}>
          <span className="hr-feature-icon"><Icon name="chess" size={34} detail="lite" /></span>
          <span className="hr-feature-copy">
            <b>Шахматы</b>
            <small>Играй с ботом или вызывай атлетов на партию со ставкой</small>
          </span>
        </button>
      </div>

      {/* 0.4 Тотализатор: прогнозы на матчи и битвы */}
      <PredictionsSection />

      {/* 0.5 Колесо фортуны (казино) */}
      <button type="button" className="hr-feature tone-wheel ah-rise" style={{ '--i': 3 } as CSSProperties} onClick={() => setShowWheel(true)}>
        <span className="hr-feature-icon"><Icon name="gamepad" size={32} detail="lite" /></span>
        <span className="hr-feature-copy">
          <span className="ah-kicker">Раз в 24 ч бесплатно</span>
          <b>Колесо фортуны</b>
          <small>Бесплатный прокрут раз в 24 ч · монеты, карты и джекпот</small>
        </span>
        <span className="hr-feature-go"><Icon name="chevron" size={20} detail="lite" /></span>
      </button>

      <h2 className="ah-h2 hr-tasks-title">Задания</h2>

      {/* 1. Check-in */}
      <div id="checkin"><CheckinSection done={checkinDone} onDone={handleCheckinDone} /></div>

      {/* 2. Daily question */}

      {/* 3. Chest */}
      <div id="cases"><CasesSection key={caseRefreshKey} /></div>

      {/* 4. Codeword */}
      <CodewordSection />

      {/* 5. Social */}
      <SocialSection />

      {/* 6. Receipt */}
      <ReceiptSection />

      {/* 7. Workout */}
      <WorkoutSection />


      {/* 8. Quiz */}
      <QuizSection />

      {/* 10.5 Дуэли 1×1 */}
      <DuelsSection />

      {/* 11. Donate / Buy coins via Telegram Stars */}
      <div className="hr-donate">
        <span className="hr-donate-icon"><Icon name="star" size={36} /></span>
        <div className="hr-donate-copy">
          <b>Донат / Купить монеты</b>
          <small>Оплата через Telegram Stars</small>
        </div>
        <button className="ah-btn gold hr-btn-sm" onClick={() => setShowDonate(true)}>
          Купить <Icon name="star" size={16} detail="lite" />
        </button>
      </div>

      {/* The donate sheet keeps the app's own sheet styling, but must sit above the bottom navigation. */}
      {showDonate && createPortal(<DonateModal onClose={() => setShowDonate(false)} />, document.querySelector('.app') ?? document.body)}
      <WheelOfFortune open={showWheel} onClose={() => setShowWheel(false)} />
    </div>
  );
}
