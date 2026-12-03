import { useState } from 'react';
import { Check, Gem, Sparkles, Zap } from 'lucide-react';
import type { GroundsBonus, GroundsPerk, Prestige, Rarity, SeasonNow } from '../api/hockey';
import { Dumbbell, Home, Car, Flame, Target, RadioTower, Ticket, Users, GraduationCap } from 'lucide-react';
import { money } from './HockeyUi';
import HutSheet from './HutSheet';

export const RARITY_TITLE: Record<Rarity, string> = {
  common: 'Обычный', rare: 'Редкий', epic: 'Эпический', legendary: 'Легендарный', limited: 'Лимитированный',
};
// the metal of a prestige rank, the same metals as the cards: bronze, silver, gold, elite
export const prestigeMetal = (tier: number) => (tier >= 7 ? 'elite' : tier >= 5 ? 'gold' : tier >= 3 ? 'silver' : 'bronze');

const days = (n: number) => {
  const k = n % 100 > 10 && n % 100 < 20 ? 2 : n % 10 === 1 ? 0 : n % 10 >= 2 && n % 10 <= 4 ? 1 : 2;
  return `${n} ${['день', 'дня', 'дней'][k]}`;
};

// Club prestige: the rank, the ladder of ranks and the way to the next one.
export function PrestigeStrip({ p }: { p: Prestige }) {
  const span = p.next_at === null ? 1 : p.next_at - p.from;
  const done = p.next_at === null ? 1 : (p.points - p.from) / span;
  return (
    <div className={`hut-prestige metal-${prestigeMetal(p.tier)}`}>
      <div className="hut-prestige-head">
        <span className="hut-prestige-mark" aria-hidden="true"><Gem size={18} /></span>
        <div className="hut-prestige-name">
          <span>Престиж клуба</span>
          <strong>{p.title}</strong>
        </div>
        <b className="hk-num">{money(p.points)}</b>
      </div>
      <ol className="hut-prestige-ladder" aria-label={`Ранг ${p.tier + 1} из ${p.tiers}`}>
        {Array.from({ length: p.tiers }, (_, i) => <li key={i} className={i < p.tier ? 'done' : i === p.tier ? 'now' : undefined} />)}
      </ol>
      {p.next_at !== null && (
        <>
          <span className="hut-prestige-bar" role="img" aria-label={`${Math.round(done * 100)}% до следующего ранга`}><i style={{ width: `${Math.max(2, done * 100)}%` }} /></span>
          <p className="hut-prestige-next">Ещё <span className="hk-num">{money(p.next_at - p.points)}</span> до «{p.next_title}». Очки дают здания, покупки и объекты базы.</p>
        </>
      )}
    </div>
  );
}

// The seasonal collection on sale now: what is in it, how long it stays, a tap takes you to the item.
export function SeasonBanner({ season, onOpen }: { season: SeasonNow; onOpen: (item: SeasonNow['items'][number]) => void }) {
  const owned = season.items.filter(i => i.owned).length;
  return (
    <section className="hut-season" aria-label={`Коллекция «${season.title}»`}>
      <div className="hut-season-head">
        <div>
          <span className="hut-season-kicker">Сезонная коллекция</span>
          <h3>{season.title}</h3>
        </div>
        <p className="hut-season-left"><strong className="hk-num">{days(season.days_left)}</strong><span>до конца продаж</span></p>
      </div>
      <ul className="hut-season-items">
        {season.items.map(item => (
          <li key={item.id}>
            <button type="button" onClick={() => onOpen(item)} className={item.owned ? 'owned' : undefined}>
              <strong>{item.name}</strong>
              {item.owned
                ? <span className="hut-season-own"><Check size={14} aria-hidden="true" /> Есть</span>
                : <span className="hk-num">{money(item.price)} ₳</span>}
            </button>
          </li>
        ))}
      </ul>
      <p className="hut-season-note">Собрано {owned} из {season.items.length}. Потом эти вещи вернутся только через год.</p>
    </section>
  );
}

