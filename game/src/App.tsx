// Every screen's styles load up front, in the order they always had, so the look never depends on which page opened first;
// the screens' code loads when they open.
import './components/brand-loading.css';
import './components/rank-sheet.css';
import './components/shop/Companion3D.css';
import './components/shop/ProfileAppearance.css';
import './components/prize-experience.css';
import './asa-hut-theme.css';
import './hut-rewards.css';
import './components/insignia-feedback.css';
import './player-profile.css';
import './components/wheel-arcade.css';
import './components/case-artwork.css';
import './play.css';
import './play-hub.css';
import './hut-team.css';
import './components/TeamDiplomacy.css';
import './pages/media-store.css';
import './health-workspace.css';
import './pages/body-tools.css';
import './pages/mobility.css';
import './functions-catalog.css';
import './pages/asa-ai.css';
import './sport.css';
import './health.css';
import './app.css';
import './production-visual.css';
import './home.css';
import './insignia.css';
import './insignia-pages.css';
import './functions.css';
import './athlete-state.css';
import './player-collection.css';
import './routine-workspace.css';
import './athlete-journey.css';
import './asa-classic.css';
import './asa-classic-sections.css';
import './asa-games.css';
import './components/ice-backdrop.css';
import './text-fixes.css';
import './brand.css';
import './home-polish.css';
import './ui-polish.css';
import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navigation from './components/Navigation';
import SoonPage from './pages/SoonPage';
import Home from './pages/Home';
import HealthGate from './components/HealthGate';
import BrandLoading from './components/BrandLoading';
import { ShellPlayerProvider } from './components/ShellPlayer';
import InsigniaFeedback from './components/InsigniaFeedback';
import IceBackdrop from './components/IceBackdrop';
import HomeAmbient from './components/HomeAmbient';

