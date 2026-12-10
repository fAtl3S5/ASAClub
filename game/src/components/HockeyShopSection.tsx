import { useEffect, useRef, useState } from 'react';
import { sfx } from './HockeySound';
import { useSearchParams } from 'react-router-dom';
import { adminApi, crystalApi, hockeyApi, matchApi, type HockeyPlayer, type HockeyState, type PackOpen, type PlayerPurchaseCurrency } from '../api/hockey';
import { POSITION_LABEL, displayName, money } from './HockeyUi';
import { PlayerCard } from './PlayerCard';
import { PacksBlock } from './HockeyLeague';
import { HockeyMarket } from './HockeyMarket';
import { PlayerDialog } from './HockeyPlayerDialog';
import { CatalogFilterBar, EMPTY_FILTERS, filtersToQuery, type CatalogFilters } from './HockeyCatalogFilters';
import { PerkShop } from './HockeyPerks';
import { PackFace, PackOpening, type PackTone } from './PackOpening';
import { Gem } from 'lucide-react';
import type { ReactNode } from 'react';
import { request } from '../api/client';
import '../hm7-econ.css';
import '../hm8-cards.css';
import { XpGem } from './home/StatIcons';
import { emitStoryProgress } from '../story/events';
import '../hockey-player-purchase.css';

// The free academy set: 24 players once; the opening shows the five best of them.
// The cheap newcomer pack in the store: five cards, at most three per club (the server counts).
// The weekly pack for crystals: one card of 88 or better, one per player per week.
type LegendPack = { id: string; name: string; cards: number; crystals: number; weekly: number; left: number; balance_crystals: number; next_on: string; min_ovr: number };
type StarterPack = { id: string; name: string; price: number; cards: number; odds: Record<string, number>; limit: number; opened: number; left: number };
const STARTER_SHOW = 5;

const PLAYER_PAGE = 60;
const OWNED_PAGE = 200;
const FILTERS = ['Все', 'C', 'LW', 'RW', 'D', 'G'] as const;
// The store's own pages along its top: packs (and the starter set), perks, the player catalogue. The page is in the
// URL (?store=…), so «Каталог» opens with one tap and a link can lead straight to it (?tab=catalog works too).
const STORE_TABS = [['packs', 'Паки'], ['perks', 'Перки'], ['players', 'Каталог']] as const;
type StoreTab = (typeof STORE_TABS)[number][0];
const storeTabFrom = (store: string | null, tab: string | null): StoreTab =>
  STORE_TABS.some(([k]) => k === store) ? store as StoreTab : tab === 'catalog' ? 'players' : tab === 'perks' ? 'perks' : 'packs';

