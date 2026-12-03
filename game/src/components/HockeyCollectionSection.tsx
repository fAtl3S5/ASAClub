import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useSearchParams } from 'react-router-dom';
import { clubApi, hockeyApi, matchApi, type HockeyPlayer, type SquadSlot } from '../api/hockey';
import { SLOT_NEED, countsOf, displayName, placeTitle, squadStatus, type NavigateFn } from './HockeyUi';
import { PlayerCard } from './PlayerCard';
import { PlayerDialog } from './HockeyPlayerDialog';
import { rosterApi, type RosterPlayer } from '../api/hockeyRoster';
import { CondBar, FormArrow, OutIcon, shortStatus } from './HockeyRosterMarks';

const OWNED_PAGE = 200;
// cards are put on the page in steps of 36: the next step comes when the end of the grid nears the screen
const STEP = 36;
// Filter groups by position. Forwards are C, LW and RW.
const GROUPS: { key: string; label: string; test: (pos: string) => boolean }[] = [
  { key: 'all', label: 'Все', test: () => true },
  { key: 'F', label: 'Нападающие', test: pos => pos !== 'D' && pos !== 'G' },
  { key: 'D', label: 'Защитники', test: pos => pos === 'D' },
  { key: 'G', label: 'Вратари', test: pos => pos === 'G' },
];

