import { useEffect, useState } from 'react';
import { hockeyApi, upgradeCost, type CardPerk, type HockeyPlayer, type PlayerPurchaseCurrency, type SquadGroup, type SquadSlot } from '../api/hockey';
import { PerkSlots, perkBonus, usePerkCatalog } from './HockeyPerks';
import { matchesWord, type RosterPlayer } from '../api/hockeyRoster';
import { CondBar, FormArrow, OutIcon, formText } from './HockeyRosterMarks';
import { ATTR_LABEL, POSITION_LABEL, money, SLOT_LABEL, SLOT_NEED, ageOf, clubName, countryName, displayName, fitsPlace, flagOf, forwardSlotFor, placeTitle } from './HockeyUi';
import { PlayerCard } from './PlayerCard';
import { XpGem } from './home/StatIcons';
import '../hockey-player-purchase.css';

// Club names by id, loaded once for every dialog.
let clubNames: Record<string, string> | null = null;
let clubNamesLoading: Promise<void> | null = null;
function useClubNames(): Record<string, string> {
  const [names, setNames] = useState<Record<string, string>>(clubNames ?? {});
  useEffect(() => {
    if (clubNames) return;
    clubNamesLoading ??= hockeyApi.clubs()
      .then(list => { clubNames = Object.fromEntries(list.map(c => [c.id, c.name])); })
      .catch(() => { clubNames = {}; });
    void clubNamesLoading.then(() => setNames(clubNames ?? {}));
  }, []);
  return names;
}

// Attributes grouped the way a coach reads them: what a player adds with the puck, then what he gives without it.
const SKATER_GROUPS: { title: string; keys: string[] }[] = [
  { title: 'Атака', keys: ['skating', 'speed', 'shot_accuracy', 'shot_power', 'passing', 'dribbling'] },
  { title: 'Защита и физика', keys: ['defense', 'strength', 'stamina'] },
];
const GOALIE_GROUPS: { title: string; keys: string[] }[] = [
  { title: 'Вратарь', keys: ['goalie_defense', 'goalie_reflex'] },
];
const ATTR_TEXT: Record<string, string> = Object.fromEntries(ATTR_LABEL);

export type PlayerDialogProps = {
  player: HockeyPlayer;
  coins: number;
  crystals?: number | null;
  onRefreshCrystals?: () => void;
  busy: boolean;
  squadSlot: SquadSlot | null;          // the place the player stands on now, null when not in the squad
  counts: Record<SquadGroup, number>;   // how many are placed in each group
  place?: SquadSlot | null;             // the place picked in the lineup, when the collection was opened for one
  level: number | null;                 // card upgrade level, null when unknown or not owned
  maxLevel: number;
  error?: string;
  onBuy?: (currency: PlayerPurchaseCurrency) => void;
  onAdd?: (slot: SquadSlot | SquadGroup) => void;
  onRemove?: () => void;
  onUpgrade?: () => void;
  onClose: () => void;
  readOnly?: boolean;                   // another club's player: facts and attributes only
  onPerksChanged?: () => void;          // a perk was put on, levelled or taken off
  roster?: RosterPlayer;                // freshness, form, injury, suspension, contract of an owned player
  rosterCoins?: number;                 // the owner's coins, for the renewal button
  onRenew?: (length: number) => void;   // real mode: sign a new contract
  onReplace?: () => void;               // put the best free player of the position in his place
};

