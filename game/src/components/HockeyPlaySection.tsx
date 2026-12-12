import { useEffect, useRef, useState, type MouseEvent, type TouchEvent } from 'react';
import { BookOpen, ChevronRight, Plus, SlidersHorizontal, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LEAGUE_MODE } from './HockeySeasonSection';
import '../hm5-hub.css';
import '../hm7-shell.css';
import '../hm8-home.css';
import { achievementApi, arenaApi, hockeyApi, matchApi, type HockeyPlayer, type HockeySquad, type Prestige } from '../api/hockey';
import HockeyTeamNav from './HockeyTeamNav';
import { Crest } from './HockeyCrest';
import { useHockeyClub } from './hockeyClubContext';
import '../hockey-club-editor.css';
import { SQUAD_LINE } from './HockeyLineup';
import { isLowEndDevice, isLowPower } from '../lib/devicePerf';
import { read as readSeason } from '../season/office';
import { loadStory, storyUidFromTelegram } from '../story/storage';
import { KHL_CODE, buildLineup, clubAbbr, clubLogo, monogramOf, placeTitle, shortName, usePhoto, type NavigateFn } from './HockeyUi';

// «Моя команда», round 8: the lineup on the ice at the top (the owner's «фишка»: the real current lineup, paged left and
// right line by line, a tap opens the squad on that line), the big «Играть» under it, then club navigation.

// The lineup tile as it first was (the owner asked for exactly this back): one big tile paged through three times,
// the attack (the first line), the defence (the first pair), the goalies; a huge title, the players' cut-out photos with
// the badge of their real club, the surname, position and rating under each; side arrows, a swipe, three dots.
const PAGES: { title: string; places: string[] }[] = [
  { title: 'Нападение', places: ['F1', 'F2', 'F3'] },
  { title: 'Защита', places: ['D1', 'D2'] },
  { title: 'Вратари', places: ['G1', 'G2'] },
];

// A player's cut-out photo with the badge of his real club, as on the lineup tile of a console game.
function Face({ p }: { p: HockeyPlayer }) {
  const photo = usePhoto(p.photo_path);
  const [logoFailed, setLogoFailed] = useState(false);
  const abbr = clubAbbr(p.club_id);
  return (
    <span className="hut-face">
      {photo.src
        ? <img className="hut-face-photo" src={photo.src} alt="" decoding="async" onError={photo.onError} />
        : <span className="hut-face-mono hk-num">{monogramOf(p)}</span>}
      {clubLogo(p.club_id, p.league) && !logoFailed
        ? <span className="hut-face-club"><img src={clubLogo(p.club_id, p.league)!} alt="" onError={() => setLogoFailed(true)} /></span>
        : <span className="hut-face-club code">{KHL_CODE[abbr] ?? abbr}</span>}
    </span>
  );
}


// The puck on the «Играть» button: it slides a little, as if waiting for the face-off.
function Puck() {
  return (
    <svg className="hm8-play-puck" width="28" height="28" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
      <ellipse cx="13" cy="10" rx="9" ry="4" /><path d="M4 10v6c0 2.200 4 4 9 4s9-1.800 9-4v-6" />
    </svg>
  );
}

