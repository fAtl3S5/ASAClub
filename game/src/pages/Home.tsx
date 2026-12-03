import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type LeaderboardEntry, type RankInfo, type RoutineToday, type PlayerStats } from '../api/client';
import useLivePlayer from '../hooks/useLivePlayer';
import PlayerAmount from '../components/PlayerAmount';
import Icon from '../components/Icon';
import { CoinA, Flame, FormPulse, MedalIcon, ProgressRing, RoutineBoard, TrophyIcon, XpBolt } from '../components/home/StatIcons';
import SportHeader from '../components/SportHeader';
import RankBadge from '../components/RankBadge';
import AtlantFace, { AtlantBolts } from '../components/AtlantFace';
import RankSheet, { rankLadder } from '../components/RankSheet';
import { ProfileAppearance, useProfileAppearance } from '../components/shop/ProfileAppearance';
import BrandLoading from '../components/BrandLoading';
import '../hm-cards.css';
import '../hm-companion.css';
import './home-spacing.css';

type Loadable<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T };

const cleanText = (value: string | null | undefined) => (value || '').replace(/<[^>]+>/g, '').replace(/[\p{Extended_Pictographic}\u{FE0F}\u{20E3}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();
const number = (value: number) => Math.round(value).toLocaleString('ru-RU');
// The entrance (staggered rise, counting numbers, filling bars) plays once per app session, not on every return to Home.
let introPlayed = false;

export default function Home() {
  const { appearance } = useProfileAppearance();
  const { user, error, refresh } = useLivePlayer();
  const [ranks, setRanks] = useState<RankInfo[]>([]);
  const [ranksError, setRanksError] = useState(false);
  const [ranksOpen, setRanksOpen] = useState(false);
  const [routine, setRoutine] = useState<RoutineToday | null>(null);
  const [routineError, setRoutineError] = useState(false);
  const [board, setBoard] = useState<Loadable<LeaderboardEntry[]>>({ status: 'loading' });
  const [retry, setRetry] = useState(0);
  const [week, setWeek] = useState<Loadable<PlayerStats>>({ status: 'loading' });
  const [intro] = useState(() => !introPlayed);
  // the rank card and the academy top-5 sit side by side; a swipe (scroll snap) moves between them, the dots follow
  const cards = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(0);
  const onCardsScroll = () => { const el = cards.current; if (el) setSlide(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))); };
  const goSlide = (i: number) => cards.current?.scrollTo({ left: i * cards.current.clientWidth, behavior: 'smooth' });
  const ready = !!user;
  useEffect(() => { if (ready) introPlayed = true; }, [ready]);

  useEffect(() => {
    let alive = true;
    setRoutineError(false);
    setRoutine(null); setRanks([]);
    setBoard({ status: 'loading' });
    setRanksError(false);
    setWeek({ status: 'loading' });
    api.playerStats('streak', 0).then(data => { if (alive) setWeek({ status: 'ready', data }); }).catch(() => { if (alive) setWeek({ status: 'error' }); });
    api.ranks().then(value => { if (alive) setRanks(value); }).catch(() => { if (alive) setRanksError(true); });
    api.routineToday().then(value => { if (alive) setRoutine(value); }).catch(() => { if (alive) setRoutineError(true); });
    api.leaderboard().then(data => { if (alive) setBoard({ status: 'ready', data }); }).catch(() => { if (alive) setBoard({ status: 'error' }); });
    return () => { alive = false; };
  }, [retry]);

  const reload = () => { void refresh(); setRetry(value => value + 1); };
  if (error && !user) return <div className="sport-page asa-hut hut-home"><SportHeader /><div className="sport-chart-state" role="alert"><Icon name="freeze" size={34} /><p>{error}</p><button className="sport-solid-button" onClick={reload}>Повторить <Icon name="arrow" size={18} /></button></div></div>;
  if (!user) return <div className="sport-page asa-hut hut-home"><SportHeader /><BrandLoading label="Загружаем профиль" /></div>;

  const ownName = user.profile_name?.trim();
  const name = ownName || user.username || 'Атлет ASA';
  const ladder = rankLadder(ranks, user.total_xp, user.current_rank);
  const { next, pct } = ladder;
  const rankIndex = ladder.index;
  const rankName = cleanText(user.current_rank) || cleanText(ladder.current?.name) || 'Новый игрок';
  const tasks = routine?.blocks.flatMap(block => block.tasks) || [];
  const done = routine?.done_tasks ?? tasks.filter(task => task.done).length;
  const totalTasks = routine?.total_tasks ?? tasks.length;
  const routinePct = routine?.pct ?? (totalTasks ? Math.round(done / totalTasks * 100) : 0);
  const nextTask = tasks.find(task => task.required && !task.done) || tasks.find(task => !task.done);
  const place = board.status === 'ready' ? board.data.find(row => row.tg_id === user.tg_id)?.rank ?? null : null;
  const weekDays = week.status === 'ready' && Array.isArray(week.data.series) ? week.data.series.slice(-7) : null;
  const today = week.status === 'ready' ? week.data.today : null;

  return <div className={'sport-page hm asa-hut hut-home' + (intro ? ' hm--intro' : '')}>
    <SportHeader />
    {error && <p className="hm-alert" role="alert">Данные не обновились. {error}</p>}

    <section className="hm-top" aria-labelledby="home-title">
      <div className="hm-greeting">
        <h1 id="home-title">Привет, <span className="hm-name">{ownName ? ownName.split(/\s+/)[0] : 'атлет'}</span></h1>
        {!ownName && <Link to="/profile" className="hm-link">Укажи своё имя в карточке<Icon name="arrow" size={15} /></Link>}
        {appearance?.title && <span className="appearance-title">{appearance.title}</span>}
        {appearance?.xp_boost_until && new Date(appearance.xp_boost_until).getTime() > Date.now() && <Link to="/shop" className="appearance-title appearance-boost" title="Бустер XP активен"><Icon name="xp" size={12} />×1,5 XP до {new Date(appearance.xp_boost_until).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</Link>}
      </div>
      <ProfileAppearance appearance={appearance} variant="home">
        <div className="hm-cards" ref={cards} onScroll={onCardsScroll}>
        <div className="player-card arena-athlete hm-athlete" aria-label={'Игрок: ' + name}>
          <span className="hm-atlant-fx" aria-hidden="true"><i /><i /><i /></span>
          <AtlantFace className="hm-atlant" />
          <AtlantBolts />
          <button type="button" className="hm-rank" onClick={() => setRanksOpen(true)} aria-haspopup="dialog" aria-label={'Ранг ' + rankName + '. Открыть все ранги'}>
            <RankBadge index={Math.max(0, rankIndex)} size={112} />
          </button>
          <div className="ins-rank-body">
            <span className="ins-rank-caption">{ladder.all.length ? 'Ранг ' + (rankIndex + 1) + ' из ' + ladder.all.length : 'Твой ранг'}</span>
            <b className="appearance-rank ins-rank-name">{rankName}</b>
            <div className="hm-rank-progress-label"><span>{next ? <>До «{cleanText(next.name)}»</> : 'Прогресс ранга'}</span><b>{Math.round(pct)}%</b></div>
            <span className="hm-xp-track" role="progressbar" aria-label="Прогресс ранга" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={next ? `${Math.round(pct)}%. Осталось ${number(next.xp_required - user.total_xp)} XP до ${cleanText(next.name)}` : ladder.all.length ? 'Высший ранг' : 'Данные рангов пока недоступны'}><i key={ranks.length ? 'ranks' : 'wait'} style={{ width:`${pct}%` }} /></span>
            <div className="ins-rank-foot"><Link to="/stats/xp" className="ins-xp-total"><PlayerAmount value={user.total_xp} suffix=" XP" /></Link><span className="hm-next">{next ? <>ещё <b>{number(next.xp_required - user.total_xp)} XP</b></> : ladder.all.length ? 'Высший ранг' : ranksError ? 'Ранги недоступны' : 'Загрузка…'}</span></div>
          </div>
        </div>
        <TopFiveCard board={board} me={user.tg_id} myXp={user.total_xp} ranks={ranks} />
        </div>
        <div className="hm-dots" role="tablist" aria-label="Листы карточки">
          {['Мой ранг', 'Топ-5 академии'].map((t, i) => <button key={t} type="button" role="tab" aria-selected={slide === i} aria-label={t} className={slide === i ? 'on' : undefined} onClick={() => goSlide(i)} />)}
        </div>
      </ProfileAppearance>
      <div className="arena-wallet hm-wallet">
        <Link to="/stats/xp" className="hm-stat tone-xp" aria-label={'Опыт: ' + user.total_xp + '. Открыть статистику'}>
          <i className="ht-go" aria-hidden="true"><Icon name="chevron" size={14} /></i>
          <span className="hm-stat-art"><XpBolt size={50} /></span>
          <PlayerAmount value={user.total_xp} intro={intro} /><span className="hm-stat-label">Опыт</span>
          <span className="ht-meter" aria-hidden="true"><i style={{ width: Math.max(4, Math.min(100, pct)) + '%' }} /></span>
        </Link>
        <Link to="/stats/coins" className="hm-stat tone-coin" aria-label={'Монеты: ' + user.coins + '. Открыть статистику'}>
          <i className="ht-go" aria-hidden="true"><Icon name="chevron" size={14} /></i>
          <span className="hm-stat-art"><CoinA size={50} /></span>
          <PlayerAmount value={user.coins} intro={intro} /><span className="hm-stat-label">Монеты</span>
          <span className="ht-meter ht-meter-coin" aria-hidden="true"><i /></span>
        </Link>
        <Link to="/stats/streak" className={'hm-stat tone-streak' + (user.streak_days > 0 ? ' is-lit' : '')} aria-label={'Стрик: ' + user.streak_days + ' дней. Открыть статистику'}>
          <i className="ht-go" aria-hidden="true"><Icon name="chevron" size={14} /></i>
          <span className="hm-stat-art"><Flame size={50} lit={user.streak_days > 0} /></span>
          <PlayerAmount value={user.streak_days} intro={intro} /><span className="hm-stat-label">Дни серии</span>
          <span className="ht-week" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => { const d = weekDays?.[(weekDays?.length || 0) - 7 + i]; return <i key={i} className={(d?.active ? 'is-on' : '') + (d && d.date === today ? ' is-today' : '')} />; })}</span>
        </Link>
      </div>
      <Link to="/routine" className={'hm-button ins-primary ht-routine' + (routinePct >= 100 ? ' is-done' : '')} aria-label={'Рутина. ' + (routine ? `${done} из ${totalTasks}, ${routinePct}% выполнено` : 'Открыть рутину')}>
        <span className="ht-r-icon"><ProgressRing pct={routine ? routinePct : 0} size={62} stroke={4} /><RoutineBoard size={36} /></span>
        <span className="hm-cta-copy"><b>Рутина</b><small>{routine ? `${done} из ${totalTasks} · ${routinePct}% выполнено` : routineError ? 'Открыть рутину' : 'Загружаем прогресс…'}</small></span>
        <span className="ht-r-go" aria-hidden="true"><Icon name="arrow" size={20} /></span>
        <span className="classic-routine-progress" aria-hidden="true"><i key={routine ? 'ready' : 'wait'} style={{ width: Math.max(0, Math.min(100, routinePct)) + '%' }} /></span>
      </Link>
      {routine && <p className="hm-next-action">{nextTask ? `Далее: ${cleanText(nextTask.label) || 'продолжить дневной план'}` : 'Все пункты на сегодня выполнены'}</p>}
      {routineError && <p className="hm-state">Рутина временно недоступна. <button className="hm-link" onClick={reload}>Повторить</button></p>}
    </section>

    <nav className="hm-secondary ht-pair-nav" aria-label="Результаты атлета">
      <Link to="/profile?tab=awards" className="hm-achievements-button ht-pair ht-pair-ach"><MedalIcon size={52} className="ht-pair-art" /><span className="ht-pair-copy"><b>Достижения</b><small>{user.achievements.length} открыто</small></span><i className="ht-go" aria-hidden="true"><Icon name="chevron" size={14} /></i></Link>
      <Link to="/leaderboard" className="hm-leaderboard-button ht-pair ht-pair-top"><TrophyIcon size={52} className="ht-pair-art" /><span className="ht-pair-copy"><b>Рейтинг</b><small>{place ? `Место #${place}` : 'Атлеты ASA'}</small></span><i className="ht-go" aria-hidden="true"><Icon name="chevron" size={14} /></i></Link>
    </nav>
    <details className="hm-series-details"><summary><span className="ht-ser-art"><Flame size={34} lit={user.streak_days > 0} /></span><span className="ht-ser-copy"><b>Серия</b><small>{user.streak_days > 0 ? user.streak_days + ' дней подряд' : 'Начни новую серию'}</small></span>{weekDays && <span className="hm-series-strip ht-ser-dots" aria-hidden="true">{weekDays.slice(-7).map(day => <i key={day.date} className={(day.active ? 'on' : '') + (day.date === today ? ' is-today' : '')} />)}</span>}<i className="ht-ser-chev" aria-hidden="true"><Icon name="chevron" size={16} /></i></summary>    <section className="hm-section ins-week" aria-labelledby="week-title">
      <div className="hm-section-head"><h2 className="hm-title" id="week-title">Серия</h2><Link to="/stats/streak" className="hm-link">Вся история<Icon name="arrow" size={15} /></Link></div>
      <div className="hm-series-summary"><Flame size={44} lit={user.streak_days > 0} /><span><b>{user.streak_days} дней</b><small>Текущая серия</small></span></div>
      {weekDays ? <div className="ins-week-grid">{weekDays.map(day => <Link to="/stats/streak" key={day.date} className={(day.active ? 'is-active' : '') + (day.date === today ? ' is-today' : '')} aria-current={day.date === today ? 'date' : undefined} aria-label={new Date(day.date + 'T12:00:00').toLocaleDateString('ru-RU') + (day.active ? ', рутина выполнена' : ', нет выполненной рутины')}><small>{new Date(day.date + 'T12:00:00').toLocaleDateString('ru-RU', { weekday: 'short' })}</small>{day.active ? <Flame size={26} /> : <i className="ht-day-dot" aria-hidden="true" />}<b>{new Date(day.date + 'T12:00:00').getDate()}</b></Link>)}</div> : <p className="hm-state">{week.status === 'loading' ? 'Загружаем серию…' : 'История серии недоступна'}</p>}
    </section>