// One player, opened from the collection, the lineup or the shop. The card comes first, then the facts,
// then the attributes, and the footer holds the one action that matters now.
export function PlayerDialog(props: PlayerDialogProps) {
  const { player: p, coins, crystals, onRefreshCrystals, busy, squadSlot, counts, place, level, maxLevel, error, onBuy, onAdd, onRemove, onUpgrade, onClose, readOnly, onPerksChanged, roster: rs, rosterCoins, onRenew, onReplace } = props;
  const catalog = usePerkCatalog();
  const [perks, setPerks] = useState<CardPerk[]>(p.perks ?? []);
  const boost = perkBonus(perks, catalog);
  const names = useClubNames();
  const group = forwardSlotFor(p.position);
  const fits = place ? fitsPlace(place, p.position) : true;
  const placeFits = !!place && place !== 'RES' && fits;
  const cost = level == null ? 0 : upgradeCost(level);
  const maxed = level != null && level >= maxLevel;
  const groups = p.position === 'G' ? GOALIE_GROUPS : SKATER_GROUPS;

  return (
    <div className="hk-overlay" role="dialog" aria-modal="true" aria-label={`Карточка ${displayName(p)}`} onClick={onClose}>
      <div className="hk-sheet hk-pdlg" onClick={e => e.stopPropagation()}>
        <div className="hk-sheet-top">
          <div className="hk-pdlg-head">
            <h2 className="hk-sheet-title">{displayName(p)}</h2>
            <p className="hk-meta">{POSITION_LABEL[p.position]}</p>
            <p className="hk-meta">{p.nationality ? `${flagOf(p.nationality)} ${countryName(p.nationality)}, ` : ''}{names[p.club_id] ?? clubName(p.club_id)}</p>
          </div>
          <button className="hk-close" aria-label="Закрыть карточку" onClick={onClose}>✕</button>
        </div>

        <div className="hk-pdlg-card"><PlayerCard p={p} size="lg" level={level} /></div>

        <dl className="hk-pdlg-facts">
          <div><dt>Номер</dt><dd>{p.number ?? '—'}</dd></div>
          <div><dt>Хват</dt><dd>{p.shoots ?? '—'}</dd></div>
          <div><dt>Возраст</dt><dd>{ageOf(p.birth_date)}</dd></div>
          <div><dt>Рост</dt><dd>{p.height_cm ? `${p.height_cm} см` : '—'}</dd></div>
        </dl>

        {rs && !readOnly && (
          <section className={`hm6r-pd${rs.available ? '' : ' out'}`} aria-label="Состояние игрока">
            {!rs.available && rs.unavailable && (
              <p className="hm6r-pd-out" role="status"><OutIcon why={rs.unavailable} size={18} /><b>{rs.note}</b></p>
            )}
            <dl className="hm6r-pd-facts">
              <div><dt>Свежесть</dt><dd><b className="hk-num">{rs.condition}</b><CondBar value={rs.condition} /></dd></div>
              <div><dt>Форма</dt><dd><FormArrow arrow={rs.form_arrow} size={16} /><span>{formText(rs.form_arrow).replace('Форма ', '')}</span></dd></div>
              <div><dt>Зарплата</dt><dd><b className="hk-num">{String(rs.salary).replace('.', ',')} ₳</b><span>за матч</span></dd></div>
              <div><dt>Контракт</dt><dd><b className="hk-num">{rs.contract.signed ? rs.contract.left : '—'}</b><span>{rs.contract.signed ? matchesWord(rs.contract.left) : 'нет'}</span></dd></div>
            </dl>
            {rs.ovr_delta !== 0 && <p className="hk-meta">Сегодня играет на {rs.ovr_delta > 0 ? '+' : '−'}{Math.abs(rs.ovr_delta)} к рейтингу: {rs.ovr_delta > 0 ? 'он в форме' : rs.condition < 70 ? 'сказывается усталость' : 'он не в форме'}.</p>}
            {rs.condition < 70 && rs.available && <p className="hk-meta">Игрок устал: рейтинги ниже, риск травмы выше. Отдых возвращает свежесть сам, со временем.</p>}
            {onReplace && squadSlot && squadSlot !== 'RES' && (
              <button className="hk-btn primary wide" disabled={busy} onClick={onReplace}>Заменить лучшим свободным</button>
            )}
            {onRenew && rs.contract.can_renew && rs.contract.fees && (
              <div className="hm6r-pd-renew">
                {Object.entries(rs.contract.fees).map(([len, fee]) => (
                  <button key={len} className="hk-btn line" disabled={busy || (rosterCoins ?? 0) < fee} onClick={() => onRenew(Number(len))}>
                    Продлить на {len}: {money(fee)} ₳
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        <div className="hk-pdlg-groups">
          {groups.map(g => (
            <section key={g.title} className="hk-pdlg-group" aria-label={g.title}>
              <h3 className="hk-pdlg-group-title">{g.title}</h3>
              <dl className="hk-attrs">
                {g.keys.map(k => {
                  const v = p.attrs[k];
                  return (
                    <div key={k} className="hk-attr">
                      <dt>{ATTR_TEXT[k] ?? k}</dt>
                      <dd style={{ display: 'contents' }}>
                        {v == null
                          ? <span className="hk-nodata">нет данных</span>
                          : <><span className="hk-bar"><i style={{ width: `${Math.min(99, v + (boost[k] ?? 0))}%` }} /></span>
                            <b>{v}{boost[k] ? <em className="hk-perk-plus" aria-label={`плюс ${boost[k]} от перков`}>+{boost[k]}</em> : null}</b></>}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          ))}
        </div>

        {(p.owned || (readOnly && perks.length > 0)) && (
          <PerkSlots player={p} cardLevel={level ?? 0} readOnly={readOnly}
            onChange={next => {
              const changed = next.map(x => `${x.perk_id}${x.level}${x.slot}`).join() !== perks.map(x => `${x.perk_id}${x.level}${x.slot}`).join();
              setPerks(next);
              if (changed) onPerksChanged?.();
            }} />
        )}

        {!readOnly && <div className="hk-pdlg-foot">
          {!p.owned && (p.price == null
            ? <p className="hk-meta">У игрока нет рейтинга, купить нельзя.</p>
            : onBuy && (
              <>
                {p.price_crystals != null ? <>
                  <p className="hk-purchase-label">Купить карту · выберите валюту</p>
                  <div className="hk-purchase-options">
                    <button className="hk-btn primary hk-purchase-coins" disabled={busy || coins < p.price} onClick={() => onBuy('coins')} aria-label={`Купить за ${money(p.price)} ₳`}>
                      <small>За монеты</small><b>{money(p.price)} ₳</b>
                    </button>
                    <span className="hk-purchase-or" aria-hidden="true">или</span>
                    <button className="hk-btn hk-purchase-crystals" disabled={busy || crystals == null || crystals < p.price_crystals} onClick={() => onBuy('crystals')} aria-label={`Купить за ${p.price_crystals} ${p.price_crystals === 5 ? 'кристаллов' : 'кристалла'}`}>
                      <small>За кристаллы</small><b><XpGem size={24} />{p.price_crystals}</b>
                    </button>
                  </div>
                  <p className="hk-purchase-balance">У вас: {money(coins)} ₳ · {crystals == null ? 'баланс кристаллов недоступен' : `кристаллы: ${crystals}`}</p>
                  {coins < p.price && crystals != null && crystals < p.price_crystals && <p className="hk-meta">Не хватает {money(p.price - coins)} ₳ или {p.price_crystals - crystals} крист.</p>}
                  {crystals == null && onRefreshCrystals && <button className="hk-btn line" disabled={busy} onClick={onRefreshCrystals}>Обновить баланс кристаллов</button>}
                </> : <>
                  <button className="hk-btn primary wide" disabled={busy || coins < p.price} onClick={() => onBuy('coins')}>
                    Купить за {money(p.price)} ₳
                  </button>
                  {coins < p.price && <p className="hk-meta">Не хватает {money(p.price - coins)} ₳.</p>}
                </>}
              </>
            ))}

          {p.owned && squadSlot && onRemove && (
            <button className="hk-btn line wide" disabled={busy} onClick={onRemove}>Убрать из состава</button>
          )}

          {p.owned && !squadSlot && onAdd && (
            <>
              {place && placeFits && (
                <button className="hk-btn primary wide" disabled={busy} onClick={() => onAdd(place)}>
                  Поставить на место: {placeTitle(place)}
                </button>
              )}
              {place && place !== 'RES' && !fits && (
                <p className="hk-meta">{POSITION_LABEL[p.position]} не встаёт на место «{placeTitle(place)}». Выберите игрока этой позиции.</p>
              )}
              <div className="hk-pdlg-pair">
                <button className={placeFits ? 'hk-btn line' : 'hk-btn primary'} disabled={busy || counts[group] >= SLOT_NEED[group]} onClick={() => onAdd(group)}>
                  В состав
                </button>
                <button className="hk-btn line" disabled={busy || counts.RES >= SLOT_NEED.RES} onClick={() => onAdd('RES')}>
                  В резерв
                </button>
              </div>
              <p className="hk-meta">
                Без места игрок встанет на первое свободное: {SLOT_LABEL[group].toLowerCase()}, {counts[group]} из {SLOT_NEED[group]}.
                В резерве {counts.RES} из {SLOT_NEED.RES}.
              </p>
            </>
          )}

          {p.owned && level != null && onUpgrade && (
            <div className="hk-upgrade-box">
              <div className="hk-upgrade-line">
                <span className="hk-upgrade-title">Уровень {level} из {maxLevel}</span>
                <span className="hk-meta">{maxed ? 'Максимум' : `Следующий: ${cost} ₳`}</span>
              </div>
              <div className="hk-levelbar" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${maxLevel}, 1fr)` }}>
                {Array.from({ length: maxLevel }, (_, i) => <span key={i} className={i < level ? 'on' : undefined} />)}
              </div>
              <div className="hk-upgrade-act">
                <p className="hk-meta">+1 ко всем рейтингам за уровень. Остаётся с карточкой.</p>
                <button className="hk-btn line" disabled={busy || maxed || coins < cost} onClick={onUpgrade}>
                  {maxed ? 'Максимальный уровень' : `Прокачать за ${cost} ₳`}
                </button>
              </div>
              {!maxed && coins < cost && <p className="hk-meta">Не хватает монет: нужно {cost} ₳.</p>}
            </div>
          )}

          {error && <p className="hk-error" role="alert">{error}</p>}
        </div>}
      </div>
    </div>
  );
}