const Profile = lazy(() => import('./pages/Profile'));
const Legends = lazy(() => import('./pages/Legends'));
const Cases = lazy(() => import('./pages/Cases'));
const Battles = lazy(() => import('./pages/Battles'));
const Team = lazy(() => import('./pages/Team'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const Books = lazy(() => import('./pages/Books'));
const Films = lazy(() => import('./pages/Films'));
const Materials = lazy(() => import('./pages/Materials'));
const FoodDiary = lazy(() => import('./pages/FoodDiary'));
const Crystals = lazy(() => import('./pages/Crystals'));
const Companion = lazy(() => import('./pages/Companion'));
const Reviews = lazy(() => import('./pages/Reviews'));
const Recovery = lazy(() => import('./pages/Recovery'));
const Strength = lazy(() => import('./pages/Strength'));
const Mobility = lazy(() => import('./pages/Mobility'));
const JumpTest = lazy(() => import('./pages/JumpTest'));
const VideoDiary = lazy(() => import('./pages/VideoDiary'));
const BodyFat = lazy(() => import('./pages/BodyFat'));
const Habits = lazy(() => import('./pages/Habits'));
const Nutrition = lazy(() => import('./pages/Nutrition'));
const Routine = lazy(() => import('./pages/Routine'));
const Constructor = lazy(() => import('./pages/Constructor'));
const Coach = lazy(() => import('./pages/Coach'));
const CoachAdmin = lazy(() => import('./pages/CoachAdmin'));
const CoachProgram = lazy(() => import('./pages/CoachProgram'));
const CoachDay = lazy(() => import('./pages/CoachDay'));
const BattlePass = lazy(() => import('./pages/BattlePass'));
const Friends = lazy(() => import('./pages/Friends'));
const Cosmetics = lazy(() => import('./pages/Cosmetics'));
const Career = lazy(() => import('./pages/Career'));
const ClubBase = lazy(() => import('./pages/ClubBase'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));
const FormStats = lazy(() => import('./pages/FormStats'));
const Functions = lazy(() => import('./pages/Functions'));
const AsaAI = lazy(() => import('./pages/AsaAI'));
const Health = lazy(() => import('./pages/Health'));
const Cognitive = lazy(() => import('./pages/Cognitive'));
const Play = lazy(() => import('./pages/Play'));
const WheelPage = lazy(() => import('./pages/Play').then(m => ({ default: m.WheelPage })));
const Activities = lazy(() => import('./pages/Activities'));
const PlayerStats = lazy(() => import('./pages/PlayerStats'));
const Shop = lazy(() => import('./pages/Shop'));
const Checkers = lazy(() => import('./pages/Checkers'));
const AirHockey = lazy(() => import('./pages/AirHockey'));
const Durak = lazy(() => import('./pages/Durak'));
const SeaBattle = lazy(() => import('./pages/SeaBattle'));
const Penalty = lazy(() => import('./pages/Penalty'));
const Reaction = lazy(() => import('./pages/Reaction'));
const Goalie = lazy(() => import('./pages/Goalie'));
const Memory = lazy(() => import('./pages/Memory'));
const TicTacToe = lazy(() => import('./pages/TicTacToe'));
const Puck2048 = lazy(() => import('./pages/Puck2048'));
const Sudoku = lazy(() => import('./pages/Sudoku'));
const Snake = lazy(() => import('./pages/Snake'));
const Pong = lazy(() => import('./pages/Pong'));
const Hangman = lazy(() => import('./pages/Hangman'));
const CardGame = lazy(() => import('./pages/CardGame'));
const HockeyClubGate = lazy(() => import('./components/HockeyClubGate'));
const ChessLobby = lazy(() => import('./pages/ChessLobby'));
const ChessBot = lazy(() => import('./pages/ChessBot'));
const ChessGame = lazy(() => import('./pages/ChessGame'));
const LockerRoom = lazy(() => import('./pages/LockerRoom'));
const HouseRoom = lazy(() => import('./pages/HouseRoom'));

function ManagerRedirect() {
  const { search, hash } = useLocation();
  const params = new URLSearchParams(search);
  const category = params.get('tab');
  if (category && ['mine', 'arena', 'home', 'car', 'clubs'].includes(category)) params.set('estate', category);
  params.set('tab', 'empire');
  return <Navigate to={{ pathname: '/cardgame', search: `?${params}`, hash }} replace />;
}

import MemberGate from './components/membership/MemberGate';
import CoinFlight from './components/CoinFlight';

const Friendly = lazy(() => import('./season/Friendly'));

// Let the Club host use its own navigation bar. Never cover an active match with launch buttons.
function useClubRoute() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    if (window === window.parent) return;
    let last = '';
    const tab = new URLSearchParams(search).get('tab');
    const notify = () => {
      const season = !!document.querySelector('.zb');
      const home = (pathname === '/play' || pathname === '/cardgame') &&
        !document.querySelector('.zb-live,.zb-overlay,.zb-review,.hm6m-stage,.hut-campus-canvas') &&
        (!tab || tab === 'play');
      const key = [home, season].join('.');
      if (key === last) return;
      last = key;
      window.parent.postMessage({type:'asa-game-route', home, season},location.origin);
    };
    notify();
    if (pathname !== '/play' && pathname !== '/cardgame') return;
    let pending = 0;
    const observer = new MutationObserver(() => {
      if (!pending) pending = requestAnimationFrame(() => { pending = 0; notify(); });
    });
    observer.observe(document.body, {childList:true,subtree:true});
    return () => { observer.disconnect(); cancelAnimationFrame(pending); };
  }, [pathname, search]);
}
export default function App() {
  const { pathname } = useLocation();
  useClubRoute();
  if (pathname === '/play/ice') return <Suspense fallback={<BrandLoading label="Готовим лёд" />}><Friendly /></Suspense>;
  const iceBackdrop = ['/', '/home', '/form', '/routine', '/functions', '/recovery', '/health/daily', '/health/cardio', '/health/pain'].includes(pathname) || pathname.startsWith('/functions/');
  const ambient = ['/', '/home', '/functions', '/shop', '/asa-ai'].includes(pathname) || pathname.startsWith('/functions/');
  const sportPage = ['/', '/home', '/form', '/functions', '/asa-ai', '/recovery', '/mobility', '/habits', '/nutrition', '/food', '/strength', '/bodyfat', '/manager', '/team', '/cardgame', '/cases', '/battles', '/club-base', '/locker', '/house', '/shop', '/books', '/films', '/materials', '/crystals'].includes(pathname) || ['/functions/', '/health/', '/play', '/chess', '/stats'].some(prefix => pathname.startsWith(prefix));
  return (
    <ShellPlayerProvider><div className={'app insignia asa-classic' + (sportPage ? ' app-sport' : '') + (iceBackdrop ? ' has-ice-backdrop' : '') + (ambient ? ' has-ambient' : '')}>
      {iceBackdrop && <IceBackdrop />}
      {ambient && <HomeAmbient />}
      <MemberGate />
      <CoinFlight />
      <main className="main-content">
        <Suspense fallback={<BrandLoading label="Открываем раздел" />}>
        <Routes>
          <Route path="/" element={<Navigate to="/play" replace />} />
          <Route path="/home" element={<Home />} />
          <Route path="/form" element={<FormStats />} />
          <Route path="/stats" element={<Navigate to="/stats/xp" replace />} />
          <Route path="/stats/:metric" element={<PlayerStats />} />
          <Route path="/functions" element={<Functions />} />
          <Route path="/functions/jump" element={<JumpTest />} />
          <Route path="/functions/video-diary" element={<VideoDiary />} />
          <Route path="/functions/:group" element={<Functions />} />
          <Route path="/health/cognitive" element={<HealthGate><Cognitive /></HealthGate>} />
          <Route path="/health/:kind" element={<Health />} />
          <Route path="/asa-ai" element={<AsaAI />} />
          <Route path="/coach/:sessionId" element={<Coach />} />
          <Route path="/coach-admin" element={<CoachAdmin />} />
          <Route path="/program" element={<CoachProgram />} />
          <Route path="/program/day/:dayId" element={<CoachDay />} />
          <Route path="/chess" element={<ChessLobby />} />
          <Route path="/chess/bot/:level" element={<ChessBot />} />
          <Route path="/chess/:id" element={<ChessGame />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/daily-question" element={<Navigate to="/play?tab=rewards" replace />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/legends" element={<Legends />} />
          <Route path="/books" element={<Books />} />
          <Route path="/films" element={<Films />} />
          <Route path="/materials" element={<Materials />} />
          <Route path="/crystals" element={<Crystals />} />
          <Route path="/companion" element={<Companion />} />
          <Route path="/reviews" element={<Reviews />} />
          <Route path="/recovery" element={<Recovery />} />
          <Route path="/strength" element={<Health fixedKind="strength" />} />
          <Route path="/mobility" element={<Mobility />} />
          <Route path="/bodyfat" element={<Health fixedKind="bodyfat" />} />
          <Route path="/habits" element={<Habits />} />
          <Route path="/nutrition" element={<HealthGate><Nutrition /></HealthGate>} />
          <Route path="/food" element={<HealthGate><FoodDiary /></HealthGate>} />
          <Route path="/routine" element={<Routine />} />
          <Route path="/constructor" element={<Constructor />} />
          <Route element={<HockeyClubGate />}>
            <Route path="/cardgame" element={<CardGame />} />
            <Route path="/locker" element={<LockerRoom />} />
            <Route path="/house" element={<HouseRoom />} />
          </Route>
          <Route path="/live-measure" element={
            <SoonPage
              title="Лайв-замеры"
              subtitle="Улучшаем анализ техники. Раздел временно недоступен — скоро вернётся."
              backTo="/shop"
            />
          } />
          <Route path="/trainer-measures" element={
            <SoonPage
              title="Замеры атлетов"
              subtitle="Тренерский разбор лайв-замеров появится вместе с обновлением раздела."
              backTo="/home"
            />
          } />
          <Route path="/battlepass" element={<BattlePass />} />
          <Route path="/friends" element={<Friends />} />
          <Route path="/cosmetics" element={<Cosmetics />} />
          <Route path="/career" element={<Career />} />
          <Route path="/club-base" element={<ClubBase />} />
          <Route path="/play" element={<Play />} />
          <Route path="/manager" element={<ManagerRedirect />} />
          <Route path="/play/activities" element={<Activities />} />
          <Route path="/play/checkers" element={<Checkers />} />
          <Route path="/play/durak" element={<Durak />} />
          <Route path="/play/airhockey" element={<AirHockey />} />
          <Route path="/play/seabattle" element={<SeaBattle />} />
          <Route path="/play/penalty" element={<Penalty />} />
          <Route path="/play/reaction" element={<Reaction />} />
          <Route path="/play/goalie" element={<Goalie />} />
          <Route path="/play/memory" element={<Memory />} />
          <Route path="/play/tictactoe" element={<TicTacToe />} />
          <Route path="/play/2048" element={<Puck2048 />} />
          <Route path="/play/sudoku" element={<Sudoku />} />
          <Route path="/play/snake" element={<Snake />} />
          <Route path="/play/pong" element={<Pong />} />
          <Route path="/play/hangman" element={<Hangman />} />
          <Route path="/play/wheel" element={<WheelPage />} />
          <Route path="/cases" element={<Cases />} />
          <Route path="/battles" element={<Battles />} />
          <Route path="/team" element={<Team />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/admin" element={<AdminPanel />} />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
        </Suspense>
      </main>
      <Navigation />
      <InsigniaFeedback />
    </div></ShellPlayerProvider>
  );
}