// Everything the player owns, with the place each card has in the squad and its upgrade level.
// Opened from an empty place in the lineup (?place=F5), it picks a player for that place.
export default function HockeyCollectionSection({ onChanged, onNavigate }: {
  onChanged?: () => void; onNavigate?: NavigateFn;
}) {
  const [search, setSearch] = useSearchParams();
  const target = search.get('place');
  const clearTarget = () => setSearch(prev => { const next = new URLSearchParams(prev); next.delete('place'); return next; });
  const [owned, setOwned] = useState<HockeyPlayer[]>([]);
  const [ownedTotal, setOwnedTotal] = useState(0);
  const [slots, setSlots] = useState<{ slot: SquadSlot; player: HockeyPlayer }[]>([]);
  const [levels, setLevels] = useState<Record<string, number>>({});
  const [maxLevel, setMaxLevel] = useState(10);
  const [coins, setCoins] = useState(0);
  const [group, setGroup] = useState('all');
  const [query, setQuery] = useState('');
  const [card, setCard] = useState<HockeyPlayer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [status, setStatus] = useState<Record<string, RosterPlayer>>({});   // freshness, form and who cannot play

  const load = async () => {
    try {
      const [list, sq, lv, st] = await Promise.all([
        hockeyApi.players({ owned: true, limit: OWNED_PAGE }), hockeyApi.squad(), clubApi.levels(), matchApi.state(),
      ]);
      setOwned(list.items); setOwnedTotal(list.total); setSlots(sq.slots);
      setLevels(Object.fromEntries(lv.items.map(i => [i.player_id, i.level]))); setMaxLevel(lv.max_level);
      setCoins(st.coins); setError('');
      void rosterApi.get().then(r => setStatus(Object.fromEntries(r.players.map(x => [x.player_id, x])))).catch(() => { /* cards show without marks */ });
    } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { void load(); }, []);

  const slotOf = useSlotLookup(slots);
  const [limit, setLimit] = useState(STEP);
  useEffect(() => { setLimit(STEP); }, [group, query]);
  const more = useRef<HTMLDivElement>(null);
  const counts = useMemo(() => countsOf(slots), [slots]);
  const filtered = useMemo(() => {
    const g = GROUPS.find(x => x.key === group) ?? GROUPS[0];
    const q = query.trim().toLowerCase();
    return owned
      .filter(p => g.test(p.position))
      .filter(p => !q || displayName(p).toLowerCase().includes(q) || p.latin_name.toLowerCase().includes(q))
      .sort((a, b) => (b.ovr ?? 0) - (a.ovr ?? 0));
  }, [owned, group, query]);

  // one action at a time; afterwards the collection, the lineup and the hub all refresh
  const act = async (fn: () => Promise<string | void>) => {
    if (busy) return;
    setBusy(true); setError(''); setMsg('');
    try {
      const text = await fn();
      if (text) setMsg(text);
      await load();
      onChanged?.();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  const addToSquad = (p: HockeyPlayer, slot: SquadSlot) => {
    void act(async () => {
      const r = await hockeyApi.addToSquad(p.id, slot);
      setCard(null);
      if (target) clearTarget();
      return r.slot === 'RES' ? `${displayName(p)} в резерве.` : `${displayName(p)}: ${placeTitle(r.slot)}.`;
    });
  };
  const removeFromSquad = (p: HockeyPlayer) => {
    void act(async () => { await hockeyApi.removeFromSquad(p.id); setCard(null); return `${displayName(p)} убран из состава.`; });
  };
  const upgrade = (p: HockeyPlayer) => {
    void act(async () => {
      const r = await clubApi.upgrade(p.id);
      return `${displayName(p)}: уровень ${r.level}. Списано ${r.cost} ₳.`;
    });
  };

  const current = card ? owned.find(p => p.id === card.id) ?? card : null;
  const cardSlot = current ? slotOf(current.id) : null;

  return (
    <>
      <div className="hk-squad-head">
        <h2 className="hk-h2">Коллекция</h2>
        <span className="hk-meta">{ownedTotal} игроков</span>
      </div>
      <p className="hk-meta">В составе {counts.F + counts.D + counts.G} из 20 · в резерве {counts.RES} из {SLOT_NEED.RES}</p>
      {target && (
        <p className="hk-status ok" role="status">
          Выберите игрока на место: {placeTitle(target)}.{' '}
          <button type="button" className="hk-btn line" onClick={clearTarget}>Отмена</button>
        </p>
      )}

      <div className="hk-collection-tools">
        <input className="hk-search" type="search" placeholder="Найти игрока по имени" value={query}
          onChange={e => setQuery(e.target.value)} aria-label="Поиск по коллекции" />
        <div className="hk-choices" role="group" aria-label="Позиция">
          {GROUPS.map(g => (
            <button key={g.key} type="button" className="hk-choice" aria-pressed={group === g.key}
              onClick={() => setGroup(g.key)}>{g.label}</button>
          ))}
        </div>
      </div>

      {error && <p className="hk-error" role="alert">{error}</p>}
      {msg && <p className="hk-status ok" role="status">{msg}</p>}

      {owned.length === 0 ? (
        <div className="hk-empty-block">
          <p className="hk-empty">В коллекции пока пусто. Получите стартовый набор или купите игрока в магазине.</p>
          {onNavigate && <button className="hk-btn primary wide" onClick={() => onNavigate('shop')}>Открыть магазин</button>}
        </div>
      ) : filtered.length === 0 ? (
        <p className="hk-empty">Ни одного игрока в этой группе.</p>
      ) : (
        <div className="hk-grid hm8-grid" style={{ marginTop: 12 }}>
          {filtered.slice(0, limit).map(p => {
            const s = slotOf(p.id);
            return (
              <PlayerCard key={p.id} p={p} onOpen={() => setCard(p)} level={levels[p.id] ?? 0}
                footer={status[p.id]
                  ? <span className={`hm6r-foot-mark${status[p.id].available ? '' : ' out'}`}>
                      {!status[p.id].available && status[p.id].unavailable && <OutIcon why={status[p.id].unavailable!} size={11} />}
                      <span>{shortStatus(status[p.id]) ?? squadStatus(s)}</span>
                      <CondBar value={status[p.id].condition} /><FormArrow arrow={status[p.id].form_arrow} size={11} />
                    </span>
                  : squadStatus(s)} />
            );
          })}
        </div>
      )}
      {filtered.length > limit && <MoreOnScroll target={more} onMore={() => setLimit(l => l + STEP)} />}
      {ownedTotal > owned.length && (
        <p className="hk-meta" style={{ marginTop: 10 }}>Показаны первые {owned.length} из {ownedTotal}.</p>
      )}

      {current && (
        <PlayerDialog
          player={current} coins={coins} busy={busy} squadSlot={cardSlot} counts={counts}
          place={target} level={levels[current.id] ?? 0} maxLevel={maxLevel}
          onAdd={slot => addToSquad(current, slot)}
          onRemove={() => removeFromSquad(current)}
          onUpgrade={() => upgrade(current)}
          onPerksChanged={() => void load()}
          onClose={() => setCard(null)}
          roster={status[current.id]}
        />
      )}
    </>
  );
}

// Squad place of a player by id, or null when the player is not in the squad.
function useSlotLookup(slots: { slot: SquadSlot; player: HockeyPlayer }[]) {
  const map = useMemo(() => new Map(slots.map(s => [s.player.id, s.slot])), [slots]);
  return (id: string): SquadSlot | null => map.get(id) ?? null;
}

// An invisible line under the grid: when it comes near the screen, the next cards are added.
function MoreOnScroll({ target, onMore }: { target: RefObject<HTMLDivElement>; onMore: () => void }) {
  useEffect(() => {
    const el = target.current;
    if (!el || typeof IntersectionObserver === 'undefined') { onMore(); return; }
    const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) onMore(); }, { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  });
  return <div ref={target} className="hk-grid-more" aria-hidden="true" style={{ height: 1 }} />;
}
