import PackEmoji from '../components/PackEmoji';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Camera, ChevronDown, ChevronRight, Pencil, RefreshCw, Settings, Shield, TrendingUp, Trophy, UserRound } from 'lucide-react';
import { api, type CosmeticsWorn, type PinnedAchievement, type PlayerStats, type RankInfo } from '../api/client';
import { useBack } from '../lib/back';
import useLivePlayer from '../hooks/useLivePlayer';
import BrandLoading from '../components/BrandLoading';
import AchievementBoard from '../components/AchievementBoard';
import Icon, { achievementGlyph } from '../components/Icon';
import { AchievementEmblem } from '../components/GameEmblem';
import RankBadge from '../components/RankBadge';
import RankSheet, { rankLadder } from '../components/RankSheet';
import { ProfileAppearance, useProfileAppearance } from '../components/shop/ProfileAppearance';
import PlayerEditor from '../components/PlayerEditor';
import PlayerAmount from '../components/PlayerAmount';
import { SoundSetting } from '../components/InsigniaFeedback';
import '../player-profile.css';
import './social.css';
import '../hm7-hub.css';

const text = (value: string | null | undefined) => (value || '').replace(/<[^>]+>/g, '').replace(/[\p{Extended_Pictographic}\u{FE0F}\u{20E3}\u{200D}]/gu, '').trim();
const number = (value: number) => Math.round(value || 0).toLocaleString('ru-RU');
type Tab = 'data' | 'progress' | 'awards';
const dayLabel = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');

/** Progress from the athlete's real log: XP by day for two weeks, where the XP came from, the series of days. */
function ProgressCharts({ streak, best }: { streak: number; best: number }) {
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let alive = true; setFailed(false);
    api.playerStats('xp', 30).then(value => { if (alive) setStats(value); }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [retry]);
  if (failed) return <p className="h7-error" role="alert">Графики не загрузились. <button className="h7-link" onClick={() => setRetry(value => value + 1)}>Повторить</button></p>;
  if (!stats) return <p className="h7-quest-note" role="status">Считаем прогресс…</p>;
  const series = stats.series.slice(-14);
  const top = Math.max(1, ...series.map(day => day.earned));
  const earned14 = series.reduce((sum, day) => sum + day.earned, 0);
  const active14 = series.filter(day => day.earned > 0).length;
  const sources = [...stats.sources].filter(source => source.value > 0).sort((a, b) => b.value - a.value).slice(0, 4);
  const sourceTop = Math.max(1, ...sources.map(source => source.value));
  const bestRun = Math.max(best, stats.streak.best, streak);
  return <>
    <section className="h7-card" aria-label="Опыт за 14 дней">
      <div className="h7-sec-head"><b>Опыт за 14 дней</b><small>+{number(earned14)} XP</small></div>
      <div className="h7-chart" role="img" aria-label={`Опыт по дням: всего ${Math.round(earned14)} XP, дней с опытом ${active14} из ${series.length}`}>
        {series.map(day => <span key={day.date} className={day.earned > 0 ? 'on' : ''} title={`${dayLabel(day.date)}: ${Math.round(day.earned)} XP`}><i style={{ height: `${Math.max(day.earned > 0 ? 8 : 3, Math.round(day.earned / top * 100))}%` }} /></span>)}
      </div>
      <div className="h7-chart-axis"><span>{series[0] ? dayLabel(series[0].date) : ''}</span><span>в среднем {number(earned14 / Math.max(1, series.length))} XP в день</span><span>сегодня</span></div>
    </section>
    {sources.length > 0 && <section className="h7-card" aria-label="Откуда опыт">
      <div className="h7-sec-head"><b>Откуда опыт</b><small>за 30 дней</small></div>
      <ul className="h7-hbars">{sources.map(source => <li key={source.name}><span>{source.name}</span><span className="h7-bar"><i style={{ width: `${Math.round(source.value / sourceTop * 100)}%` }} /></span><b>{number(source.value)}</b></li>)}</ul>
    </section>}
    <section className="h7-card" aria-label="Серия дней">
      <div className="h7-sec-head"><b>Серия дней</b><small>дней с опытом: {active14} из {series.length}</small></div>
      <ul className="h7-hbars">
        <li><span>Сейчас</span><span className="h7-bar gold"><i style={{ width: `${bestRun ? Math.round(streak / bestRun * 100) : 0}%` }} /></span><b>{streak}</b></li>
        <li><span>Рекорд</span><span className="h7-bar"><i style={{ width: bestRun ? '100%' : '0%' }} /></span><b>{bestRun}</b></li>
      </ul>
    </section>
  </>;
}