const BONUS_ICON: Record<string, typeof Dumbbell> = { training: Dumbbell, practice: Target, comfort: Home, car: Car, spa: Flame, venues: GraduationCap };
// the club town's effects beyond strength
const PERK_ICON: Record<GroundsPerk['id'], typeof Dumbbell> = { regen: Zap, income: Ticket, media: RadioTower, fans: Users };
// What the grounds give the team on the ice: each source with its three numbers; empty when there is nothing yet.
export function BonusStrip({ items, total, perks = [] }: { items: GroundsBonus[]; total: { attack: number; defense: number; goalie: number }; perks?: GroundsPerk[] }) {
  const sum = total.attack + total.defense + total.goalie;
  return (
    <section className="hut-bonus" aria-label="Бонусы базы к силе команды">
      <div className="hut-bonus-head">
        <div><span className="hut-season-kicker">База усиливает команду</span>
          <h3>{sum > 0 ? `+${total.attack} атака, +${total.defense} защита, +${total.goalie} вратарь` : 'Пока без бонусов'}</h3></div>
      </div>
      {items.length === 0
        ? <p className="hut-bonus-note">Тренировочная база добавляет атаку и защиту, ворота и мини-каток на участке — атаку, дом с интерьером — всё понемногу, машина — защиту, СПА — вратаря.</p>
        : (
          <ul className="hut-bonus-list">
            {items.map(b => { const Icon = BONUS_ICON[b.id] ?? Dumbbell; return (
              <li key={b.id}>
                <span className="hut-bonus-icon"><Icon size={18} aria-hidden="true" /></span>
                <span className="hut-bonus-text"><strong>{b.title}</strong><small>{b.line}</small></span>
                <span className="hut-bonus-nums hk-num">
                  {b.attack > 0 && <b>+{b.attack}<small>АТК</small></b>}
                  {b.defense > 0 && <b>+{b.defense}<small>ЗАЩ</small></b>}
                  {b.goalie > 0 && <b>+{b.goalie}<small>ВРТ</small></b>}
                </span>
              </li>
            ); })}
          </ul>
        )}
      {perks.length > 0 && (
        <>
          <span className="hut-season-kicker">Клубный городок</span>
          <ul className="hut-bonus-list perks" aria-label="Что даёт клубный городок">
            {perks.map(p => { const Icon = PERK_ICON[p.id] ?? Zap; return (
              <li key={p.id}>
                <span className="hut-bonus-icon"><Icon size={18} aria-hidden="true" /></span>
                <span className="hut-bonus-text"><strong>{p.title}</strong><small>{p.line}</small></span>
              </li>
            ); })}
          </ul>
        </>
      )}
    </section>
  );
}

// The top of «База» in one compact row: prestige, the seasonal collection, what the grounds give the team. A tap on a
// tile opens its details in a sheet from the bottom, so the 3D club stays on screen underneath.
type HudTab = 'prestige' | 'season' | 'bonus';
const HUD_TITLE: Record<HudTab, string> = { prestige: 'Престиж клуба', season: 'Коллекция', bonus: 'Бонусы базы' };
export function BaseHud({ prestige, season, bonuses, onOpenItem }: {
  prestige?: Prestige; season?: SeasonNow | null;
  bonuses?: { items: GroundsBonus[]; total: { attack: number; defense: number; goalie: number }; perks?: GroundsPerk[] } | null;
  onOpenItem: (item: SeasonNow['items'][number]) => void;
}) {
  const [open, setOpen] = useState<HudTab | null>(null);
  const toggle = (t: HudTab) => setOpen(t);
  const done = prestige ? (prestige.next_at === null ? 1 : (prestige.points - prestige.from) / (prestige.next_at - prestige.from)) : 0;
  const owned = season ? season.items.filter(i => i.owned).length : 0;
  const t = bonuses?.total;
  return (
    <div className="hut-hud">
      <div className="hut-hud-row" role="group" aria-label="Клуб">
        {prestige && (
          <button type="button" className={`hut-hud-tile metal-${prestigeMetal(prestige.tier)}`} aria-haspopup="dialog" onClick={() => toggle('prestige')}>
            <span className="hut-hud-k"><Gem size={13} aria-hidden="true" /> Престиж</span>
            <strong>{prestige.title}</strong>
            <span className="hut-hud-bar"><i style={{ width: `${Math.max(3, done * 100)}%` }} /></span>
          </button>
        )}
        {season && (
          <button type="button" className="hut-hud-tile season" aria-haspopup="dialog" onClick={() => toggle('season')}>
            <span className="hut-hud-k"><Sparkles size={13} aria-hidden="true" /> Коллекция</span>
            <strong className="hk-num">{owned}/{season.items.length}</strong>
            <small>ещё {days(season.days_left)}</small>
          </button>
        )}
        {bonuses && t && (
          <button type="button" className="hut-hud-tile bonus" aria-haspopup="dialog" onClick={() => toggle('bonus')}>
            <span className="hut-hud-k"><Zap size={13} aria-hidden="true" /> Команде</span>
            <strong className="hk-num">{t.attack + t.defense + t.goalie > 0 ? `+${t.attack} +${t.defense} +${t.goalie}` : '—'}</strong>
            <small>атк · защ · врт</small>
          </button>
        )}
      </div>
      {open && (
        <HutSheet title={HUD_TITLE[open]} onClose={() => setOpen(null)} className={`hut-hud-sheet ${open}`}>
          {open === 'prestige' && prestige && <PrestigeStrip p={prestige} />}
          {open === 'season' && season && <SeasonBanner season={season} onOpen={item => { setOpen(null); onOpenItem(item); }} />}
          {open === 'bonus' && bonuses && <BonusStrip items={bonuses.items} total={bonuses.total} perks={bonuses.perks} />}
        </HutSheet>
      )}
    </div>
  );
}
