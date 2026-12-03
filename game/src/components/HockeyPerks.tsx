import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, Castle, Crosshair, Crown, Dumbbell, Flame, Hand, Lock, Rocket, Shield, Sparkles, Star, Wind, Zap, BrickWall,
  Share2, Gem, RefreshCw, type LucideIcon,
} from 'lucide-react';
import { perkApi, type CardPerk, type HockeyPlayer, type PerkInfo, type PerkItem, type PerkState } from '../api/hockey';
import { ATTR_LABEL, money } from './HockeyUi';
import HutSheet from './HutSheet';
import HockeyCardReissue from './HockeyCardReissue';
import { request } from '../api/client';
import '../hm5-hub.css';
import '../hm7-econ.css';

// The gate of round 7: a card takes perks from a card level AND a rating (the rating counts the upgrades, one point a
// level). The server sends the numbers in `rules`; the defaults here are the same numbers for an older answer.
type GateRules = PerkState['rules'] & { min_level?: number; min_rating?: number; elite_min_rating?: number;
  extra_slot?: number; extra_slot_level?: number; extra_slot_cost?: number };
// crystals and the cards whose extra slot is open come with the perk list
type PerkState7 = PerkState & { crystals?: number; extra_slots?: string[] };
export function perkGate(ovr: number | null | undefined, cardLevel: number, rules?: GateRules | null) {
  const needLevel = rules?.min_level ?? 3, needRating = rules?.min_rating ?? 75, maxLevel = rules?.elite_slot_level ?? 10;
  const rating = ovr == null ? null : Math.min(99, ovr + cardLevel);
  const open = rating != null && cardLevel >= needLevel && rating >= needRating;
  const openAt = ovr == null ? null : Math.max(needLevel, needRating - ovr);
  const eliteRating = rules?.elite_min_rating ?? 90;
  return { open, rating, needLevel, needRating, openAt: openAt != null && openAt <= maxLevel ? openAt : null, maxLevel,
    eliteOpen: open && cardLevel >= maxLevel && (rating ?? 0) >= eliteRating, eliteRating };
}

export const PERK_ICON: Record<string, LucideIcon> = {
  sniper: Crosshair, cannon: Zap, jet: Rocket, edges: Wind, playmaker: Share2, dangler: Sparkles, blocker: Shield,
  tank: Dumbbell, engine: Activity, reflexes: Hand, wall: BrickWall, superstar: Star, captain: Crown, goal_killer: Flame,
  brick_wall: Castle,
};
const ROMAN = ['', 'I', 'II', 'III'];
const ATTR_TEXT: Record<string, string> = Object.fromEntries(ATTR_LABEL);
const errText = (e: unknown) => (e as Error).message || 'Не получилось. Попробуйте ещё раз.';

// The perk catalogue is the same for everyone: loaded once and kept for every card and dialog.
let catalogCache: Record<string, PerkInfo> | null = null;
let catalogLoading: Promise<void> | null = null;
export function usePerkCatalog(): Record<string, PerkInfo> {
  const [catalog, setCatalog] = useState<Record<string, PerkInfo>>(catalogCache ?? {});
  useEffect(() => {
    if (catalogCache) return;
    catalogLoading ??= perkApi.list()
      .then(s => { catalogCache = Object.fromEntries(s.catalog.map(p => [p.id, p])); })
      .catch(() => { catalogCache = {}; });
    void catalogLoading.then(() => setCatalog(catalogCache ?? {}));
  }, []);
  return catalog;
}

// Rating bonuses of the perks on one card: rating -> +N.
export function perkBonus(perks: CardPerk[] | undefined, catalog: Record<string, PerkInfo>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const perk of perks ?? []) {
    const info = catalog[perk.perk_id];
    if (!info) continue;
    for (const attr of info.attrs) out[attr] = (out[attr] ?? 0) + (info.bonus[perk.level - 1] ?? 0);
  }
  return out;
}

export function PerkIcon({ id, size = 18 }: { id: string; size?: number }) {
  const Icon = PERK_ICON[id] ?? Sparkles;
  return <Icon size={size} aria-hidden="true" />;
}

