// «Комната» of a builder. The locker room (round 7: one topic at a time, picked by the tabs on top): the size (12×8 → 14×9 →
// 16×10 → 18×11 for coins, the 20×12 hall for crystals; only grows), the style, the walls (finish and paint), the floor, the
// ceiling, the light, and the comfort ladder (40 / 90 / 160 → +1 / +2 / +3 energy per hour for the team). A house room
// (`space` 'house:<room>'): the house's comfort ladder (every 30 = +1 comfort for the club town, up to +5), the rooms and
// their comfort, the walls' colour and the floor of the room that is open.
import { useState } from 'react';
import { Check, Gem, Lock, Zap } from 'lucide-react';
import type { BuilderState, HouseRoomId, HouseState, LockerItem, LockerLook, LockerLookSlot, LockerRoomKind, LockerState } from '../../api/client';
import { BuilderSheet, canPay, fmt, isHouseSpace, isHouseState, priceText, Swatches } from './builderUi';
import './room-catalog.css';

export type RoomTopic = 'size' | 'style' | 'walls' | 'floor' | 'ceiling' | 'light' | 'comfort';
const TOPICS: { id: RoomTopic; name: string }[] = [
  { id: 'size', name: 'Размер' }, { id: 'style', name: 'Стиль' }, { id: 'walls', name: 'Стены' }, { id: 'floor', name: 'Пол' },
  { id: 'ceiling', name: 'Потолок' }, { id: 'light', name: 'Свет' }, { id: 'comfort', name: 'Уют' },
];

type Props = {
  state: BuilderState;
  /** 'locker' (default) or 'house:<room>' */
  space?: string;
  busy: boolean;
  onClose: () => void;
  /** the level the button shows: the server refuses a second tap of the same button */
  onSize?: (toLevel: number) => void;
  /** round 7: a wall finish, a ceiling or a light ('' = the style's own); bought first when not owned */
  onLook?: (slot: LockerLookSlot, look: LockerLook | null) => void;
  /** the topic the sheet opens on */
  topic?: RoomTopic;
  onStyle?: (kind: LockerRoomKind, price: number) => void;
  onWall: (color: string) => void;
  onFloor: (item: LockerItem | null) => void;
  /** the house: open another room */
  onRoom?: (room: HouseRoomId) => void;
};

/** The house's comfort and what it gives the club: +1 comfort for the town per 30, up to +5. */
export function HouseComfortLadder({ state }: { state: HouseState }) {
  const steps = state.club_comfort_steps;
  const top = Math.max(steps[steps.length - 1]?.comfort ?? 150, state.comfort_total + 5);
  const pct = (v: number) => `${Math.min(100, (v / top) * 100)}%`;
  return (
    <div className="lkb-ladder">
      <div className="lkb-ladder-head">
        <strong>Уют дома <span className="lkb-num">{state.comfort_total}</span></strong>
        <span className={`lkb-chip ${state.club_comfort_bonus ? 'energy' : ''}`}>
          {state.club_comfort_bonus ? `+${state.club_comfort_bonus} к комфорту клуба` : 'пока без бонуса'}</span>
      </div>
      <div className="lkb-ladder-bar" role="meter" aria-valuemin={0} aria-valuemax={top} aria-valuenow={state.comfort_total} aria-label="Уют дома">
        <i style={{ width: pct(state.comfort_total) }} />
        {steps.map(s => <b key={s.comfort} className={state.comfort_total >= s.comfort ? 'on' : ''} style={{ left: pct(s.comfort) }}><span>{s.comfort}</span></b>)}
      </div>
      <p className="lkb-muted">
        {state.club_comfort_next != null ? `До следующего очка: ${state.club_comfort_next - state.comfort_total}. ` : 'Дом даёт максимум. '}
        Каждые 30 уюта во всех комнатах — +1 к комфорту клубного города, как у отеля (до +5). Склад не считается.
      </p>
    </div>
  );
}