export default function HockeyPlaySection({ onNavigate }: { onChanged?: () => void; onNavigate?: NavigateFn }) {
  const { club } = useHockeyClub();
  const [energy, setEnergy] = useState<{ now: number; max: number } | null>(null);
  const [ach, setAch] = useState<{ unlocked: number; total: number; to_claim: number } | null>(null);
  const [base, setBase] = useState<{ level: number; prestige?: Prestige } | null>(null);
  const [squad, setSquad] = useState<HockeySquad | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [page, setPage] = useState(0);
  const [enter, setEnter] = useState<'next' | 'prev' | null>(null);
  const [drag, setDrag] = useState(0);
  // the finger's start; «horizontal» is decided on the first few pixels, so a vertical scroll stays a scroll
  const touch = useRef<{ x: number; y: number; horizontal: boolean | null } | null>(null);
  const swiped = useRef(false);

  useEffect(() => {
    let alive = true;
    Promise.all([
      matchApi.state().catch(() => null),
      hockeyApi.squad().catch(() => null),
      achievementApi.list().catch(() => null),
    ]).then(([st, sq, ac]) => {
      if (!alive) return;
      arenaApi.get().then(a => { if (alive) setBase({ level: a.level, prestige: a.prestige }); }).catch(() => undefined);
      if (ac) setAch({ unlocked: ac.unlocked, total: ac.total, to_claim: ac.to_claim });
      if (st) setEnergy({ now: st.energy, max: st.energy_max });
      setSquad(sq ?? { slots: [], valid: false, errors: [] });
      setLoaded(true);
    });
    return () => { alive = false; };
  }, []);

  // Warm only the seven players shown in this carousel, and leave slow phones to load the visible page.
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (isLowEndDevice() || isLowPower() || connection?.saveData) return;
    const visiblePlaces = new Set(PAGES.flatMap(p => p.places));
    for (const sl of squad?.slots ?? []) {
      if (!visiblePlaces.has(sl.slot)) continue;
      const path = sl.player?.photo_path;
      if (path && path.startsWith('/hockey/players/')) { const im = new Image(); im.decoding = 'async'; im.src = path; }
    }
  }, [squad]);

  if (!loaded) return <p className="hut-loading">Загружаем команду…</p>;

  const lineup = buildLineup(squad?.slots ?? []);
  const go: NavigateFn = (next, place, options) => onNavigate?.(next, place, options);
  const current = PAGES[page];

  const showPage = (next: number, dir: 'next' | 'prev') => { setEnter(dir); setPage(next); };
  const turn = (step: number) => showPage((page + step + PAGES.length) % PAGES.length, step > 0 ? 'next' : 'prev');
  const onTouchStart = (e: TouchEvent) => {
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, horizontal: null };
    swiped.current = false;
  };
  const onTouchMove = (e: TouchEvent) => {
    const t = touch.current;
    if (!t) return;
    const dx = e.touches[0].clientX - t.x, dy = e.touches[0].clientY - t.y;
    if (t.horizontal === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) t.horizontal = Math.abs(dx) > Math.abs(dy);
    if (t.horizontal) setDrag(dx);
  };
  const onTouchEnd = (e: TouchEvent) => {
    const t = touch.current;
    touch.current = null;
    setDrag(0);
    if (!t?.horizontal) return;
    const dx = e.changedTouches[0].clientX - t.x;
    // a swipe is not a tap: the click the same gesture may still fire is swallowed, then taps work again
    if (Math.abs(dx) > 50) { swiped.current = true; window.setTimeout(() => { swiped.current = false; }, 400); turn(dx < 0 ? 1 : -1); }
  };
  // a tap on the tile opens the squad; a swipe is not a tap
  const openLineup = () => {
    if (swiped.current) { swiped.current = false; return; }
    try { sessionStorage.setItem(SQUAD_LINE, '0'); } catch { /* the squad opens on the first line */ }
    go('squad');
  };
  const play = () => { try { sessionStorage.setItem(LEAGUE_MODE, 'pve'); } catch { /* ok */ } go('season'); };

  return (
    <div className="hut-home hm7-home hm8-home">
      <section className="hm8l" aria-label="Состав на льду">
        <div className="hut-lineup hm9-lineup" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}
          onTouchCancel={() => { touch.current = null; setDrag(0); }}>
          <button type="button" className="hut-lineup-main" onClick={openLineup} aria-label={`Редактировать состав: ${current.title.toLowerCase()}`}>
            <span className="hut-lineup-head">
              <span key={current.title} className={`hut-slide${enter ? ` enter-${enter}` : ''}${drag ? ' dragging' : ''}`}
                style={drag ? { transform: `translateX(${drag * 0.7}px)`, opacity: 1 - Math.min(Math.abs(drag) / 420, 0.45) } : undefined}>
                <span className="hut-kicker">Редактировать состав</span>
                <span className="hut-lineup-title">{current.title}</span>
                <span className="hut-faces" style={{ gridTemplateColumns: `repeat(${current.places.length}, minmax(0, 1fr))` }}>
                  {current.places.map(pl => {
                    const p = lineup.byPlace[pl];
                    return p
                      ? <Face key={pl} p={p} />
                      : <span key={pl} className="hut-face empty" aria-hidden="true"><Plus size={30} /></span>;
                  })}
                </span>
              </span>
            </span>
            <span key={`stats-${current.title}`} className="hut-lineup-stats" style={{ gridTemplateColumns: `repeat(${current.places.length}, minmax(0, 1fr))` }}>
              {current.places.map(pl => {
                const p = lineup.byPlace[pl];
                return (
                  <span key={pl} className="hut-stat">
                    <span className="hut-stat-name">{p ? shortName(p) : 'Свободно'}</span>
                    <span className="hut-stat-pos">{p ? p.position : placeTitle(pl)}</span>
                    <b className="hk-num hut-stat-ovr">{p?.ovr ?? '—'}</b>
                    <span className="hut-stat-label">ОБЩ</span>
                  </span>
                );
              })}
            </span>
          </button>
          <button type="button" className="hut-arrow prev" aria-label="Предыдущая линия" onClick={() => turn(-1)}>‹</button>
          <button type="button" className="hut-arrow next" aria-label="Следующая линия" onClick={() => turn(1)}>›</button>
          <div className="hut-dots" role="group" aria-label="Линии">
            {PAGES.map((pg, i) => (
              <button key={pg.title} type="button" className="hut-dot" aria-label={pg.title} aria-pressed={i === page}
                onClick={() => showPage(i, i > page ? 'next' : 'prev')} />
            ))}
          </div>
        </div>

        {/* The way to a match, one tap: the big club-blue button; what to play is asked on the next screen. */}
        <button type="button" className="hm8-play" onClick={play}>
          <Puck />
          <strong>Играть</strong>
          {energy && (
            <span className="hm8-play-energy" aria-label={`Энергия ${energy.now} из ${energy.max}`}>
              <Zap size={13} aria-hidden="true" /><b className="hk-num">{energy.now}</b>
            </span>
          )}
        </button>
      </section>

      {loadStory(storyUidFromTelegram()).status !== 'mission' && (
        <Link className="hm-club-settings-entry" to="/cardgame?career=1">
          <span className="hm-club-settings-entry-art"><BookOpen size={24} aria-hidden="true" /></span>
          <span><b>За бортом</b><small>{readSeason(storyUidFromTelegram()) ? 'Открыть мой сезон' : 'Новый сюжет · 16 матчей · бесплатно'}</small></span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      )}
      <HockeyTeamNav onNavigate={go} prestige={base?.prestige} achievements={ach} />
      <button type="button" className="hm-club-settings-entry" onClick={() => go('club')}>
        <span className="hm-club-settings-entry-art"><Crest emblem={club.emblem} crest={club.crest} color1={club.color1_hex} color2={club.color2_hex} size={40} /><SlidersHorizontal size={15} aria-hidden="true" /></span>
        <span><b>Настройки команды</b><small>Название, эмблема и цвета</small></span>
        <ChevronRight size={18} aria-hidden="true" />
      </button>
      {loadStory(storyUidFromTelegram()).status !== 'mission' && (
        <Link className="hm-club-settings-entry" to="/cardgame?story=1">
          <span className="hm-club-settings-entry-art"><BookOpen size={24} aria-hidden="true" /></span>
          <span><b>Основание клуба</b><small>Игровой комикс · состав и клуб сохранятся</small></span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
