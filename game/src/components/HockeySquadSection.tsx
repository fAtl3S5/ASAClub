import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { hockeyApi, type HockeyPlayer, type HockeySquad, type SquadSlot } from '../api/hockey';
import { cardTier } from './cardTier';
import { GhostSlot, SLOT_NEED, buildLineup, countsOf, displayName, fitsPlace, lastName, missingText, placeTitle, type NavigateFn } from './HockeyUi';
import { PlayerCard } from './PlayerCard';
import { FacePhoto, LineupBoard, RinkBoard, spotTitle } from './HockeyLineup';
import { PlacePicker } from './HockeyPlacePicker';
import { PlayerDialog } from './HockeyPlayerDialog';
import { rosterApi, type RosterMode, type RosterView } from '../api/hockeyRoster';
import { ModeChoice, RosterPanel } from './HockeyRosterPanel';
import { CardMarks } from './HockeyRosterMarks';
import { emitStoryProgress } from '../story/events';
import '../hm7-play.css';

// Average rating of some places, or a dash.
const avg = (list: { player: HockeyPlayer }[]) => {
  const r = list.map(s => s.player.ovr).filter((v): v is number => typeof v === 'number');
  return r.length ? Math.round(r.reduce((a, b) => a + b, 0) / r.length) : '—';
};

