import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { StageFx, useCountUp } from '../components/HockeyMotion';
import { Link, useSearchParams } from 'react-router-dom';
import { matchApi } from '../api/hockey';
import { useHockeyClub } from '../components/hockeyClubContext';
import { Crest } from '../components/HockeyCrest';
import { HockeyStoryAdminReset } from '../components/HockeyStoryAdminReset';
import { StoryMissionBar } from '../components/StoryMissionBar';
import { preloadCampusSceneWhenIdle } from '../components/ClubCampus';
import { isLowEndDevice, isLowPower } from '../lib/devicePerf';
import type { NavigateFn } from '../components/HockeyUi';
import Manager, { type ManagerSection } from './Manager';
import HockeyOnboard from '../components/HockeyOnboard';
import '../cardgame.css';
import '../club-workspace.css';
import '../hockey-fonts.css';
import '../hockey.css';
import '../hockey-hut.css';
import '../hm7-shell.css';
import '../hm-story.css';

// The base, squad and club settings open from «Моя команда». Keep legacy base URLs working without a duplicate tab.
const MODES: [ManagerSection, string][] = [
  ['play', 'Моя команда'], ['collection', 'Коллекция'], ['market', 'Рынок'], ['shop', 'Магазин'],
];
type Tab = ManagerSection;

const BackArrow = () => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4 6 10l6 6" /></svg>
);

// Old links (?tab=transfers, battle, league, history…) land on the closest page.
const LEGACY_TABS: Record<string, Tab> = {
  play: 'play', battle: 'play', history: 'play', career: 'play', base: 'base', arena: 'base',
  season: 'season', league: 'season',
  shop: 'shop', catalog: 'shop', perks: 'shop', market: 'market', transfers: 'market', auction: 'market',
  squad: 'squad', collection: 'collection', empire: 'collection', club: 'club', achievements: 'achievements',
};
const tabFrom = (raw: string | null): Tab => (raw && LEGACY_TABS[raw]) || 'play';

export default function CardGame() {
  const [search, setSearch] = useSearchParams();
  const tab = tabFrom(search.get('tab'));
  const [coins, setCoins] = useState<number | null>(null);
  const [version, setVersion] = useState(0);
  const { club, refreshClub } = useHockeyClub();
  useEffect(() => { if (version > 0) void refreshClub().catch(() => undefined); }, [version, refreshClub]);
  const panel = useRef<HTMLDivElement>(null);
  // Keep the club home light on slower phones and metered connections; the base loads its own scene on demand.
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (isLowEndDevice() || isLowPower() || connection?.saveData) return;
    return preloadCampusSceneWhenIdle();
  }, []);

  // The team pill reads the same hockey API as the pages. It refreshes after every change.
  useEffect(() => {
    let active = true;
    matchApi.state().then(st => {
      if (active) setCoins(st.coins);
    }).catch(() => { if (active) setCoins(null); });
    return () => { active = false; };
  }, [version, tab]);

  // place: the lineup asks the collection for one place (F5, D2, G1, RES). Other pages drop it.
  const goTo: NavigateFn = (next, place, options) => {
    setSearch(previous => {
      const params = new URLSearchParams(previous);
      params.set('tab', next);
      params.delete('clubSection');
      if (next === 'shop' && options?.store) params.set('store', options.store);
      if (place) params.set('place', place); else params.delete('place');
      return params;
    });
    requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: 'auto', block: 'start' }));
  };

  // squad, club, achievements and the league (opened by «Играть») belong to «Моя команда»
  const activeMode = MODES.some(([key]) => key === tab) ? tab : 'play';
  const wallet = useCountUp(coins);
  // the bar under the mode tabs slides to the active one; the view comes in from the side it was picked on
  const modesRef = useRef<HTMLElement>(null);
  const [ink, setInk] = useState<{ x: number; w: number } | null>(null);
  const modeIndex = MODES.findIndex(([key]) => key === activeMode);
  const lastIndex = useRef(modeIndex);
  const from = modeIndex >= lastIndex.current ? 'right' : 'left';
  useEffect(() => { lastIndex.current = modeIndex; }, [modeIndex]);
  useLayoutEffect(() => {
    const nav = modesRef.current;
    const el = nav?.querySelector<HTMLElement>('a[aria-current]');
    if (!nav || !el) { setInk(null); return; }
    const measure = () => setInk({ x: el.offsetLeft + 10, w: el.offsetWidth - 20 });
    measure();
    el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(nav);
    observer?.observe(el);
    return () => observer?.disconnect();
  }, [activeMode]);
  // The club colours paint the team tiles; teal until the club is created.
  const colours = { '--c1': club?.created ? club.color1_hex : '#1f7a85', '--c2': club?.created ? club.color2_hex : '#0d3b42' } as CSSProperties;

  return (
    <div className="fade-in cg-page hut-page">
      <StageFx />
      <div className="hk-root hut hm7" style={colours}>
        {/* One bar on every screen of the manager: «Назад» top-left (44 px), the club's name (a tap edits the club),
            help and sound, the balance. On the home screen «Назад» leaves the manager; on any other it returns home. */}
        <header className="hut-top hm7-top">
          {tab === 'play'
            ? <Link className="hm7-back" to="/play" aria-label="Назад к играм" title="Назад к играм"><BackArrow /></Link>
            : <button type="button" className="hm7-back" aria-label="Назад: моя команда" title="Назад" onClick={() => goTo('play')}><BackArrow /></button>}
          <button type="button" className="hm7-club" onClick={() => goTo('club')} title={club?.created ? club.name : undefined}
            aria-label={club?.created ? `Клуб ${club.name}. Изменить название, герб и цвета` : 'Создать клуб'}>
            {club?.created && <Crest emblem={club.emblem} crest={club.crest} color1={club.color1_hex} color2={club.color2_hex} size={24} />}
            <b>{club?.created ? club.name : club ? 'Создать клуб' : 'Хоккейный клуб'}</b>
          </button>
          <HockeyOnboard tab={tab} version={version} onNavigate={goTo} onChanged={() => setVersion(v => v + 1)} />
          <span className={`hm7-wallet hk-num hut-coins${wallet.dir ? ` ${wallet.dir}` : ''}`} aria-live="polite" aria-label="Монеты">
            {wallet.shown === null ? '…' : Math.round(wallet.shown).toLocaleString('ru-RU')} ₳
          </span>
        </header>

        <nav className={`hut-modes${ink ? ' inked' : ''}`} aria-label="Режимы" ref={modesRef}>
          {ink && <span className="hut-modes-ink" aria-hidden="true" style={{ transform: `translateX(${ink.x}px)`, width: ink.w }} />}
          {MODES.map(([key, label]) => {
            const params = new URLSearchParams(search); params.set('tab', key); params.delete('place'); params.delete('clubSection');
            return (
              <Link key={key} to={{ pathname: '/cardgame', search: `?${params}` }} aria-current={activeMode === key ? 'page' : undefined}>
                {label}
              </Link>
            );
          })}
        </nav>

        {tab === 'play' ? <HockeyStoryAdminReset /> : null}
        <StoryMissionBar />

        <div ref={panel}>
          <div key={tab} className={`hut-view from-${from}`}>
            <Manager section={tab} onChanged={() => setVersion(v => v + 1)} onNavigate={goTo} />
          </div>
        </div>
      </div>
    </div>
  );
}
