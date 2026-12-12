import { progress } from '../games/useDrill';
import { lineup } from '../games/circuit';
import '../games/daily.css';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ChevronRight, Gamepad2, Gift, Lock, Sparkles, Users } from 'lucide-react';
import { api, type CaseShopState, type CaseStatus } from '../api/client';
import WheelArt from '../components/WheelArt';
import { useBack } from '../lib/back';
import { useMembership } from '../components/membership/useMembership';
import { type IconName } from '../components/Icon';
import GameIcon from '../components/home/GameIcons';
import RoyalPassBanner from '../components/home/RoyalPassBanner';
import SportHeader from '../components/SportHeader';
import WheelOfFortune from '../components/WheelOfFortune';
import CaseArtwork from '../components/CaseArtwork';
import { hockeyApi, type HockeyPlayer } from '../api/hockey';
import { monogramOf, tierOf, usePhoto } from '../components/HockeyUi';
import './play-cover.css';
import '../play.css';
import '../play-hub.css';
import '../asa-hut-theme.css';
import '../hut-team.css';
import '../hm7-hub.css';

const tabs = [
  { id: 'games', label: 'Игры', icon: Gamepad2 },
  { id: 'team', label: 'Моя команда', icon: Users },
  { id: 'rewards', label: 'Награды', icon: Gift },
] as const;
type Tab = typeof tabs[number]['id'];
type Entry = { path: string; title: string; note: string; icon: IconName | 'goal' | 'lamp' | 'glove3' | 'memory' | 'grid3' | 'puck2048' | 'sudoku' | 'snake' | 'pong' | 'hangman'; tone: string; mode: string };

const games: Entry[] = [
  { path: '/chess', title: 'Шахматы', note: 'Тактика на 64 клетках', icon: 'chess', tone: 'gold', mode: 'ИИ / атлеты' },
  { path: '/play/checkers', title: 'Шашки', note: 'Комбинации и дамки', icon: 'checkers', tone: 'coral', mode: 'Против ИИ' },
  { path: '/play/durak', title: 'Дурак', note: 'Козырь в твоих руках', icon: 'cards', tone: 'violet', mode: 'Против ИИ' },
  { path: '/play/airhockey', title: 'Аэрохоккей', note: 'Скорость и точность', icon: 'puck', tone: 'mint', mode: 'Против ИИ' },
  { path: '/play/seabattle', title: 'Морской бой', note: 'Найди флот соперника', icon: 'anchor', tone: 'ice', mode: 'ИИ / атлеты / 2×2' },
  { path: '/play/penalty', title: 'Буллиты', note: 'Забей вратарю свайпом', icon: 'goal', tone: 'gold', mode: 'Бросок' },
  { path: '/play/reaction', title: 'Кто быстрее', note: 'Реакция на лампу', icon: 'lamp', tone: 'violet', mode: 'Вдвоём / ИИ' },
  { path: '/play/goalie', title: 'Вратарь', note: 'Лови шайбы щитками', icon: 'glove3', tone: 'ice', mode: 'Реакция' },
  { path: '/play/memory', title: 'Память карт', note: 'Найди все пары', icon: 'memory', tone: 'mint', mode: 'Головоломка' },
  { path: '/play/tictactoe', title: 'Крестики-нолики', note: 'Три в ряд', icon: 'grid3', tone: 'coral', mode: 'Вдвоём / ИИ' },
  { path: '/play/2048', title: '2048 на шайбах', note: 'Сложи шайбы до 2048', icon: 'puck2048', tone: 'gold', mode: 'Головоломка' },
  { path: '/play/sudoku', title: 'Судоку', note: 'Цифры без повторов', icon: 'sudoku', tone: 'ice', mode: 'Головоломка' },
  { path: '/play/snake', title: 'Змейка', note: 'Собирай шайбы на льду', icon: 'snake', tone: 'mint', mode: 'Аркада' },
  { path: '/play/pong', title: 'Пинг-понг', note: 'Ракетка против ракетки', icon: 'pong', tone: 'coral', mode: 'Вдвоём / ИИ' },
  { path: '/play/hangman', title: 'Виселица', note: 'Угадай хоккейный термин', icon: 'hangman', tone: 'violet', mode: 'Слова' },
];
const teams: Entry[] = [
  { path: '/team', title: 'Моя команда', note: 'Участники, роли и союзы', icon: 'club', tone: 'ice', mode: 'Состав' },
  { path: '/battles', title: 'Командные битвы', note: 'Общий результат атлетов', icon: 'battle', tone: 'coral', mode: 'Соревнования' },
  { path: '/club-base', title: 'База команды', note: 'Постройки и улучшения клуба', icon: 'home', tone: 'mint', mode: 'Развитие' },
];

