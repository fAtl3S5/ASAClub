import { Link, useLocation } from 'react-router-dom';
import Icon from './Icon';
import { CoinA, XpGem } from './home/StatIcons';
import PlayerAmount from './PlayerAmount';
import { useShellPlayer } from './ShellPlayer';
import { useState, type ReactNode } from 'react';
import { useBack } from '../lib/back';

// The avatar shortcut to the profile lives only on the five screens of the bottom bar. On every inner screen the right
// corner is where a player expects «закрыть», and a tap there used to throw him to the profile.
const ROOTS = ['/home', '/functions', '/play', '/shop', '/asa-ai'];

export default function SportHeader({ title, backTo = '/home', action }: { title?: string; backTo?: string; action?: ReactNode } = {}) {
  const player = useShellPlayer();
  const user = player?.user;
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const { pathname } = useLocation();
  const goBack = useBack(backTo);
  const avatar = !title && ROOTS.includes(pathname);
  return <header className="sport-header">
    {title ? <Link to={backTo} className="ins-subpage-title" aria-label={'Назад: ' + title} onClick={event => { event.preventDefault(); goBack(); }}><Icon name="arrow" size={20} /><h1>{title}</h1></Link> : <Link to="/home" className="sport-brand" aria-label="ASA GAME, главная">
      <img src="/brand/asa-atlant.jpg" alt="" width={38} height={38} className="sport-brand-mark" />
      <span className="sport-brand-word">ASA<span className="sport-brand-game">GAME</span></span>
    </Link>}
    <div className="ins-header-actions">
      <Link to="/stats/coins" className="ins-header-balance" aria-label={user ? `Монеты: ${user.coins}` : 'Монеты, загрузка'} title="Монеты">
        <CoinA size={30} className="ht-mini" />{user ? <PlayerAmount value={user.coins} /> : <span aria-hidden="true">...</span>}
      </Link>
      <Link to="/crystals" className={'ins-header-balance ins-gems' + (player?.crystals == null ? ' is-idle' : '')} aria-label={player?.crystals == null ? 'Кристаллы' : `Кристаллы: ${player.crystals}`} title="Кристаллы: редкая валюта за итоги сезона">
        <XpGem size={30} className="ht-mini" />{player?.crystals != null && <PlayerAmount value={player.crystals} />}
      </Link>
      {action ?? (avatar && <Link className="sport-icon-button ins-avatar-button" to="/profile" aria-label="Моя карточка игрока" title="Моя карточка игрока">
        <span className="ins-avatar">{user?.photo_id && failedPhoto !== user.photo_id ? <img src={user.photo_id} alt="" onError={() => setFailedPhoto(user.photo_id)} /> : <Icon name="user" size={24} />}</span>
      </Link>)}
    </div>
  </header>;
}
