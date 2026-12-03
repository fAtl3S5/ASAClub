import { Link, useLocation } from 'react-router-dom';
import Icon, { type IconName } from './Icon';
import type { IconTone } from './Icon3D';
import type { CSSProperties } from 'react';
import '../hut-home.css';

// Every tab keeps its own colour: dimmed while idle, full when active (the marker takes it too).
const tabs: { path: string; label: string; icon: IconName; tone?: IconTone; color: string; children: string[] }[] = [
  { path: '/home', label: 'Главная', icon: 'home', tone: 'ice', color: '#82a4ef', children: ['/profile', '/leaderboard', '/routine', '/career', '/stats', '/form'] },
  { path: '/functions', label: 'Функции', icon: 'functions', tone: 'mint', color: '#72f2b8', children: ['/health', '/recovery', '/strength', '/mobility', '/nutrition', '/habits', '/bodyfat'] },
  { path: '/play', label: 'Играть', icon: 'gamepad', color: '#5a88eb', children: ['/cardgame', '/chess', '/cases', '/battles', '/battlepass', '/manager', '/team', '/club-base'] },
  { path: '/shop', label: 'Магазин', icon: 'shop', tone: 'gold', color: '#ffd84a', children: ['/books', '/films', '/legends'] },
  { path: '/asa-ai', label: 'ASA AI', icon: 'brain', tone: 'violet', color: '#bfa6ff', children: ['/constructor', '/program', '/coach'] },
];

export default function Navigation() {
  const { pathname } = useLocation();
  // The hockey manager is a full-screen game with its own five-section bar. The header's back button leaves it.
  if (pathname === '/cardgame' || pathname.startsWith('/cardgame/') || pathname === '/locker') return null;
  const isActive = (tab: typeof tabs[number]) => pathname === tab.path || pathname.startsWith(tab.path + '/') || tab.children.some(path => pathname === path || pathname.startsWith(path + '/'));
  const activeIndex = tabs.findIndex(isActive);
  return <nav className="bottom-nav" aria-label="Основная навигация" style={{ '--active-tab': Math.max(0, activeIndex), '--nav-acc': tabs[Math.max(0, activeIndex)].color } as CSSProperties}>
    {activeIndex >= 0 && <span className="ins-nav-indicator" aria-hidden="true" />}
    {tabs.map(tab => {
      const active = isActive(tab);
      return <Link key={tab.path} to={tab.path} aria-current={active ? 'page' : undefined} style={{ '--tab-acc': tab.color } as CSSProperties}
        className={'nav-tab' + (tab.path === '/play' ? ' nav-tab-play' : '') + (active ? ' active' : '')}>
        <span className={tab.path === '/play' ? 'play-btn-circle' : 'nav-icon'}><Icon name={tab.path === '/play' ? 'play' : tab.icon} size={tab.path === '/play' ? 30 : 27} tone={tab.tone} /></span><span>{tab.label}</span>
      </Link>;
    })}
  </nav>;
}