/** One square-cut arena tile. `wide` spans the grid and lays the art beside the copy. */
function HubTile({ entry, index, wide = false, number }: { entry: Entry; index: number; wide?: boolean; number?: number }) {
  const { locked } = useMembership();
  return <Link to={entry.path} className={`hp-tile hp-${entry.tone}${wide ? ' hp-tile-wide' : ''}${locked ? ' hp-locked' : ''} ah-rise`}
    style={{ '--i': index + 3 } as CSSProperties}>
    <span className="hp-emblem"><GameIcon name={entry.icon} size={wide ? 44 : 38} /></span>
    <span className="hp-copy">
      <span className="hp-mode">{number !== undefined && <i className="ah-num">{String(number).padStart(2, '0')}</i>}{entry.mode}</span>
      <strong>{entry.title}</strong>
      <small>{entry.note}</small>
    </span>
    {locked ? <Lock className="hp-arrow" size={16} aria-hidden="true" /> : <ArrowRight className="hp-arrow" size={18} aria-hidden="true" />}
  </Link>;
}

function SectionHead({ title, note }: { title: string; note?: string }) {
  return <div className="hp-section"><h2>{title}</h2>{note && <span>{note}</span>}</div>;
}

function timeLeft(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'скоро';
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h} ч ${m} мин` : `${Math.max(1, m)} мин`;
}

export function WheelPage() {
  const goBack = useBack('/play?tab=rewards');
  return <div className="asa-hut hut-zone hut-pad hut-wheel h7 h7-wheel-page">
    <header className="h7-head">
      <button type="button" className="h7-round" onClick={goBack} aria-label="Назад" title="Назад"><ArrowLeft size={20} aria-hidden="true" /></button>
      <div className="h7-head-copy"><span>Награды</span><b>Колесо фортуны</b></div>
    </header>
    <WheelOfFortune open inline onClose={goBack} />
  </div>;
}

type Wheel = Awaited<ReturnType<typeof api.wheelStatus>>;

/** Available rewards: wheel and case inventory. */
function Rewards() {
  const [wheel, setWheel] = useState<Wheel | null>(null);
  const [cases, setCases] = useState<CaseStatus | null>(null);
  const [shop, setShop] = useState<CaseShopState | null>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    let on = true;
    api.wheelStatus().then(value => { if (on) setWheel(value); }).catch(() => undefined);
    api.caseStatus().then(value => { if (on) setCases(value); }).catch(() => undefined);
    api.caseShop().then(value => { if (on) setShop(value); }).catch(() => undefined);
    const timer = window.setInterval(() => tick(value => value + 1), 60000);
    return () => { on = false; window.clearInterval(timer); };
  }, []);
  const free = wheel?.free_available ?? false;
  const ready = cases ? (cases.gift_case_available ? 1 : 0) + (cases.streak_case_7_available ? 1 : 0)
    + (cases.streak_case_14_available ? 1 : 0) + (cases.streak_case_30_available ? 1 : 0) + (cases.bonus_case_opens || 0) : 0;
  const stock = shop ? shop.products.reduce((sum, product) => sum + (product.inventory || 0), 0) : 0;
  const total = ready + stock;
  return <div className="h7 h7-rewards">
    <Link className={`h7-wheel-card ah-rise${free ? ' is-free' : ''}`} style={{ '--i': 1 } as CSSProperties} to="/play/wheel">
      <span className="h7-wheel-card-art"><WheelArt size={118} spinning={free} /></span>
      <span className="h7-wheel-card-copy">
        <span className="h7-kicker">Раз в сутки бесплатно</span>
        <strong>Колесо фортуны</strong>
        <span className={`h7-state${free ? ' ok' : ''}`}>{!wheel ? 'Проверяем…' : free ? 'Можно крутить' : wheel.next_free_at ? `Бесплатно через ${timeLeft(wheel.next_free_at)}` : `Спин за ${wheel.spin_cost} ₳`}</span>
        <b className={`h7-btn sm${free ? ' gold' : ''}`}>{free || !wheel ? 'Крутить' : `Крутить за ${wheel.spin_cost} ₳`}<ArrowRight size={16} aria-hidden="true" /></b>
      </span>
    </Link>

    <Link className="h7-row h7-cases-row ah-rise" style={{ '--i': 2 } as CSSProperties} to="/cases">
      <span className="h7-cases-row-art"><CaseArtwork variant={ready ? 'power' : 'ice'} />{total > 0 && <i className="h7-count">{total}</i>}</span>
      <span className="h7-row-copy"><b>Мои кейсы</b><small>{!cases ? 'Проверяем…' : total > 0 ? `Можно открыть: ${total}` : 'Здесь появятся полученные и купленные кейсы'}</small></span>
      <span className="h7-go">Открыть<ChevronRight size={18} aria-hidden="true" /></span>
    </Link>
    <Link className="h7-row h7-shop-row ah-rise" style={{ '--i': 3 } as CSSProperties} to="/cases?tab=shop">
      <span className="h7-row-icon"><Sparkles size={20} aria-hidden="true" /></span>
      <span className="h7-row-copy"><b>Магазин кейсов</b><small>Ice, Power и Legend за монеты</small></span>
      <ChevronRight size={20} aria-hidden="true" />
    </Link>
  </div>;
}

// The cover of the manager tile: three real cards of the catalogue (McDavid, Kucherov, Draisaitl). While they load, or if the
// catalogue does not answer, the drawn cards below stay.
const COVER_STARS = ['McDavid', 'Kucherov', 'Draisaitl'];
const TIER_COLOR: Record<string, string> = { elite: '#f1c75b', gold: '#f1c75b', silver: '#9db4ff', bronze: '#d08a5a' };

function CoverCard({ p, side }: { p: HockeyPlayer; side: -1 | 0 | 1 }) {
  const photo = usePhoto(p.photo_path, true);
  const color = TIER_COLOR[tierOf(p.ovr)];
  return <span className={`hp-cover-card${side === 0 ? ' mid' : ''}`} style={{ '--tilt': `${side * 9}deg`, '--tier': color } as CSSProperties}>
    {photo.src ? <img src={photo.src} alt="" decoding="async" onError={photo.onError} /> : <span className="hp-cover-mono">{monogramOf(p)}</span>}
    <b>{p.ovr ?? '—'}</b><em>{(p.full_name_ru ?? p.latin_name).trim().split(/\s+/).slice(-1)[0]}</em>
  </span>;
}

function ManagerArt() {
  const [stars, setStars] = useState<HockeyPlayer[] | null>(null);
  useEffect(() => {
    let alive = true;
    Promise.all(COVER_STARS.map(q => hockeyApi.players({ q, sort: 'ovr', order: 'desc', limit: 1 }).then(r => r.items[0]).catch(() => undefined)))
      .then(list => { if (alive && list.every(Boolean)) setStars(list as HockeyPlayer[]); });
    return () => { alive = false; };
  }, []);
  if (stars) {
    // Kucherov in the middle, as the brightest of the three
    const [mcdavid, kucherov, draisaitl] = stars;
    return <span className="hp-feature-art hp-mgr-art hp-cover" aria-hidden="true">
      <CoverCard p={mcdavid} side={-1} /><CoverCard p={draisaitl} side={1} /><CoverCard p={kucherov} side={0} />
    </span>;
  }
  return <DrawnManagerArt />;
}

function DrawnManagerArt() {
  const card = (x: number, y: number, r: number, c: string, n: string) => (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <rect x="-22" y="-32" width="44" height="64" rx="7" fill="#0f1a3a" stroke={c} strokeWidth="2" />
      <rect x="-18" y="-28" width="36" height="34" rx="5" fill={c} opacity=".22" />
      <circle cx="0" cy="-15" r="7" fill={c} opacity=".85" /><path d="M-13 6c2-9 24-9 26 0z" fill={c} opacity=".85" />
      <text x="0" y="22" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff" fontFamily="Oswald, sans-serif">{n}</text>
    </g>
  );
  return (
    <span className="hp-feature-art hp-mgr-art" aria-hidden="true">
      <svg viewBox="0 0 180 170" width="100%" height="100%" preserveAspectRatio="xMidYMax meet">
        <defs><linearGradient id="mgIce" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d7e8ff" /><stop offset="1" stopColor="#7aa6ff" /></linearGradient></defs>
        <path d="M0 70C30 40 150 40 180 70V100H0z" fill="#16224d" />
        {Array.from({ length: 16 }).map((_, i) => <circle key={i} cx={14 + i * 10.5} cy={62 + (i % 3) * 5} r="2.4" fill={i % 4 === 0 ? '#f1c75b' : '#5f86ff'} opacity=".8" />)}
        <ellipse cx="90" cy="120" rx="86" ry="32" fill="url(#mgIce)" opacity=".9" />
        <ellipse cx="90" cy="120" rx="86" ry="32" fill="none" stroke="#fff" strokeWidth="3" opacity=".9" />
        <line x1="90" y1="88" x2="90" y2="152" stroke="#ff5a6e" strokeWidth="2" opacity=".8" /><circle cx="90" cy="120" r="9" fill="none" stroke="#3f6ff0" strokeWidth="2" />
        {card(52, 118, -12, '#7f9cff', '81')}{card(128, 118, 12, '#f1c75b', '19')}{card(90, 108, 0, '#ff5a6e', '97')}
      </svg>
    </span>
  );
}

function Daily(){
 const [book,read]=useState(progress);
 useEffect(()=>{
   const sync=()=>read(progress());
   const timer=setInterval(sync,30000)
   window.addEventListener('storage',sync);document.addEventListener('visibilitychange',sync)
   return ()=>{clearInterval(timer);window.removeEventListener('storage',sync);document.removeEventListener('visibilitychange',sync)}
 },[])
 const done=lineup(book.day).filter(g=>book.done.includes(g)).length
 return <section className="asa-daily" aria-label="Три смены">
 <header><strong>{done===3?'План выполнен':'Три смены на сегодня'}</strong><b>{done} / 3</b></header>
 <div>{lineup(book.day).map((id,i)=>{
 const entry=games.find(g=>g.path.endsWith('/'+id))!
 const ready=book.done.includes(id)
 return <Link key={id} to={entry.path} data-done={ready}><span>{ready?'✓':'0'+(i+1)}</span>{entry.title}</Link>})}</div>
 <small>Заверши по партии в одиночном режиме. {book.streak?'Дней подряд — '+book.streak+'. ':''}Прогресс на устройстве.</small>
 </section>
}
export default function Play() {
  const location = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selected = params.get('tab');
  const tab: Tab = tabs.find(item => item.id === selected)?.id ?? 'games';
  const selectTab = (id: Tab) => {
    const next = new URLSearchParams(params);
    if (id === 'games') next.delete('tab'); else next.set('tab', id);
    setParams(next, { replace: true });
  };
  useEffect(() => {
    const state = location.state as { scrollTo?: string } | null;
    if (state?.scrollTo) navigate(state.scrollTo === 'cases' ? '/cases' : '/play/activities', { replace: true, state });
  }, [location.state, navigate]);
  useEffect(() => {
    if (selected === 'career') navigate('/cardgame?tab=play', { replace: true });
  }, [selected, navigate]);

  return <div className="sport-page play-page asa-hut hut-zone hut-play"><SportHeader />
    <header className="hp-head ah-rise">
      <div><span className="ah-kicker">ASA Game</span><h1 className="ah-title">Играть</h1></div>
    </header>

    <RoyalPassBanner />

    <Link className="hp-cases ah-rise" style={{ '--i': 1 } as CSSProperties} to="/cases?tab=shop" aria-label="Магазин кейсов">
      <span className="hp-cases-copy">
        <span className="hp-cases-kicker"><Sparkles size={13} aria-hidden="true" /> ASA Cases</span>
        <strong>Кейсы</strong>
        <span className="hp-cases-tiers"><i>Ice</i><i>Power</i><i>Legend</i></span>
      </span>
      <span className="hp-cases-trio" aria-hidden="true"><CaseArtwork variant="ice" /><CaseArtwork variant="power" /><CaseArtwork variant="legend" /></span>
      <b className="hp-cases-go"><span>Открыть</span><ArrowRight size={16} aria-hidden="true" /></b>
    </Link>

    <div className="ah-seg hp-tabs ah-rise" style={{ '--i': 2 } as CSSProperties} role="tablist" aria-label="Разделы игры">
      {tabs.map((item, index) => <button key={item.id} id={`zone-tab-${item.id}`} role="tab"
        aria-selected={tab === item.id} aria-controls={`zone-panel-${item.id}`} tabIndex={tab === item.id ? 0 : -1}
        ref={el => { tabRefs.current[index] = el; }} onClick={() => selectTab(item.id)}
        onKeyDown={event => {
          let next = index;
          if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
          else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
          else if (event.key === 'Home') next = 0;
          else if (event.key === 'End') next = tabs.length - 1;
          else return;
          event.preventDefault(); selectTab(tabs[next].id); tabRefs.current[next]?.focus();
        }}><item.icon size={17} aria-hidden="true" /><span>{item.label}</span></button>)}
    </div>

    <section key={tab} id={`zone-panel-${tab}`} className="hp-panel" role="tabpanel" aria-labelledby={`zone-tab-${tab}`} tabIndex={0}>
      {tab === 'games' && <>
        <SectionHead title="Построй свою хоккейную империю" />
        <Link className="hp-feature ah-rise" style={{ '--i': 3 } as CSSProperties} to="/cardgame">
          <span className="hp-feature-badge">Основная игра</span>
          <span className="hp-feature-copy">
            <span className="ah-kicker">Твой клуб</span>
            <strong>Хоккейный<br />менеджер</strong>
            <span className="hp-feature-tags"><i>Состав</i><i>Матчи</i><i>Трансферы</i></span>
            <b className="hp-feature-cta">В клуб <ArrowRight size={16} aria-hidden="true" /></b>
          </span>
          <ManagerArt />
        </Link>
        <Daily />
        <SectionHead title="Быстрый матч" note="Против ИИ и атлетов" />
        <div className="hp-grid">{games.map((entry, index) => <HubTile key={entry.path} entry={entry} index={index + 1} />)}</div>
      </>}

      {tab === 'team' && <>
        <SectionHead title="Вместе сильнее" note="Команда атлетов академии" />
        <div className="hp-grid">{teams.map((entry, index) => <HubTile key={entry.path} entry={entry} index={index} wide={index === 0} number={index + 1} />)}</div>
      </>}

      {tab === 'rewards' && <>
        <SectionHead title="Твои награды" note="Колесо и кейсы" />
        <Rewards />
      </>}
    </section>
  </div>;
}
