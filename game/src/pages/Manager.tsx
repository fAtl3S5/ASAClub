import type { HockeySection, NavigateFn } from '../components/HockeyUi';
import HockeyPlaySection from '../components/HockeyPlaySection';
import HockeySeasonSection from '../components/HockeySeasonSection';
import HockeySquadSection from '../components/HockeySquadSection';
import HockeyCollectionSection from '../components/HockeyCollectionSection';
import HockeyShopSection from '../components/HockeyShopSection';
import HockeyClubSection from '../components/HockeyClubSection';
import HockeyBaseSection from '../components/HockeyBaseSection';
import HockeyAchievementsSection from '../components/HockeyAchievementsSection';
import '../hockey-fonts.css';
import '../hockey.css';

// The club draws the top bar and the modes. This page draws the chosen mode or a page of «Моя команда».
export type ManagerSection = HockeySection;
type ManagerProps = { section: ManagerSection; onChanged?: () => void; onNavigate?: NavigateFn };

// Pages opened from the tiles of «Моя команда»; they lead back to it.
export const TEAM_PAGES: ManagerSection[] = ['squad', 'collection', 'club', 'achievements'];

export default function Manager({ section, onChanged, onNavigate }: ManagerProps) {
  return (
    <section className="hk-club" aria-label="Хоккейный клуб">
      {TEAM_PAGES.includes(section) && (
        <button type="button" className="hut-crumb" onClick={() => onNavigate?.('play')}>‹ Моя команда</button>
      )}
      {section === 'play' && <HockeyPlaySection onChanged={onChanged} onNavigate={onNavigate} />}
      {section === 'base' && <HockeyBaseSection onChanged={onChanged} />}
      {section === 'season' && <HockeySeasonSection onChanged={onChanged} onNavigate={onNavigate} />}
      {section === 'shop' && <HockeyShopSection onChanged={onChanged} view="store" />}
      {section === 'market' && <HockeyShopSection onChanged={onChanged} view="market" />}
      {section === 'squad' && <HockeySquadSection onChanged={onChanged} onNavigate={onNavigate} />}
      {section === 'collection' && <HockeyCollectionSection onChanged={onChanged} onNavigate={onNavigate} />}
      {section === 'club' && <HockeyClubSection onChanged={onChanged} onNavigate={onNavigate} />}
      {section === 'achievements' && <HockeyAchievementsSection onChanged={onChanged} />}
    </section>
  );
}
