// «Магазин» of a builder: tabs of the categories (the locker room: Шкафы / Мебель / Техника / Свет / Стены / Декор / Пол;
// the house: Мебель / Кухня / Ванная / Техника / Игры / Свет / Декор / Пол); a row is the thing's name, size, where it
// goes, its colours, its comfort and the price. Picking a thing puts its ghost into the room (nothing is charged until
// «Поставить»); a floor finish is laid over the whole room at once. In a house room (`space` 'house:<room>') the shop
// shows what suits the room first: «Для комнаты» filters by the thing's rooms, «Всё» lists every house thing.
import { Check, Gem, Lock } from 'lucide-react';
import type { BuilderState, LockerItem } from '../../api/client';
import { BuilderSheet, canPay, comfortText, houseRoomOf, MiniSwatches, PLACE_WORD, priceText, spaceRoom } from './builderUi';
import LockerItemIllustration from './LockerItemIllustration';
import './room-catalog.css';

type Props = {
  state: BuilderState;
  /** 'locker' (default) or 'house:<room>' */
  space?: string;
  category: string;
  onCategory: (id: string) => void;
  /** house rooms: only the things that suit this room (true) or all of them */
  roomOnly?: boolean;
  onRoomOnly?: (on: boolean) => void;
  onPick: (item: LockerItem) => void;
  onFloor: (item: LockerItem) => void;
  onClose: () => void;
  busy: boolean;
};

export default function ShopSheet({ state, space = 'locker', category, onCategory, roomOnly = true, onRoomOnly, onPick, onFloor, onClose, busy }: Props) {
  const room = houseRoomOf(space);
  const here = spaceRoom(state, space);
  const suits = (i: LockerItem) => !room || !roomOnly || !i.rooms || i.rooms.includes(room as never);
  const pool = state.catalog.filter(suits);
  const cats = room ? state.categories.filter(c => pool.some(i => i.category === c.id)) : state.categories;
  const cat = cats.some(c => c.id === category) ? category : cats[0]?.id ?? category;
  const rows = pool.filter(i => i.category === cat);
  return (
    <BuilderSheet title="Магазин" sub={room ? `${here.name}: выберите вещь — она появится в комнате` : 'Примерка бесплатна. Оплата — после «Поставить».'}
      onClose={onClose} tall label={room ? 'Магазин дома' : 'Магазин раздевалки'} top={
      <>
        {room && onRoomOnly && (
          <div className="lkb-seg" role="radiogroup" aria-label="Что показать">
            <button type="button" role="radio" aria-checked={roomOnly} onClick={() => onRoomOnly(true)}>Для комнаты «{here.name}»</button>
            <button type="button" role="radio" aria-checked={!roomOnly} onClick={() => onRoomOnly(false)}>Всё для дома</button>
          </div>
        )}
        <div className="lkb-tabs" role="tablist" aria-label="Разделы магазина">
          {cats.map(c => (
            <button key={c.id} type="button" role="tab" aria-selected={cat === c.id} onClick={() => onCategory(c.id)}>{c.title}</button>
          ))}
        </div>
      </>
    }>
      <ul className="lkb-rows lkb-shop-catalog" role="list">
        {rows.map(i => {
          const pay = canPay(state, i);
          if (i.place === 'finish') {
            const down = here.floor_item === i.id;
            return (
              <li key={i.id} className={`lkb-row${down ? ' on' : ''}`}>
                <span className={`lkb-row-icon lkb-floor-sample lkb-floor-art ${i.id}`} aria-hidden="true" />
                <span className="lkb-row-copy">
                  <strong>{i.name}</strong>
                  <small>{room ? 'На пол этой комнаты' : 'На весь пол'} · {i.owned ? 'куплено' : room ? 'потом — в любую комнату' : 'останется у вас'}</small>
                </span>
                {down ? <span className="lkb-chip ok"><Check size={14} aria-hidden="true" /> Лежит</span>
                  : (
                    <button type="button" className={`lkb-btn ${i.owned ? 'ghost' : i.crystals ? 'crystal' : 'primary'}`} disabled={busy || (!i.owned && !pay)}
                      onClick={() => onFloor(i)} aria-label={i.owned ? `Постелить «${i.name}»` : `Купить и постелить «${i.name}» за ${priceText(i)}`}>
                      {i.owned ? 'Постелить' : <>{!pay && <Lock size={13} aria-hidden="true" />}{i.crystals > 0 && <Gem size={13} aria-hidden="true" />}{priceText(i)}</>}
                    </button>
                  )}
              </li>
            );
          }
          return (
            <li key={i.id} className="lkb-row">
              <button type="button" className="lkb-row-main" disabled={busy} onClick={() => onPick(i)} aria-label={`${i.name}: поставить в комнату, ${priceText(i)}`}>
                <span className="lkb-row-icon lkb-product-picture" aria-hidden="true"><LockerItemIllustration id={i.id} category={i.category} /></span>
                <span className="lkb-row-copy">
                  <strong>{i.name}{i.new && <em className="lkb-new">новое</em>}</strong>
                  <small>
                    <span className="lkb-num">{i.w}×{i.d}</span> · {i.flat ? 'ковёр, под мебель' : PLACE_WORD[i.place]}
                    {i.colorable && <> · <MiniSwatches colors={state.colors} /></>}
                  </small>
                  <small className="lkb-row-meta">
                    <span className="lkb-comfort">{comfortText(i)}</span>
                    {i.count > 0 && <span className="lkb-owned">у вас {i.count}</span>}
                    {room && !roomOnly && i.rooms && !i.rooms.includes(room as never) && <span className="lkb-owned">для другой комнаты</span>}
                  </small>
                </span>
                <span className={`lkb-price${i.crystals ? ' crystal' : ''}${pay ? '' : ' short'}`}>
                  <span className="lkb-price-action">Примерить</span>
                  <span>{!pay && <Lock size={12} aria-hidden="true" />}{i.crystals > 0 && <Gem size={12} aria-hidden="true" />}{priceText(i)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </BuilderSheet>
  );
}