// The lineup: four forward lines, three defence pairs, two goalies on the ice, then the reserve.
export default function HockeySquadSection({ onChanged, onNavigate }: {
  onChanged?: () => void; onNavigate?: NavigateFn;
}) {
  const [squad, setSquad] = useState<HockeySquad | null>(null);
  const [card, setCard] = useState<HockeyPlayer | null>(null);
  const [picker, setPicker] = useState<SquadSlot | null>(null);   // the place being filled from the bottom sheet (list view, reserve)
  const [sel, setSel] = useState<SquadSlot | null>(null);         // the place picked on the rink
  const [landed, setLanded] = useState<SquadSlot | null>(null);   // the place a player has just been put on
  const [view, setViewState] = useState<'rink' | 'list'>(() => { try { return localStorage.getItem('hk-squad-view') === 'list' ? 'list' : 'rink'; } catch { return 'rink'; } });
  const setView = (v: 'rink' | 'list') => { setViewState(v); try { localStorage.setItem('hk-squad-view', v); } catch { /* fine */ } };
  const [owned, setOwned] = useState<HockeyPlayer[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [roster, setRoster] = useState<(RosterView & { mode_chosen?: boolean }) | null>(null);   // freshness, form, injuries, contracts, the mode
  const [note, setNote] = useState('');

  const loadRoster = async () => {
    try { setRoster(await rosterApi.get()); } catch { /* the squad still works without the marks */ }
  };
  const load = async () => {
    try { setSquad(await hockeyApi.squad()); setError(''); }
    catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { void load(); void loadOwned(); void loadRoster(); }, []);
  const statusOf = useMemo(() => Object.fromEntries((roster?.players ?? []).map(p => [p.player_id, p])), [roster]);
  const loadOwned = async () => {
    try { setOwned((await hockeyApi.players({ owned: true, limit: 200 })).items); }
    catch (e) { setError((e as Error).message); setOwned([]); }
  };
  const openPlace = (place: SquadSlot) => { setPicker(place); setError(''); if (owned === null) void loadOwned(); };

  const slots = squad?.slots ?? [];
  const counts = useMemo(() => countsOf(slots), [slots]);
  const lineup = useMemo(() => buildLineup(slots), [slots]);
  const valid = !!squad?.valid;
  const slotOf = (id: string): SquadSlot | null => slots.find(s => s.player.id === id)?.slot ?? null;
  const toCollection = (place: string) => onNavigate?.('collection', place);

  const run = async (fn: () => Promise<unknown>) => {
    if (busy) return false;
    setBusy(true); setError('');
    try {
      await fn();
      setCard(null); setPicker(null);
      await Promise.all([load(), loadOwned(), loadRoster()]);
      onChanged?.();
      return true;
    } catch (e) { setError((e as Error).message); return false; }
    finally { setBusy(false); }
  };
  const remove = (p: HockeyPlayer) => run(() => hockeyApi.removeFromSquad(p.id));
  // the club's actions answer with the whole roster again; the squad is read anew because places may have changed
  const club = (fn: () => Promise<RosterView>, done: (r: RosterView) => string) => {
    setNote('');
    void run(async () => { const r = await fn(); setNote(done(r)); });
  };
  // the mode is chosen once, on the first visit, on a sheet of its own; later it is changed only in the settings
  const [modeBusy, setModeBusy] = useState(false);
  const [modeError, setModeError] = useState('');
  const chooseMode = async (m: RosterMode) => {
    setModeBusy(true); setModeError('');
    try { setRoster(await rosterApi.setMode(m)); onChanged?.(); }
    catch (e) { setModeError((e as Error).message || 'Не получилось. Попробуй ещё раз.'); }
    finally { setModeBusy(false); }
  };
  const rotate = (id?: string) => club(() => rosterApi.rotate(id), r => { const n = (r as RosterView & { swapped?: number }).swapped ?? 0; return id ? 'Замена сделана.' : `Ротация сделана: замен ${n}.`; });
  const renew = (ids: string[], length: number) => club(() => rosterApi.renew(ids, length), r => { const x = (r as RosterView & { renewed?: { paid: number; signed: number } }).renewed; return x ? `Контрактов продлено: ${x.signed}. Списано ${x.paid} ₳.` : ''; });
  const openById = (id: string) => { const p = (owned ?? []).find(x => x.id === id) ?? slots.find(s => s.player.id === id)?.player; if (p) setCard(p); };
  const pick = (p: HockeyPlayer) => {
    if (!picker) return;
    const place = picker;
    void run(() => (place === 'RES' ? hockeyApi.addToSquad(p.id, 'RES') : hockeyApi.putOnPlace(p.id, place)))
      .then(ok => { if (ok) emitStoryProgress('squad_placed', { place }); });
  };

  // the rink, tap-tap: the first tap picks a place (yellow border); the second, on another card or on a player of the
  // bench, swaps them. The server swaps two players when both stand on the ice.
  const selPlayer = sel ? lineup.byPlace[sel] ?? null : null;
  const landOn = (place: SquadSlot) => { setSel(null); setLanded(place); window.setTimeout(() => setLanded(cur => (cur === place ? null : cur)), 700); };
  const tapPlace = (raw: string) => {
    const place = raw as SquadSlot;
    setError('');
    if (!sel) { setSel(place); return; }
    if (sel === place) { setSel(null); return; }
    const from = sel, mover = lineup.byPlace[from], other = lineup.byPlace[place];
    if (!mover && !other) { setSel(place); return; }
    // an empty place was picked first: the tapped player moves there; otherwise the picked player goes to the tapped place
    const [who, where] = mover ? [mover, place] : [other!, from];
    if (!fitsPlace(where, who.position)) { setError(`${lastName(displayName(who))} не может играть на этом месте: ${spotTitle(where)}.`); setSel(place); return; }
    if (mover && other && !fitsPlace(from, other.position)) { setError(`${lastName(displayName(other))} не может играть на этом месте: ${spotTitle(from)}.`); setSel(place); return; }
    void run(() => hockeyApi.putOnPlace(who.id, where)).then(ok => {
      if (ok) {
        landOn(where);
        emitStoryProgress('squad_placed', { place: where });
      }
    });
  };
  const tapBench = (p: HockeyPlayer) => {
    if (!sel) { setCard(p); return; }
    const place = sel;
    void run(() => hockeyApi.putOnPlace(p.id, place)).then(ok => {
      if (ok) {
        landOn(place);
        emitStoryProgress('squad_placed', { place });
      }
    });
  };
  // the bench: everyone who is not on the ice; with a place picked, those who fit it come first and are lit
  const bench = useMemo(() => {
    const list = (owned ?? []).filter(p => { const at = slotOf(p.id); return !at || at === 'RES'; }).sort((a, b) => (b.ovr ?? 0) - (a.ovr ?? 0));
    if (!sel) return list.map(p => ({ p, fits: true }));
    return [...list.filter(p => fitsPlace(sel, p.position)).map(p => ({ p, fits: true })), ...list.filter(p => !fitsPlace(sel, p.position)).map(p => ({ p, fits: false }))];
  }, [owned, sel, slots]);  // eslint-disable-line react-hooks/exhaustive-deps
  const whereText = (id: string) => { const at = slotOf(id); return !at ? 'свободен' : at === 'RES' ? 'в резерве' : placeTitle(at).toLowerCase(); };
  const askMode = !!roster && roster.mode_chosen === false;

  return (
    <div className="p7s">
      {askMode && createPortal(<ModeChoice current={null} first busy={modeBusy} error={modeError} onPick={m => void chooseMode(m)} onClose={() => onNavigate?.('play')} />, document.body)}
      <div className="p7s-head">
        <h2>Состав</h2>
        <span className="p7s-ovr" aria-label={`Сила состава ${avg(slots.filter(s => s.slot !== 'RES'))}`}><small>ОБЩ</small><b className="hk-num">{avg(slots.filter(s => s.slot !== 'RES'))}</b></span>
      </div>

      {view === 'rink' && (
        <>
          <RinkBoard lineup={lineup} status={statusOf} selected={sel} placed={landed} onSelect={tapPlace} />
          <div className="p7s-hint" role="status">
            <b>{!sel ? 'Нажми на игрока, чтобы заменить' : selPlayer ? `${lastName(displayName(selPlayer))}: выбери, с кем поменять` : `Место свободно: выбери игрока из запаса`}</b>
            <span>Запас: {bench.length}</span>
          </div>
          {sel && (
            <div className="p7s-acts">
              <button type="button" disabled={!selPlayer} onClick={() => selPlayer && setCard(selPlayer)}>Карточка</button>
              <button type="button" disabled={!selPlayer || busy} onClick={() => { if (selPlayer) void remove(selPlayer).then(ok => { if (ok) setSel(null); }); }}>Убрать в запас</button>
              <button type="button" onClick={() => { setSel(null); setError(''); }}>Отмена</button>
            </div>
          )}
          {error && !picker && <p className="hk-error" role="alert">{error}</p>}
          {owned === null
            ? <p className="p7-dim">Загружаем игроков…</p>
            : owned.length === 0
              ? <p className="p7-dim">В коллекции пока нет игроков. Возьми стартовый набор в магазине.</p>
              : bench.length === 0
                ? <p className="p7-dim">Все твои игроки уже на льду. Новых можно получить в паках.</p>
                : (
                  <ul className="p7s-bench" aria-label="Запас">
                    {bench.map(({ p, fits }) => { const st = statusOf[p.id]; return (
                      <li key={p.id}>
                        <button type="button" className={`p7s-chip ${cardTier(p.ovr ?? 0).className}${sel && fits ? ' fits' : ''}${sel && !fits ? ' dim' : ''}`} disabled={busy || (!!sel && !fits)} onClick={() => tapBench(p)}
                          aria-label={sel
                            ? fits ? `Поставить: ${displayName(p)}, рейтинг ${p.ovr ?? 'не задан'}, ${whereText(p.id)}${st ? `, ${st.note ?? `свежесть ${st.condition}`}` : ''}` : `${displayName(p)} не подходит на это место`
                            : `Карточка: ${displayName(p)}, рейтинг ${p.ovr ?? 'не задан'}, ${whereText(p.id)}${st ? `, ${st.note ?? `свежесть ${st.condition}`}` : ''}`}>
                          <FacePhoto p={p} st={st} />
                          <span className="p7s-name">{lastName(displayName(p))}</span>
                        </button>
                      </li>
                    ); })}
                  </ul>
                )}
        </>
      )}

      <p className={`p7s-state${valid ? ' ok' : ''}`} role="status">{valid ? 'Состав собран: можно играть.' : `Не хватает ${missingText(counts)}.`}</p>
      <div className="p7s-foot">
        <button type="button" className="p7-quiet" onClick={() => { setView(view === 'rink' ? 'list' : 'rink'); setSel(null); }}>{view === 'rink' ? 'Весь состав списком' : 'Показать на льду'}</button>
        <button type="button" className="p7-quiet" onClick={() => toCollection(sel ?? '')}>Вся коллекция</button>
      </div>

      {view === 'list' && (
        <>
          {error && !picker && <p className="hk-error" role="alert">{error}</p>}
          <LineupBoard lineup={lineup} status={statusOf} onOpen={(_, place) => openPlace(place as SquadSlot)} onEmpty={place => openPlace(place as SquadSlot)} />
          <section className="hk-section" aria-label="Резерв">
            <h3 className="hk-h3">Резерв: {counts.RES} из {SLOT_NEED.RES}</h3>
            <div className="hk-reserve-grid">
              {lineup.reserve.map(p => <span key={p.id} className="hm6r-cell"><PlayerCard p={p} size="xs" onOpen={() => setCard(p)} /><CardMarks st={statusOf[p.id]} /></span>)}
              {Array.from({ length: Math.max(0, SLOT_NEED.RES - lineup.reserve.length) }, (_, i) => (
                <GhostSlot key={`res-${i}`} label="Запасной" onClick={() => openPlace('RES')} />
              ))}
            </div>
          </section>
        </>
      )}

      {note && <p className="hk-status ok hm6r-done" role="status">{note}</p>}
      {roster && <RosterPanel roster={roster} busy={busy} onRotate={() => rotate()} onReplace={id => rotate(id)} onRenew={renew} onCard={openById} />}

      {picker && (
        <PlacePicker
          place={picker} current={picker === 'RES' ? null : lineup.byPlace[picker] ?? null} owned={owned} placeOf={slotOf}
          busy={busy} error={error} onPick={pick} onRemove={p => void remove(p)} onCard={setCard}
          onCollection={() => { setPicker(null); toCollection(picker); }} onClose={() => { setPicker(null); setError(''); }}
        />
      )}

      {card && (
        <PlayerDialog
          player={{ ...card, owned: true }} coins={0} busy={busy} squadSlot={slotOf(card.id)} counts={counts}
          level={null} maxLevel={0} onRemove={() => { void remove(card); }} onClose={() => setCard(null)}
          roster={statusOf[card.id]} rosterCoins={roster?.coins}
          onRenew={roster?.next_mode === 'real' ? length => renew([card.id], length) : undefined}
          onReplace={roster?.rotation.some(s => s.out.player_id === card.id) || (statusOf[card.id] && !statusOf[card.id].available && slotOf(card.id) && slotOf(card.id) !== 'RES') ? () => rotate(card.id) : undefined}
        />
      )}
    </div>
  );
}