export default function Profile() {
  const { user, error, refreshing, refresh } = useLivePlayer();
  const goBack = useBack('/home');
  const { appearance } = useProfileAppearance();
  const [ranks, setRanks] = useState<RankInfo[]>([]);
  const [ranksError, setRanksError] = useState(false);
  const [ranksOpen, setRanksOpen] = useState(false);
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'progress' ? 'progress' : params.get('tab') === 'awards' ? 'awards' : 'data';
  const setTab = (value: Tab) => setParams(value === 'data' ? {} : { tab: value }, { replace: true });
  const [editing, setEditing] = useState(false);
  const [cos, setCos] = useState<CosmeticsWorn | null>(null);
  useEffect(() => { api.cosmetics().then(r => setCos(r.worn)).catch(() => {}); }, []);
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const [timezone, setTimezone] = useState<number | null>(null);
  const [tzBusy, setTzBusy] = useState(false);
  const [tzMessage, setTzMessage] = useState('');
  const [rankRetry, setRankRetry] = useState(0);
  const [pinned, setPinned] = useState<PinnedAchievement[]>([]);
  const [pinsStatus, setPinsStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [pinsRetry, setPinsRetry] = useState(0);
  useEffect(() => {
    let alive = true;
    setRanksError(false);
    api.ranks().then(value => { if (alive) setRanks(value); }).catch(() => { if (alive) setRanksError(true); });
    return () => { alive = false; };
  }, [rankRetry]);
  useEffect(() => {
    let alive = true;
    setPinsStatus('loading');
    api.pinnedAchievements().then(value => {
      if (alive) { setPinned(value); setPinsStatus('ready'); }
    }).catch(() => { if (alive) setPinsStatus('error'); });
    return () => { alive = false; };
  }, [pinsRetry]);
  const header = <header className="h7-head">
    <button type="button" className="h7-round" onClick={goBack} aria-label="Назад" title="Назад"><ArrowLeft size={20} aria-hidden="true" /></button>
    <div className="h7-head-copy"><span>ASA Game</span><b>Мой профиль</b></div>
    <button type="button" className="h7-round" title="Обновить данные" aria-label="Обновить данные" disabled={refreshing} onClick={() => void refresh()}><RefreshCw size={18} aria-hidden="true" /></button>
  </header>;
  if (!user) return <div className="player-page asa-hut hut-home h7 h7-profile">{header}{error ? <div className="h7-empty" role="alert"><p>{error}</p><button className="h7-btn" onClick={() => void refresh()}>Повторить</button></div> : <BrandLoading label="Собираем карточку игрока" />}</div>;
  const name = user.profile_name || user.username || 'Атлет ASA';
  const ladder = rankLadder(ranks, user.total_xp, user.current_rank);
  const index = ladder.index;
  const current = ladder.current;
  const next = ladder.next;
  const progress = ladder.pct;
  const rankName = text(user.current_rank) || text(current?.name) || 'Новый игрок';
  const photo = user.photo_id && failedPhoto !== user.photo_id ? user.photo_id : null;
  const facts = [['Позиция', user.position], ['Команда', user.team_name], ['Уровень', user.sport_level], ['Возраст', user.age ? String(user.age) : ''], ['Рост', user.height ? `${user.height} см` : ''], ['Вес', user.weight ? `${user.weight} кг` : '']];
  const missing = facts.filter(([, value]) => !value).length;
  const boostOn = !!appearance?.xp_boost_until && new Date(appearance.xp_boost_until).getTime() > Date.now();
  return <div className="player-page asa-hut hut-home h7 h7-profile" data-view={tab}>
    {header}
    {error && <p className="h7-error" role="alert">Данные не обновились. {error}</p>}
    <ProfileAppearance appearance={appearance} variant="profile" className="h7-id">
      <div className="h7-id-row" data-bg={cos?.background ?? undefined}>
        <button className="h7-avatar ip-avatar" data-frame={cos?.frame ?? undefined} aria-label={photo ? 'Изменить фото' : 'Добавить фото'} title={photo ? 'Изменить фото' : 'Добавить фото'} onClick={() => setEditing(true)}>
          {photo ? <img src={photo} alt={`Фото: ${name}`} onError={() => setFailedPhoto(user.photo_id)} /> : <span aria-hidden="true">{name.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase()}</span>}
          <Camera className="h7-avatar-camera" size={13} aria-hidden="true" />
        </button>
        <div className="h7-id-copy">
          <h2>{name}</h2>
          <p>{[user.position, user.team_name].filter(Boolean).join(' · ') || 'Атлет ASA'}</p>
          {appearance?.title && <span className="appearance-title">{appearance.title}</span>}
        </div>
        <button type="button" className="h7-rank" onClick={() => setRanksOpen(true)} aria-haspopup="dialog" aria-label={`Ранг ${rankName}. Открыть все ранги`}><RankBadge index={Math.max(0, index)} size={44} /></button>
      </div>
      <div className="h7-level">
        <div><b className="appearance-rank">{rankName}</b><span>{next ? `до «${text(next.name)}» ещё ${number(Math.max(0, next.xp_required - user.total_xp))} XP` : 'высший ранг'}</span></div>
        <span className="h7-bar" role="progressbar" aria-label="Прогресс до следующего ранга" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}><i style={{ width: `${progress}%` }} /></span>
      </div>
      {(pinned.length > 0 || (cos && cos.emoji.length > 0)) && <div className="h7-id-extra">
        {pinned.map((award, pinIndex) => <button key={award.key} type="button" title={award.name} aria-label={`Награда на карточке: ${award.name}`} onClick={() => setTab('awards')}><AchievementEmblem icon={achievementGlyph(award.key)} achievementKey={award.key} level={award.level ?? 1} tone={pinIndex} size={34} /></button>)}
        {cos && cos.emoji.length > 0 && <span className="h7-id-emoji" aria-label="Мои эмодзи">{cos.emoji.map((e, i) => <i key={i}><PackEmoji ch={e} size={22} /></i>)}</span>}
      </div>}
    </ProfileAppearance>
    <div className="h7-stats">
      <Link to="/stats/xp"><Icon name="xp" size={22} /><span><PlayerAmount value={user.total_xp} /><small>Опыт</small></span></Link>
      <Link to="/stats/coins"><Icon name="coin" size={22} /><span><PlayerAmount value={user.coins} /><small>Монеты</small></span></Link>
      <Link to="/stats/streak"><Icon name="fire" size={22} /><span><PlayerAmount value={user.streak_days} /><small>Серия</small></span></Link>
      <button onClick={() => setTab('awards')}><Icon name="medal" size={22} /><span><PlayerAmount value={user.achievements.length} /><small>Награды</small></span></button>
    </div>
    <nav className="h7-tabs" aria-label="Разделы профиля">{([{ key: 'data', title: 'Игрок', icon: UserRound }, { key: 'progress', title: 'Прогресс', icon: TrendingUp }, { key: 'awards', title: 'Награды', icon: Trophy }] as const).map(item => <button key={item.key} aria-pressed={tab === item.key} onClick={() => setTab(item.key)}><item.icon size={16} aria-hidden="true" />{item.title}</button>)}</nav>

    {tab === 'data' && <section className="h7-panel" aria-label="Данные игрока">
      <dl className="h7-facts">{facts.map(([label, value]) => <div key={label} className={value ? undefined : 'is-empty'}><dt>{label}</dt><dd>{value || 'нет'}</dd></div>)}</dl>
      <button className="h7-btn wide" onClick={() => setEditing(true)}><Pencil size={17} aria-hidden="true" />{missing ? `Заполнить карточку: осталось ${missing}` : 'Редактировать карточку'}</button>
      <div className="h7-links">
        <Link to="/shop"><span>Оформление карточки</span><ChevronRight size={18} aria-hidden="true" /></Link>
        <Link to="/cosmetics"><span>Фоны, рамки и эмодзи</span><ChevronRight size={18} aria-hidden="true" /></Link>
        <Link to="/friends"><span>Друзья и подарки</span><ChevronRight size={18} aria-hidden="true" /></Link>
        {(user.is_admin || user.is_owner || user.is_trainer) && <Link to="/admin"><span>Управление</span><Shield size={18} aria-hidden="true" /></Link>}
      </div>
      <details className="h7-details h7-settings">
        <summary><span><Settings size={16} aria-hidden="true" /> Настройки</span><ChevronDown size={18} aria-hidden="true" /></summary>
        <div className="h7-pad player-settings"><form onSubmit={async event => {
          event.preventDefault(); if (timezone === null || tzBusy) return;
          setTzBusy(true); setTzMessage('');
          try { await api.setTimezone(timezone); await refresh(); setTimezone(null); setTzMessage('Часовой пояс сохранён'); }
          catch (reason) { setTzMessage(reason instanceof Error ? reason.message : 'Не удалось сохранить'); }
          finally { setTzBusy(false); }
        }}><label className="h7-field" htmlFor="player-timezone">Часовой пояс</label><div className="h7-timezone"><select id="player-timezone" value={timezone ?? user.tz_offset ?? 3} disabled={tzBusy} onChange={event => setTimezone(Number(event.target.value))}>{Array.from({ length: 27 }, (_, i) => i - 12).map(offset => <option key={offset} value={offset}>UTC{offset >= 0 ? '+' : ''}{offset}</option>)}</select><button className="h7-btn sm" disabled={tzBusy || timezone === null || timezone === user.tz_offset}>{tzBusy ? 'Сохраняем…' : 'Сохранить'}</button></div>{tzMessage && <p className="h7-quest-note" role="status">{tzMessage}</p>}</form>
        <SoundSetting /></div>
      </details>
    </section>}

    {tab === 'progress' && <section className="h7-panel" aria-label="Прогресс">
      <section className="h7-card h7-rank-card">
        <button type="button" className="h7-rank-now" onClick={() => setRanksOpen(true)} aria-haspopup="dialog"><RankBadge index={Math.max(0, index)} size={56} /><span><small>Сейчас</small><b>{rankName}</b></span></button>
        <ChevronRight size={18} aria-hidden="true" />
        <div className="h7-rank-next">{next && <RankBadge index={index + 1} size={40} locked />}<span><small>{next ? 'Дальше' : 'Вершина'}</small><b>{next ? text(next.name) : ladder.all.length ? 'Высший ранг' : '…'}</b></span></div>
        <span className="h7-bar" role="progressbar" aria-label="Прогресс ранга" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}><i style={{ width: `${progress}%` }} /></span>
        <p>{next ? <><b>{number(user.total_xp)}</b> из {number(next.xp_required)} XP · осталось {number(Math.max(0, next.xp_required - user.total_xp))}</> : <><b>{number(user.total_xp)}</b> XP всего</>}</p>
      </section>
      <ProgressCharts streak={user.streak_days} best={(user as { best_streak_days?: number }).best_streak_days ?? 0} />
      <div className="h7-chips-row">
        <span className={`h7-chip${user.streak_freeze_active ? ' ok' : ''}`}>Защита серии: {user.streak_freeze_active ? 'включена' : 'нет'}</span>
        <span className={`h7-chip${boostOn ? ' gold' : ''}`}>Бустер XP: {boostOn ? '×1,5' : 'нет'}</span>
      </div>
      <div className="h7-links">
        <Link to="/stats/xp"><span>Вся история и графики</span><TrendingUp size={18} aria-hidden="true" /></Link>
        <button onClick={() => setRanksOpen(true)}><span>Все ранги</span><ChevronRight size={18} aria-hidden="true" /></button>
        <Link to="/leaderboard"><span>Рейтинг атлетов</span><ChevronRight size={18} aria-hidden="true" /></Link>
      </div>
      {ranksError && <p className="h7-error" role="alert">Ранги не загрузились. <button className="h7-link" onClick={() => setRankRetry(value => value + 1)}>Повторить</button></p>}
    </section>}

    {tab === 'awards' && <AchievementBoard pinned={pinned} onPinnedChange={setPinned} pinsStatus={pinsStatus} onRetryPins={() => setPinsRetry(value => value + 1)} />}

    {editing && <PlayerEditor user={user} onClose={() => setEditing(false)} onSaved={refresh} />}
    {ranksOpen && <RankSheet ranks={ranks} totalXp={user.total_xp} storedRank={user.current_rank} error={ranksError} onRetry={() => setRankRetry(value => value + 1)} onClose={() => setRanksOpen(false)} />}
  </div>;
}