// Two modes of the club, like the store and the auction house: store = the starter set, packs and single players;
// market = trading players with other clubs.
export default function HockeyShopSection({ onChanged, view = 'store' }: { onChanged?: () => void; view?: 'store' | 'market' }) {
  const [search, setSearch] = useSearchParams();
  const page = storeTabFrom(search.get('store'), search.get('tab'));
  const pickPage = (next: StoreTab) => setSearch(prev => {
    const params = new URLSearchParams(prev);
    params.set('store', next);
    if (params.get('tab') !== 'shop') params.set('tab', 'shop');
    return params;
  }, { replace: true });
  const [state, setState] = useState<HockeyState | null>(null);
  const [crystals, setCrystals] = useState<number | null>(null);
  const [notInSquad, setNotInSquad] = useState<HockeyPlayer[]>([]);
  const [players, setPlayers] = useState<HockeyPlayer[]>([]);
  const [total, setTotal] = useState(0);
  const [position, setPosition] = useState<(typeof FILTERS)[number]>('Все');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<CatalogFilters>(EMPTY_FILTERS);
  const [card, setCard] = useState<HockeyPlayer | null>(null);
  const [busy, setBusy] = useState(false);
  const purchaseLock = useRef(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [importMsg, setImportMsg] = useState('');
  const [starterPack, setStarterPack] = useState<StarterPack | null>(null);
  const [openingStarter, setOpeningStarter] = useState(false);
  const [openingStarterSet, setOpeningStarterSet] = useState(false);
  const [legendPack, setLegendPack] = useState<LegendPack | null>(null);
  const [openingLegend, setOpeningLegend] = useState(false);
  const loadLegendPack = () => request<LegendPack>('/api/hockey/packs/legend').then(setLegendPack).catch(() => setLegendPack(null));
  const loadStarterPack = () => request<StarterPack>('/api/hockey/packs/starter').then(setStarterPack).catch(() => setStarterPack(null));

  const loadState = async () => {
    try { setState(await matchApi.state()); }
    catch (e) { setError((e as Error).message); }
  };
  const loadCrystals = () => crystalApi.get().then(r => setCrystals(r.balance)).catch(() => setCrystals(null));
  const loadOwned = async () => {
    try {
      const [owned, sq] = await Promise.all([hockeyApi.players({ owned: true, limit: OWNED_PAGE }), hockeyApi.squad()]);
      const inSquad = new Set(sq.slots.map(s => s.player.id));
      setNotInSquad(owned.items.filter(p => !inSquad.has(p.id)));
    } catch (e) { setError((e as Error).message); }
  };
  const loadPlayers = async (append = false) => {
    try {
      const r = await hockeyApi.players({
        ...filtersToQuery(filters),
        position: position === 'Все' ? undefined : position, q: query.trim() || undefined,
        limit: PLAYER_PAGE, offset: append ? players.length : 0,
      });
      setPlayers(prev => (append ? [...prev, ...r.items] : r.items)); setTotal(r.total); setError('');
    } catch (e) { setError((e as Error).message); }
  };

  useEffect(() => {
    void loadState(); void loadCrystals(); void loadOwned(); void loadStarterPack(); void loadLegendPack();
    adminApi.status().then(r => setIsAdmin(r.is_admin)).catch(() => setIsAdmin(false));
  }, []);
  const catalogue = view === 'store' && page === 'players';
  useEffect(() => {
    if (!catalogue) return undefined;
    try { sessionStorage.setItem('asa-story-catalog', '1'); } catch { /* ignore */ }
    emitStoryProgress('catalog_visited');
    const t = window.setTimeout(() => { void loadPlayers(); }, 250);
    return () => window.clearTimeout(t);
  }, [position, query, catalogue, filters]);

  const refresh = async () => {
    await Promise.all([loadState(), loadCrystals(), loadOwned(), catalogue ? loadPlayers() : Promise.resolve()]);
    onChanged?.();
  };

  const run = async (fn: () => Promise<string | void>) => {
    if (busy || purchaseLock.current) return;
    purchaseLock.current = true;
    setBusy(true); setError(''); setMsg('');
    try {
      const text = await fn();
      if (text) setMsg(text);
      await refresh();
    } catch (e) { setError((e as Error).message); }
    finally { purchaseLock.current = false; setBusy(false); }
  };

  // Claim the free academy set, then show the five best as a pack open (story wants a walkout, not a toast).
  const openStarterSet = async (): Promise<PackOpen> => {
    const r = await hockeyApi.starter();
    emitStoryProgress('starter_claimed', { added: r.added });
    const [owned, st] = await Promise.all([
      hockeyApi.players({ owned: true, sort: 'ovr', order: 'desc', limit: OWNED_PAGE }),
      matchApi.state(),
    ]);
    const cards = [...owned.items].sort((a, b) => (b.ovr ?? 0) - (a.ovr ?? 0)).slice(0, STARTER_SHOW)
      .map(player => ({ player: { ...player, owned: true }, new: true, refund: 0 }));
    return { pack: 'starter-set', price: 0, cards, refund: 0, coins: st.coins };
  };
  const buy = (p: HockeyPlayer, currency: PlayerPurchaseCurrency) => {
    void run(async () => {
      try { await hockeyApi.buy(p.id, currency); }
      catch (error) {
        // A committed purchase can lose its response. Read ownership before offering a second attempt.
        const actual = await hockeyApi.player(p.id).catch(() => null);
        if (!actual?.owned) throw error;
      }
      window.dispatchEvent(new Event('asa:crystals-changed'));
      window.dispatchEvent(new Event('asa:player-changed'));
      sfx.ui('buy');
      setCard(null);
      return `${displayName(p)} в коллекции. Поставить в состав можно в разделе «Коллекция».`;
    });
  };
  const importPlayers = async () => {
    setBusy(true); setImportMsg('');
    try {
      const r = await adminApi.importPlayers(false);
      const a = r.applied;
      setImportMsg(a ? `Загружено: ${a.players_created} игроков, ${a.clubs_created} клубов.` : 'Готово.');
      await loadPlayers();
    } catch (e) { setImportMsg((e as Error).message); }
    finally { setBusy(false); }
  };

  const coins = state?.coins ?? 0;
  const current = card ? players.find(p => p.id === card.id) ?? card : null;

  return (
    <>
      {error && <p className="hk-error" role="alert">{error}</p>}
      {msg && <p className="hk-status ok" role="status">{msg}</p>}

      {view === 'store' && (
        <div className="hk-choices hut-segment hut-store-tabs" role="group" aria-label="Разделы магазина">
          {STORE_TABS.map(([key, label]) => (
            <button key={key} type="button" className="hk-choice" aria-pressed={page === key} onClick={() => pickPage(key)}>{label}</button>
          ))}
        </div>
      )}

      {view === 'store' && page === 'packs' && state && !state.starter_claimed && (
        <PackOffer tone="starter" name="Стартовый набор" cards={STARTER_SHOW}
          text="Академия ASA даёт 24 игрока до 69: 2 вратаря, 6 защитников, 16 нападающих. На экране — пять лучших из набора."
          limit="Бесплатно, один раз"
          disabled={busy} onOpen={() => setOpeningStarterSet(true)}
          ariaLabel="Открыть стартовый набор"
          cta={<>Получить набор</>} />
      )}
      {openingStarterSet && (
        <PackOpening packId="starter-set" packName="Стартовый набор" premium={false} tone="starter" cards={STARTER_SHOW} once
          opener={openStarterSet}
          summary={<>В наборе <b className="hk-num">24</b> игрока · на экране лучшие <b className="hk-num">{STARTER_SHOW}</b></>}
          onResult={() => { void refresh(); }} onClose={() => { setOpeningStarterSet(false); void refresh(); }} />
      )}

      {view === 'store' && page === 'packs' && starterPack && starterPack.left > 0 && (
        <PackOffer tone="starter" name={starterPack.name} cards={Math.max(STARTER_SHOW, starterPack.cards)}
          text={`${Math.max(STARTER_SHOW, starterPack.cards)} карт: ${shareWords(starterPack.odds.common ?? 0)} обычные, ${shareWords(starterPack.odds.rare ?? 0)} редкая. Лучший первый шаг для нового клуба.`}
          limit={`Осталось ${starterPack.left} из ${starterPack.limit}`}
          disabled={busy || coins < starterPack.price} onOpen={() => setOpeningStarter(true)}
          ariaLabel={`Открыть ${starterPack.name} за ${money(starterPack.price)} ₳`}
          cta={coins < starterPack.price ? <>Не хватает {money(starterPack.price - coins)} ₳</> : <>Открыть за {money(starterPack.price)} ₳</>} />
      )}
      {view === 'store' && page === 'packs' && legendPack && (
        <PackOffer tone="legend" name={legendPack.name} cards={legendPack.cards}
          text={`Одна карта ${legendPack.min_ovr}+, которой у вас ещё нет. Только за кристаллы, у вас: ${legendPack.balance_crystals}.`}
          limit={legendPack.left > 0 ? 'Один раз в неделю' : 'На этой неделе уже открыт'}
          disabled={busy || legendPack.left <= 0 || legendPack.balance_crystals < legendPack.crystals} onOpen={() => setOpeningLegend(true)}
          ariaLabel={`Открыть ${legendPack.name} за ${legendPack.crystals} кристаллов`}
          cta={legendPack.left <= 0
            ? <>Новый пак {new Date(`${legendPack.next_on}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}</>
            : legendPack.balance_crystals < legendPack.crystals
              ? <>Не хватает {legendPack.crystals - legendPack.balance_crystals} <Gem size={15} aria-hidden="true" /></>
              : <>Открыть за {legendPack.crystals} <Gem size={15} aria-hidden="true" /></>} />
      )}
      {openingLegend && legendPack && (
        <PackOpening packId={legendPack.id} packName={legendPack.name} premium tone="legend" cards={legendPack.cards}
          onResult={() => { void loadLegendPack(); void refresh(); }} onClose={() => { setOpeningLegend(false); void loadLegendPack(); void refresh(); }} />
      )}
      {openingStarter && starterPack && (
        <PackOpening packId={starterPack.id} packName={starterPack.name} premium={false} tone="starter" cards={starterPack.cards} price={starterPack.price}
          onResult={() => { void loadStarterPack(); void refresh(); }} onClose={() => { setOpeningStarter(false); void loadStarterPack(); void refresh(); }} />
      )}

      {view === 'store' && page === 'packs' && <div className="hk-section"><PacksBlock onChanged={() => void refresh()} /></div>}

      {view === 'store' && page === 'perks' && <PerkShop onChanged={() => { void loadState(); onChanged?.(); }} />}

      {catalogue && <section className="hk-section" aria-label="Каталог игроков">
        <h2 className="hk-h2">Каталог игроков</h2>
        <p className="hk-meta">Выбирайте игрока по рейтингу и характеристикам. Суперзвёзды 95+ — от 80 000 ₳ или от 3 кристаллов. Вы платите одной валютой.</p>
        <div className="hk-catalog-wallet" aria-label="Баланс для покупки игроков"><span>{money(coins)} ₳</span><span><XpGem size={20} /><small>Кристаллы:</small> {crystals == null ? '…' : crystals}</span></div>
        <div className="hk-collection-tools" style={{ marginTop: 10 }}>
          <input className="hk-search" type="search" placeholder="Найти игрока по имени" value={query}
            onChange={e => setQuery(e.target.value)} aria-label="Поиск игрока" />
          <CatalogFilterBar value={filters} total={total} onChange={setFilters} />
          <div className="hk-choices" role="group" aria-label="Позиция">
            {FILTERS.map(f => (
              <button key={f} type="button" className="hk-choice" aria-pressed={position === f}
                onClick={() => setPosition(f)}>{f === 'Все' ? 'Все' : POSITION_LABEL[f]}</button>
            ))}
          </div>
        </div>

        <p className="hk-meta" style={{ marginTop: 10 }}>Найдено: {money(total)}</p>
        <div className="hk-grid hm8-grid" style={{ marginTop: 10 }}>
          {players.map(p => (
            <PlayerCard key={p.id} p={p} onOpen={() => setCard(p)}
              footer={p.owned ? 'У вас' : p.price == null ? 'Нет рейтинга' : <span className="hk-card-prices"><span>{money(p.price)} ₳</span>{p.price_crystals != null && <span className="hk-card-crystals"><small>или</small> {p.price_crystals}<XpGem size={16} /></span>}</span>} />
          ))}
        </div>
        {players.length < total && (
          <button className="hk-btn line wide" style={{ marginTop: 14 }} disabled={busy} onClick={() => void loadPlayers(true)}>
            Показать ещё ({total - players.length})
          </button>
        )}

        {isAdmin && (
          <div className="hk-block" style={{ marginTop: 18 }} aria-label="Только для администратора">
            <h3 className="hk-h3">Только для администратора</h3>
            <p className="hk-meta">{total === 0
              ? 'База игроков пуста. Загрузите файл игроков НХЛ: 802 игрока, 32 клуба.'
              : 'Обновление заменит фото, логотипы и данные игроков из файла. Состав и прокачка не сбрасываются.'}</p>
            <button className="hk-btn wide" style={{ marginTop: 10 }} disabled={busy} onClick={() => void importPlayers()}>
              {busy ? 'Загрузка…' : total === 0 ? 'Загрузить игроков НХЛ' : 'Обновить базу игроков НХЛ'}
            </button>
            {importMsg && <p className="hk-meta" style={{ marginTop: 8 }}>{importMsg}</p>}
          </div>
        )}

      </section>}

      {view === 'market' && <HockeyMarket owned={notInSquad} coins={coins} onChanged={() => void refresh()} />}

      {current && (
        <PlayerDialog
          player={current} coins={coins} crystals={crystals} onRefreshCrystals={() => void loadCrystals()} busy={busy} error={error} squadSlot={null} counts={{ G: 0, D: 0, F: 0, RES: 0 }}
          level={null} maxLevel={0} onBuy={currency => buy(current, currency)} onClose={() => setCard(null)}
        />
      )}
    </>
  );
}

// «9 из 10» for a share that is a whole number of tenths, otherwise «12 %».
const shareWords = (x: number) => (Math.abs(x * 10 - Math.round(x * 10)) < 1e-6 ? `${Math.round(x * 10)} из 10` : `${Math.round(x * 100)} %`);

// The starter and the legendary pack in the store (round 8): the same foil pack as the regular packs, in its own
// colours, tilting gently under slow light rays, with how many are left and one clear button with the price.
function PackOffer({ tone, name, cards, text, limit, cta, disabled, onOpen, ariaLabel }: {
  tone: PackTone; name: string; cards: number; text: string; limit: string; cta: ReactNode;
  disabled: boolean; onOpen: () => void; ariaLabel: string;
}) {
  return (
    <section className={`hm8-offer tone-${tone}`} aria-label={name}>
      <svg className="hm8-offer-rays" viewBox="0 0 220 220" aria-hidden="true">
        {[0, 45, 90, 135, 180, 225, 270, 315].map(a => <path key={a} d="M110 110 L104 0 L116 0 Z" transform={`rotate(${a} 110 110)`} />)}
      </svg>
      <div className="hm8-offer-pack" aria-hidden="true">
        <span className={`po-pack mini tone-${tone}`}><PackFace name={name} premium={false} cards={cards} tone={tone} /></span>
      </div>
      <div className="hm8-offer-body">
        <h3>{name}</h3>
        <p>{text}</p>
        <span className="hm8-offer-limit">{limit}</span>
        <button type="button" className="hm8-offer-btn" disabled={disabled} onClick={onOpen} aria-label={disabled ? undefined : ariaLabel}>{cta}</button>
      </div>
    </section>
  );
}