// A perk as a badge: a hexagon in a metal frame, steel blue for the standard perks, gold and purple for the elite.
export function PerkBadge({ id, kind, size = 'md', state, level }: {
  id?: string; kind: 'standard' | 'elite'; size?: 'xs' | 'sm' | 'md'; state?: 'empty' | 'locked'; level?: number;
}) {
  const px = { xs: 16, sm: 18, md: 26 }[size];
  return (
    <span className={`hut-badge ${size} ${kind}${state ? ` ${state}` : ''}${level ? ` lv${level}` : ''}`} aria-hidden="true">
      <span className="hut-badge-face">
        {state === 'locked' ? <Lock size={px - 2} /> : state === 'empty' ? <span className="hut-badge-plus">+</span> : id ? <PerkIcon id={id} size={px} /> : null}
      </span>
      {level ? <span className="hut-badge-pips">{[1, 2, 3].map(i => <i key={i} className={i <= level ? 'on' : undefined} />)}</span> : null}
      <span className="hut-badge-sheen" />
    </span>
  );
}

const bonusText = (info: PerkInfo, level: number) =>
  info.attrs.map(a => `+${info.bonus[level - 1]} ${(ATTR_TEXT[a] ?? a).toLowerCase()}`).join(', ');
// What a perk gives at one level, in one line: «+2 точность броска» or «+2 к 4 характеристикам».
export const perkBonusLine = (info: PerkInfo, level: number) =>
  info.attrs.length > 1 ? `+${info.bonus[level - 1]} к ${info.attrs.length} характеристикам` : bonusText(info, level);
const WHO_LABEL = { skater: 'Полевой игрок', goalie: 'Вратарь' } as const;