function HouseRoomBody({ state, space, busy, onClose, onWall, onFloor, onRoom }: Props & { state: HouseState; space: string }) {
  const room = state.rooms.find(r => r.space === space) ?? state.rooms[0];
  const finishes = state.catalog.filter(i => i.place === 'finish');
  return (
    <BuilderSheet title={`Комната · ${room.name}`} sub={`${room.w}×${room.d} клеток · уют ${room.comfort}`} onClose={onClose} tall label="Комната">
      <HouseComfortLadder state={state} />
      <h4 className="lkb-h4">Комнаты дома</h4>
      <ul className="lkb-house-rooms">
        {state.rooms.map(r => (
          <li key={r.id}>
            <button type="button" className={r.id === room.id ? 'on' : ''} aria-pressed={r.id === room.id} disabled={busy} onClick={() => onRoom?.(r.id)}>
              <strong>{r.name}</strong><small><span className="lkb-num">{r.w}×{r.d}</span> · уют {r.comfort}</small>
            </button>
          </li>
        ))}
      </ul>
      <h4 className="lkb-h4">Цвет стен</h4>
      <Swatches colors={state.colors} value={room.wall_color} onPick={onWall} disabled={busy} label="Цвет стен" />
      <h4 className="lkb-h4">Пол</h4>
      <ul className="lkb-floors">
        <li>
          <button type="button" className={`lkb-floor${room.floor_item === '' ? ' on' : ''}`} disabled={busy || room.floor_item === ''} onClick={() => onFloor(null)}>
            <span className={`lkb-floor-art own house-${room.id}`} aria-hidden="true" /><strong>Свой пол</strong><small>от комнаты</small>
          </button>
        </li>
        {finishes.map(f => {
          const on = room.floor_item === f.id;
          const pay = f.owned || canPay(state, f);
          return (
            <li key={f.id}>
              <button type="button" className={`lkb-floor${on ? ' on' : ''}`} disabled={busy || on || !pay} onClick={() => onFloor(f)}
                aria-label={`${f.name}: ${on ? 'лежит' : f.owned ? 'постелить' : `купить за ${priceText(f)}`}`}>
                <span className={`lkb-floor-art ${f.id}`} aria-hidden="true" />
                <strong>{f.name}</strong><small>{on ? 'Лежит' : f.owned ? 'Куплен' : priceText(f)}</small>
              </button>
            </li>
          );
        })}
      </ul>
    </BuilderSheet>
  );
}

export function ComfortLadder({ state }: { state: LockerState }) {
  const top = Math.max((state.comfort_steps[state.comfort_steps.length - 1]?.comfort ?? 160) + 10, state.comfort + 5);
  const pct = (v: number) => `${Math.min(100, (v / top) * 100)}%`;
  return (
    <div className="lkb-ladder">
      <div className="lkb-ladder-head">
        <strong>Уют раздевалки <span className="lkb-num">{state.comfort}</span></strong>
        <span className={`lkb-chip ${state.regen_bonus ? 'energy' : ''}`}><Zap size={13} aria-hidden="true" />
          {state.regen_bonus ? `+${state.regen_bonus} энергии в час` : 'пока без бонуса'}</span>
      </div>
      <div className="lkb-ladder-bar" role="meter" aria-valuemin={0} aria-valuemax={top} aria-valuenow={state.comfort} aria-label="Уют раздевалки">
        <i style={{ width: pct(state.comfort) }} />
        {state.comfort_steps.map(s => (
          <b key={s.comfort} className={state.comfort >= s.comfort ? 'on' : ''} style={{ left: pct(s.comfort) }}><span>{s.comfort}</span></b>
        ))}
      </div>
      <ol className="lkb-ladder-steps">
        {state.comfort_steps.map(s => (
          <li key={s.comfort} className={state.comfort >= s.comfort ? 'on' : ''}>
            {state.comfort >= s.comfort ? <Check size={13} aria-hidden="true" /> : <span className="lkb-dot" aria-hidden="true" />}
            Уют {s.comfort} — <b>+{s.regen} энергии в час</b> команде
          </li>
        ))}
      </ol>
      <p className="lkb-muted">
        {state.comfort_next != null ? `До следующей ступени: ${state.comfort_next - state.comfort}. ` : 'Все ступени взяты. '}
        Вещи в комнате: {state.comfort_parts.items} (уют × уровень), стиль: {state.comfort_parts.style}, размер: {state.comfort_parts.size}. Склад не считается.
      </p>
    </div>
  );
}