</details>
    <section className="hm-section hm-form-fold" aria-labelledby="form-title">
      <Link to="/form" className="hm-form-toggle hm-form-link" aria-describedby="form-title">
        <span className="ht-form-art"><FormPulse size={44} /></span>
        <span className="ht-form-copy"><h2 className="hm-title" id="form-title">Моя форма</h2><small>Вес · сон · пульс · шаги · графики</small></span>
        <span className="hm-form-hint">Открыть<Icon name="chevron" size={16} /></span>
      </Link>
    </section>
    {ranksOpen && <RankSheet ranks={ranks} totalXp={user.total_xp} storedRank={user.current_rank} error={ranksError} onRetry={reload} onClose={() => setRanksOpen(false)} />}

  </div>;
}


// The second sheet of the rank card: the academy's five best by XP, the viewer's own row highlighted or their place and the gap below.
function TopFiveCard({ board, me, myXp, ranks }: { board: Loadable<LeaderboardEntry[]>; me: number; myXp: number; ranks: RankInfo[] }) {
  const badgeIndex = (r: LeaderboardEntry) => Math.max(0, rankLadder(ranks, r.total_xp, r.current_rank).index);
  const rows = board.status === 'ready' ? board.data.slice(0, 5) : [];
  const mine = board.status === 'ready' ? board.data.find(r => r.tg_id === me) : undefined;
  const inTop = rows.some(r => r.tg_id === me);
  const gap = rows.length >= 5 && !inTop ? Math.max(0, rows[4].total_xp - myXp + 1) : 0;
  return (
    <div className="player-card hm-athlete hm-top5" aria-label="Топ-5 академии по опыту">
      <div className="hm-top5-head"><span>Топ-5 академии</span><small>по XP</small></div>
      {board.status === 'loading' && <p className="hm-top5-note">Считаем рейтинг…</p>}
      {board.status === 'error' && <p className="hm-top5-note">Рейтинг не загрузился. Потяните, чтобы обновить.</p>}
      {rows.length > 0 && (
        <ol className="hm-top5-list">
          {rows.map(r => (
            <li key={r.tg_id} className={`p${r.rank}${r.tg_id === me ? ' me' : ''}`}>
              <Link to="/leaderboard" aria-label={`${r.rank}-е место: ${cleanText(r.profile_name)}, ${number(r.total_xp)} XP`}>
                <b className="hm-top5-num">{r.rank}</b>
                <span className="hm-top5-ava" aria-hidden="true"><RankBadge index={badgeIndex(r)} size={30} /></span>
                <span className="hm-top5-who"><span className="hm-top5-name">{cleanText(r.profile_name)}{r.tg_id === me ? ' (вы)' : ''}</span><small className="hm-top5-rank">{cleanText(r.current_rank) || ''}</small></span>
                <b className="hm-top5-xp">{number(r.total_xp)}</b>
              </Link>
            </li>
          ))}
        </ol>
      )}
      {board.status === 'ready' && !inTop && (
        <Link to="/leaderboard" className="hm-top5-foot">
          <span>{mine ? `Вы — ${mine.rank}-е место · ${number(myXp)} XP` : `Вы · ${number(myXp)} XP`}</span>
          {gap > 0 && <b>до топ-5 ещё {number(gap)} XP</b>}
        </Link>
      )}
      {board.status === 'ready' && inTop && <Link to="/leaderboard" className="hm-top5-foot"><span>Вы в пятёрке лучших</span><b>весь рейтинг ›</b></Link>}
    </div>
  );
}