// A perk in full: what it gives at each level, who can wear it, the price and the upgrades. The buy button is here too.
export function PerkSheet({ info, have, coins, busy, error, eliteLevel, onBuy, onClose }: {
  info: PerkInfo; have: number; coins: number; busy: boolean; error?: string; eliteLevel: number; onBuy: () => void; onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const closer = useRef(onClose);
  closer.current = onClose;
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closer.current(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); back?.focus?.(); };
  }, []);
  const costs = [info.price, ...info.upgrade];
  const totalCost = costs.reduce((a, b) => a + b, 0);
  const short = coins < info.price;
  return (
    <div className="hut-picker-overlay" role="dialog" aria-modal="true" aria-label={`Перк ${info.name}`} onClick={onClose}>
      <div className={`hut-picker hut-perk-sheet ${info.kind}`} onClick={e => e.stopPropagation()}>
        <header className="hut-picker-head">
          <div className="hut-perk-sheet-top">
            <PerkBadge id={info.id} kind={info.kind} level={3} />
            <div className="hut-perk-sheet-title">
              <span className="hut-perk-tags">
                <span className={`hut-perk-tag ${info.kind}`}>{info.kind === 'elite' ? 'Элитный' : 'Обычный'}</span>
                <span className="hut-perk-tag">{WHO_LABEL[info.who]}</span>
              </span>
              <h2 className="hut-picker-title">{info.name}</h2>
              <p className="hut-perk-sheet-about">{info.about}</p>
            </div>
          </div>
          <button ref={closeRef} type="button" className="hk-close" aria-label="Закрыть" onClick={onClose}>✕</button>
        </header>

        <section className="hut-perk-sheet-block" aria-label="Что даёт">
          <h3 className="hut-perk-sheet-h">Что даёт</h3>
          <ul className="hut-perk-attrs">
            {info.attrs.map(a => <li key={a}>{ATTR_TEXT[a] ?? a}</li>)}
          </ul>
          <table className="hut-perk-table">
            <thead><tr><th scope="col">Уровень</th><th scope="col">Бонус</th><th scope="col">Цена</th></tr></thead>
            <tbody>
              {info.bonus.map((b, i) => (
                <tr key={i}>
                  <th scope="row"><span className="hut-perk-lv">{ROMAN[i + 1]}</span></th>
                  <td><b className="hk-num">+{b}</b>{info.attrs.length > 1 ? ' к каждой' : ''}</td>
                  <td><span className="hk-num">{money(costs[i])} ₳</span><small>{i === 0 ? 'покупка' : 'улучшение'}</small></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hk-meta">До III уровня всего {money(totalCost)} ₳.</p>
        </section>

        <section className="hut-perk-sheet-block" aria-label="Кому">
          <h3 className="hut-perk-sheet-h">Кому</h3>
          <p className="hut-perk-sheet-rule">
            {info.who === 'goalie' ? 'Только вратарям' : 'Нападающим и защитникам, не вратарям'}. Карта берёт перки с 3 уровня и рейтинга 75.{' '}
            {info.kind === 'elite'
              ? `Ставится в четвёртый, элитный слот: он открывается на ${eliteLevel} уровне карты и рейтинге 90.`
              : 'Ставится в один из трёх обычных слотов. Два одинаковых перка на одну карту не ставятся.'}{' '}
            Снять перк можно в любой момент и бесплатно: он вернётся в запас.
          </p>
        </section>

        <div className="hut-perk-sheet-buy">
          <span className="hut-perk-sheet-have">{have > 0 ? `У вас: ${have}` : 'Пока нет'}</span>
          <button type="button" className="hk-btn primary" disabled={busy || short} onClick={onBuy}
            aria-label={`Купить перк ${info.name} за ${money(info.price)} ₳`}>
            {busy ? '…' : <>Купить <small>{money(info.price)} ₳</small></>}
          </button>
        </div>
        {short && <p className="hk-meta hut-perk-sheet-short">Не хватает {money(info.price - coins)} ₳.</p>}
        {error && <p className="hk-error" role="alert">{error}</p>}
      </div>
    </div>
  );
}

// ---- the shop: every perk with its price and how many you have ----
export function PerkShop({ onChanged }: { onChanged?: () => void }) {
  const [state, setState] = useState<PerkState | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [detail, setDetail] = useState<PerkInfo | null>(null);

  const load = () => perkApi.list().then(setState).catch(e => setError(errText(e)));
  useEffect(() => { void load(); }, []);

  const buy = async (info: PerkInfo) => {
    setBusy(info.id); setError(''); setMsg('');
    try {
      await perkApi.buy(info.id);
      setMsg(`${info.name} куплен. Поставьте его на карту в коллекции.`);
      setDetail(null);
      await load(); onChanged?.();
    } catch (e) { setError(errText(e)); }
    finally { setBusy(''); }
  };

  if (!state) return <section className="hk-section" aria-label="Перки"><h2 className="hk-h2">Перки</h2><p className="hk-meta">{error || 'Загружаем перки…'}</p></section>;
  const count = (id: string) => state.items.filter(i => i.perk_id === id).length;
  const groups: ['standard' | 'elite', string][] = [['standard', 'Обычные'], ['elite', 'Элитные']];

  return (
    <section className="hk-section" aria-label="Перки">
      <h2 className="hk-h2">Перки</h2>
      <p className="hk-meta">
        Карта берёт перки с {(state.rules as GateRules).min_level ?? 3} уровня и рейтинга {(state.rules as GateRules).min_rating ?? 75}: три слота для обычных.
        Четвёртый, элитный слот открывается на {state.rules.elite_slot_level} уровне карты.
        Снять перк можно всегда и бесплатно: он вернётся в запас.
      </p>
      {error && <p className="hk-error" role="alert">{error}</p>}
      {msg && <p className="hk-status ok" role="status">{msg}</p>}
      {groups.map(([kind, title]) => (
        <div key={kind} className="hut-perk-group">
          <h3 className="hk-h3">{title}</h3>
          <div className="hm5-perk-grid">
            {state.catalog.filter(p => p.kind === kind).map(info => (
              <article key={info.id} className={`hm5-perk ${kind}`}>
                {/* the tile opens the perk's description; every tile has the same rows and one height, so the buy buttons line up */}
                <button type="button" className="hm5-perk-open" onClick={() => setDetail(info)} aria-haspopup="dialog"
                  aria-label={`Подробнее: ${info.name}. ${info.about}${count(info.id) > 0 ? `. У вас: ${count(info.id)}` : ''}`}>
                  <span className="hm5-perk-top">
                    <span className={`hm5-ico perk ${kind}`} aria-hidden="true"><PerkIcon id={info.id} size={26} />{count(info.id) > 0 && <i className="hm5-perk-have">×{count(info.id)}</i>}</span>
                    <span className="hm5-perk-id">
                      <strong className="hm5-perk-name">{info.name}</strong>
                      <span className="hm5-perk-who">{info.who === 'goalie' ? 'Вратарь' : 'Полевой'}</span>
                    </span>
                  </span>
                  <span className="hm5-perk-about">{info.about}</span>
                  <span className="hm5-perk-levels" aria-label={`Уровни: ${info.bonus.map((b, i) => `${ROMAN[i + 1]} +${b}`).join(', ')}`}>
                    {info.bonus.map((b, i) => <span key={i}><i>{ROMAN[i + 1]}</i>+{b}</span>)}
                  </span>
                </button>
                <button type="button" className="hk-btn primary hm5-perk-buy" disabled={!!busy || state.coins < info.price}
                  onClick={() => void buy(info)} aria-label={`Купить перк ${info.name} за ${money(info.price)} ₳`}>
                  {busy === info.id ? '…' : <>Купить <small>{money(info.price)} ₳</small></>}
                </button>
              </article>
            ))}
          </div>
        </div>
      ))}
      {detail && (
        <PerkSheet info={detail} have={count(detail.id)} coins={state.coins} busy={busy === detail.id} error={error}
          eliteLevel={state.rules.elite_slot_level} onBuy={() => void buy(detail)} onClose={() => setDetail(null)} />
      )}
    </section>
  );
}

// ---- a card's slots: put a perk on, level it up, take it off ----
export function PerkSlots({ player, cardLevel, readOnly, onChange }: {
  player: HockeyPlayer;
  cardLevel: number;
  readOnly?: boolean;                      // someone else's card: the perks are shown, not changed
  onChange?: (perks: CardPerk[]) => void;  // the perks now on this card
}) {
  const catalog = usePerkCatalog();
  const [state, setState] = useState<PerkState | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [reissue, setReissue] = useState(false);

  useEffect(() => { if (!readOnly) perkApi.list().then(setState).catch(e => setError(errText(e))); }, [readOnly]);

  const gate = perkGate(player.ovr, cardLevel, state?.rules);
  const eliteLevel = state?.rules.elite_slot_level ?? 10;
  // the extra slot (5): opened for crystals once per card, on a card of a high level
  const rules7 = state?.rules as GateRules | undefined;
  const extraLevel = rules7?.extra_slot_level ?? 7, extraCost = rules7?.extra_slot_cost ?? 8;
  const crystals = (state as PerkState7 | null)?.crystals ?? 0;
  const extraOpen = !!(state as PerkState7 | null)?.extra_slots?.includes(player.id);
  const slots = extraOpen && cardLevel >= extraLevel ? [1, 2, 3, 4, 5] : [1, 2, 3, 4];
  const onCard: CardPerk[] = useMemo(() => (readOnly || !state
    ? player.perks ?? []
    : state.items.filter(i => i.player_id === player.id && i.slot != null).map(i => ({ id: i.id, perk_id: i.perk_id, level: i.level, slot: i.slot as number }))),
  [readOnly, state, player]);

  useEffect(() => { if (state && !readOnly) onChange?.(onCard); }, [onCard]);  // eslint-disable-line react-hooks/exhaustive-deps

  if (readOnly && !gate.open && !onCard.length) return null;

  const run = async (fn: () => Promise<unknown>, done = '') => {
    setBusy(true); setError(''); setMsg('');
    try { await fn(); setState(await perkApi.list()); setOpen(null); setMsg(done); }
    catch (e) { setError(errText(e)); }
    finally { setBusy(false); }
  };
  const goalie = player.position === 'G';
  const inStock = (slot: number): PerkItem[] => (state?.items ?? []).filter(i => {
    const info = catalog[i.perk_id];
    return i.player_id == null && info && (info.kind === 'elite') === (slot === 4) && (info.who === 'goalie') === goalie
      && !onCard.some(c => c.perk_id === i.perk_id);
  });
  const at = (slot: number) => onCard.find(c => c.slot === slot);
  const chosen = open != null ? at(open) : undefined;
  const chosenItem = chosen && state?.items.find(i => i.id === chosen.id);

  const nameOf = (c: CardPerk) => `${catalog[c.perk_id]?.name ?? c.perk_id} ${ROMAN[c.level]}`;
  const takeOff = (c: CardPerk) => { if (c.id != null) void run(() => perkApi.unequip(c.id as number), `${nameOf(c)} снят и лежит в запасе.`); };

  return (
    <section className="hut-perks" aria-label="Перки">
      <h3 className="hk-pdlg-group-title">Перки</h3>

      {/* a locked card: what it needs, in one line, and where it stands now */}
      {!gate.open && !readOnly && (
        <div className="hm7-perk-lock">
          <span className="hm7-perk-lock-ico" aria-hidden="true"><Lock size={20} /></span>
          <div className="hm7-perk-lock-text">
            <strong>Перк откроется на уровне {gate.needLevel} и рейтинге {gate.needRating}</strong>
            <div className="hm7-perk-need">
              <span className={cardLevel >= gate.needLevel ? 'ok' : undefined}>Уровень карты<b>{cardLevel} из {gate.needLevel}</b></span>
              <span className={(gate.rating ?? 0) >= gate.needRating ? 'ok' : undefined}>Рейтинг с прокачкой<b>{gate.rating ?? '—'} из {gate.needRating}</b></span>
            </div>
            <p>{gate.openAt != null
              ? `Прокачайте карту до ${gate.openAt} уровня: каждый уровень добавляет 1 к рейтингу.`
              : `Этой карте не хватит прокачки: на ${gate.maxLevel} уровне её рейтинг будет ниже ${gate.needRating}.`}</p>
          </div>
        </div>
      )}

      {gate.open && (
      <div className="hut-slots" style={slots.length > 4 ? { gridTemplateColumns: `repeat(${slots.length}, minmax(0, 1fr))` } : undefined}>
        {slots.map(slot => {
          const perk = at(slot);
          const info = perk ? catalog[perk.perk_id] : undefined;
          const locked = slot === 4 && !gate.eliteOpen && !perk;
          const label = perk && info ? `${info.name} ${ROMAN[perk.level]}` : slot === 5 ? 'Пустой дополнительный слот' : locked ? `Элитный слот: откроется на ${eliteLevel} уровне и рейтинге ${gate.eliteRating}` : slot === 4 ? 'Пустой элитный слот' : 'Пустой слот';
          return (
            <button key={slot} type="button" className={`hut-slot${perk ? ' filled' : ''}${slot === 4 ? ' elite' : ''}${open === slot ? ' open' : ''}`}
              disabled={readOnly || locked || !state} aria-haspopup="dialog" aria-label={label}
              onClick={() => setOpen(slot)}>
              {perk
                ? <><PerkBadge id={perk.perk_id} kind={info?.kind ?? (slot === 4 ? 'elite' : 'standard')} size="sm" level={perk.level} /><span className="hut-slot-name">{info?.name ?? perk.perk_id}</span><b className="hut-slot-level">{ROMAN[perk.level]}</b></>
                : locked
                  ? <><PerkBadge kind="elite" size="sm" state="locked" /><span className="hut-slot-name">{eliteLevel} ур.</span></>
                  : <><PerkBadge kind={slot === 4 ? 'elite' : 'standard'} size="sm" state="empty" /><span className="hut-slot-name">{slot === 4 ? 'Элитный' : slot === 5 ? 'Доп.' : 'Пусто'}</span></>}
            </button>
          );
        })}
      </div>
      )}

      {/* one more slot for crystals, once per card */}
      {gate.open && !readOnly && !extraOpen && (
        <div className="hm7-perk-extra">
          <span>{cardLevel >= extraLevel
            ? 'Дополнительный слот для обычного перка. Открывается один раз и остаётся на карте.'
            : `Дополнительный слот: с ${extraLevel} уровня карты, за ${extraCost} кристаллов.`}</span>
          {cardLevel >= extraLevel && (
            <button type="button" disabled={busy || !state || crystals < extraCost}
              onClick={() => void run(() => request(`/api/hockey/perks/slot/${encodeURIComponent(player.id)}/unlock`, { method: 'POST' }), 'Дополнительный слот открыт.')}
              aria-label={`Открыть дополнительный слот за ${extraCost} кристаллов. У вас ${crystals}`}>
              {crystals < extraCost ? 'Мало кристаллов' : 'Открыть'} <small><Gem size={12} aria-hidden="true" />{extraCost}</small>
            </button>
          )}
        </div>
      )}

      {/* what stands on the card, each with its own «Снять»: one tap, free, back to stock */}
      {onCard.length > 0 && (
        <ul className="hm7-perk-on" aria-label="Перки на карте">
          {onCard.map(c => {
            const info = catalog[c.perk_id];
            return (
              <li key={c.id}>
                <PerkBadge id={c.perk_id} kind={info?.kind ?? (c.slot === 4 ? 'elite' : 'standard')} size="xs" />
                <span className="hm7-perk-on-text"><strong>{nameOf(c)}</strong>{info && <span>{bonusText(info, c.level)}</span>}</span>
                {!readOnly && <button type="button" className="hm7-perk-off" disabled={busy || !state} onClick={() => takeOff(c)}
                  aria-label={`Снять перк ${nameOf(c)}: бесплатно, вернётся в запас`}>Снять</button>}
              </li>
            );
          })}
        </ul>
      )}
      {!readOnly && onCard.length > 0 && <p className="hm7-perk-hint">Снять перк можно бесплатно: он вернётся в запас, уровень перка сохранится.</p>}
      {msg && <p className="hm7-perk-ok" role="status">{msg}</p>}
      {!readOnly && player.ovr != null && (
        <button type="button" className="hm7-perk-reissue" aria-haspopup="dialog" onClick={() => setReissue(true)}>
          <RefreshCw size={15} aria-hidden="true" />Перевыпуск карты <small><Gem size={12} aria-hidden="true" />3</small>
        </button>
      )}
      {reissue && <HockeyCardReissue playerId={player.id} playerName={player.full_name_ru || player.latin_name} onClose={() => setReissue(false)} />}

      {error && <p className="hk-error" role="alert">{error}</p>}

      {open != null && (
        <HutSheet title={open === 4 ? 'Элитный слот' : open === 5 ? 'Дополнительный слот' : `Слот ${open}`} onClose={() => setOpen(null)} className="hut-slot-sheet">
          {error && <p className="hk-error" role="alert">{error}</p>}

          {chosen && chosenItem && catalog[chosen.perk_id] && (
            <div className="hut-slot-panel">
              <p className="hut-slot-what">{catalog[chosen.perk_id].name} {ROMAN[chosen.level]}: {bonusText(catalog[chosen.perk_id], chosen.level)}</p>
              <div className="hut-slot-actions">
                {chosenItem.upgrade_cost != null
                  ? <button type="button" className="hk-btn primary" disabled={busy || (state?.coins ?? 0) < chosenItem.upgrade_cost}
                      onClick={() => void run(() => perkApi.upgrade(chosenItem.id))}>Улучшить <small>{money(chosenItem.upgrade_cost)} ₳</small></button>
                  : <span className="hk-meta">Максимальный уровень</span>}
                <button type="button" className="hk-btn line" disabled={busy} onClick={() => takeOff(chosen)}>Снять бесплатно</button>
              </div>
            </div>
          )}

          {!chosen && (
            <div className="hut-slot-panel">
              {inStock(open).length === 0
                ? <p className="hk-meta">Нет подходящих {open === 4 ? 'элитных ' : ''}перков. Купите их в магазине, раздел «Перки».</p>
                : (
                  <ul className="hut-stock" aria-label="Перки для этого слота">
                    {inStock(open).map(item => {
                      const info = catalog[item.perk_id];
                      return (
                        <li key={item.id}>
                          <button type="button" className="hut-stock-row" disabled={busy}
                            onClick={() => void run(() => perkApi.equip(item.id, player.id, open))}>
                            <PerkBadge id={item.perk_id} kind={info.kind} size="xs" />
                            <span className="hut-stock-text"><strong>{info.name} {ROMAN[item.level]}</strong><span>{bonusText(info, item.level)}</span></span>
                            <span className="hut-stock-go">Поставить</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
            </div>
          )}
          <button type="button" className="hm7-sheet-back" onClick={() => setOpen(null)}>Назад</button>
        </HutSheet>
      )}
    </section>
  );
}