export default function RoomSheet(props: Props) {
  if (isHouseSpace(props.space) && isHouseState(props.state)) return <HouseRoomBody {...props} state={props.state} space={props.space!} />;
  return <LockerRoomBody {...props} state={props.state as LockerState} />;
}

function LockerRoomBody({ state, busy, onClose, onSize, onStyle, onWall, onFloor, onLook, topic }: Props & { state: LockerState }) {
  const room = state.room;
  const [tab, setTab] = useState<RoomTopic>(topic ?? 'size');
  const next = room.sizes.find(s => s.level === room.size_level + 1);
  const nextPrice = next ? { price: next.price, crystals: next.crystals ?? 0 } : null;
  const finishes = state.catalog.filter(i => i.place === 'finish');
  const looksOf = (slot: LockerLookSlot) => (room.looks ?? []).filter(l => l.slot === slot);
  const current: Record<LockerLookSlot, string> = { wall: room.wall_finish ?? '', ceiling: room.ceiling ?? '', light: room.light ?? '' };
  // the tiles of one slot of looks: the style's own first, then every look with its price, «Куплено» or «Сейчас»
  const lookTiles = (slot: LockerLookSlot, own: string, ownNote: string) => (
    <ul className="lkb-floors lk7-looks">
      <li>
        <button type="button" className={`lkb-floor${current[slot] === '' ? ' on' : ''}`} disabled={busy || current[slot] === ''} onClick={() => onLook?.(slot, null)} aria-pressed={current[slot] === ''}>
          <span className={`lkb-floor-art lk7-art own-${slot}`} aria-hidden="true" /><strong>{own}</strong><small>{current[slot] === '' ? 'Сейчас' : ownNote}</small>
        </button>
      </li>
      {looksOf(slot).map(l => {
        const on = current[slot] === l.id;
        const pay = l.owned || canPay(state, l);
        return (
          <li key={l.id}>
            <button type="button" className={`lkb-floor${on ? ' on' : ''}`} disabled={busy || on || !pay} onClick={() => onLook?.(slot, l)} aria-pressed={on} title={l.about}
              aria-label={`${l.name}: ${on ? 'сейчас' : l.owned ? 'выбрать' : `купить за ${priceText(l)}`}. ${l.about}`}>
              <span className={`lkb-floor-art lk7-art ${l.id}`} aria-hidden="true" />
              <strong>{l.name}</strong>
              <small className={!on && !l.owned && l.crystals ? 'lk7-crystal' : undefined}>
                {on ? 'Сейчас' : l.owned ? (l.price || l.crystals ? 'Куплено' : 'Бесплатно') : <>{!pay && <Lock size={11} aria-hidden="true" />}{l.crystals > 0 && <Gem size={11} aria-hidden="true" />}{priceText(l)}</>}
              </small>
            </button>
          </li>
        );
      })}
    </ul>
  );
  return (
    <BuilderSheet title="Комната" sub={`${room.w}×${room.d} клеток · ${room.catalog.find(r => r.id === room.kind)?.name ?? ''}`} onClose={onClose} tall label="Комната" footer={tab === 'size' ? (
      next && nextPrice ? <button type="button" className={`lkb-btn ${nextPrice.crystals ? 'crystal' : 'primary'} wide`} disabled={busy || !canPay(state, nextPrice)} onClick={() => onSize?.(next.level)} data-act="size">
        {!canPay(state, nextPrice) && <Lock size={14} aria-hidden="true" />}Расширить до {next.w}×{next.d} · {nextPrice.crystals ? <><Gem size={14} aria-hidden="true" /> {nextPrice.crystals}</> : `${fmt(next.price)} ₳`}
      </button> : <p className="lkb-max">Самый большой зал: {room.w}×{room.d}</p>
    ) : undefined} top={
      <div className="lkb-tabs lk7-topics" role="tablist" aria-label="Что настроить в комнате">
        {TOPICS.map(t => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} data-topic={t.id} onClick={() => setTab(t.id)}>{t.name}</button>)}
      </div>
    }>
      {tab === 'comfort' && <ComfortLadder state={state} />}

      {tab === 'size' && (<>
        <p className="lk7-lead">Чем больше зал, тем больше шкафчиков и мебели в него встанет. Всё, что уже стоит, остаётся на месте.</p>
        <ol className="lkb-sizes lk7-sizes" aria-label="Размеры комнаты">
          {room.sizes.map(s => (
            <li key={s.level} className={s.level === room.size_level ? 'on' : s.level < room.size_level ? 'done' : ''}>
              <span>{s.name ?? ''}</span>
              <b className="lkb-num">{s.w}×{s.d}</b>
              <small>{s.level < room.size_level ? 'есть' : s.level === room.size_level ? 'сейчас' : s.crystals ? <><Gem size={11} aria-hidden="true" /> {s.crystals}</> : s.price ? `${fmt(s.price)} ₳` : 'бесплатно'}</small>
            </li>
          ))}
        </ol>
        {next && nextPrice && !canPay(state, nextPrice) && (
          <p className="lk7-need">{nextPrice.crystals ? `Не хватает кристаллов: нужно ${nextPrice.crystals}, у вас ${state.crystals}.` : `Не хватает ${fmt(next.price - state.coins)} ₳.`}</p>
        )}
      </>)}

      {tab === 'style' && (
        <ul className="lkb-styles">
          {room.catalog.map(r => {
            const on = r.id === room.kind;
            return (
              <li key={r.id}>
                <button type="button" className={`lkb-style lkb-style-${r.id}${on ? ' on' : ''}`} disabled={busy || on || (!r.owned && state.coins < r.price)}
                  aria-pressed={on} onClick={() => onStyle?.(r.id, r.owned ? 0 : r.price)}
                  aria-label={`${r.name}: ${on ? 'сейчас' : r.owned ? 'выбрать' : `купить за ${fmt(r.price)} ₳`}, уют +${r.comfort}`}>
                  <span className="lkb-style-art" aria-hidden="true" />
                  <strong>{r.name.replace('-70е', '').replace('Про-арена', 'Про')}</strong>
                  <small>{on ? 'Сейчас' : r.owned ? 'Куплен' : `${fmt(r.price)} ₳`}</small>
                  <small className="lkb-comfort">Уют +{r.comfort}</small>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {tab === 'walls' && (<>
        <h4 className="lkb-h4">Отделка стен</h4>
        {lookTiles('wall', 'Как в стиле', 'вернуть')}
        <h4 className="lkb-h4">Краска поверх отделки</h4>
        <Swatches colors={state.colors} value={room.wall_color} onPick={onWall} disabled={busy} label="Цвет стен" />
      </>)}

      {tab === 'ceiling' && (<>
        <p className="lk7-lead">Потолок виден, когда комната показана целиком. Вблизи он убирается, чтобы не мешать.</p>
        {lookTiles('ceiling', 'Открытый', 'убрать')}
      </>)}

      {tab === 'light' && (<>
        <p className="lk7-lead">Свет меняет настроение всей комнаты. Лампы из «Магазина» светят в любом из них.</p>
        {lookTiles('light', 'Обычный', 'вернуть')}
      </>)}

      {tab === 'floor' && (
        <ul className="lkb-floors">
          <li>
            <button type="button" className={`lkb-floor${room.floor_item === '' ? ' on' : ''}`} disabled={busy || room.floor_item === ''} onClick={() => onFloor(null)}>
              <span className="lkb-floor-art own" aria-hidden="true" /><strong>Свой пол</strong><small>от стиля</small>
            </button>
          </li>
          {finishes.map(f => {
            const on = room.floor_item === f.id;
            const pay = f.owned || canPay(state, f);
            return (
              <li key={f.id}>
                <button type="button" className={`lkb-floor${on ? ' on' : ''}`} disabled={busy || on || !pay} onClick={() => onFloor(f)}
                  aria-label={`${f.name}: ${on ? 'лежит' : f.owned ? 'постелить' : `купить за ${priceText(f)}`}`}>
                  <span className={`lkb-floor-art ${f.id}`} aria-hidden="true" />
                  <strong>{f.name}</strong><small>{on ? 'Лежит' : f.owned ? 'Куплен' : priceText(f)}</small>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </BuilderSheet>
  );
}
