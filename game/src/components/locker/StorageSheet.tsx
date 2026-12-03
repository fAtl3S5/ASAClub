// «Склад» of a builder: the things bought but not standing in the room. «Поставить» puts the ghost into the room (as
// when buying, but free); «Продать» asks once more. The house has one storage for all its rooms (`space` 'house:<room>'):
// a stored thing shows the room it came from and is put into the room that is open now.
import { useState } from 'react';
import { PackageOpen } from 'lucide-react';
import type { BuilderState, LockerItem } from '../../api/client';
import type { LockerPlaced } from './lockerTypes';
import { BuilderSheet, fmt, isHouseSpace, isHouseState, PLACE_WORD } from './builderUi';
import LockerDialog from './LockerDialog';
import LockerItemIllustration from './LockerItemIllustration';

type Props = {
  state: BuilderState;
  /** 'locker' (default) or 'house:<room>' */
  space?: string;
  busy: boolean;
  refundOf: (row: LockerPlaced) => number;
  onPlace: (row: LockerPlaced) => void;
  onSell: (row: LockerPlaced) => void;
  onShop: () => void;
  onClose: () => void;
};

export default function StorageSheet({ state, space = 'locker', busy, refundOf, onPlace, onSell, onShop, onClose }: Props) {
  const [asking, setAsking] = useState<number | null>(null);
  const house = isHouseSpace(space);
  const stored = state.placed.filter(p => p.cx == null && (house ? isHouseSpace(p.space) : !isHouseSpace(p.space)));
  const item = (id: string) => state.catalog.find(i => i.id === id) as LockerItem | undefined;
  const roomName = (sp?: string) => (isHouseState(state) ? state.rooms.find(r => r.space === sp)?.name : undefined);
  const askingRow = stored.find(row => row.id === asking);
  const askingItem = askingRow ? item(askingRow.item_id) : undefined;
  return (
    <BuilderSheet title={`Склад · ${stored.length}`} sub={house ? 'Общий склад дома: вещь встанет в открытую комнату' : 'Вещи, которые не стоят в комнате, уют не дают'} onClose={onClose} tall={stored.length > 3} label="Склад">
      {stored.length === 0 ? (
        <div className="lkb-empty">
          <PackageOpen size={28} aria-hidden="true" />
          <p>Склад пуст. Всё купленное стоит {house ? 'в комнатах' : 'в комнате'}.</p>
          <button type="button" className="lkb-btn primary" onClick={onShop}>В магазин</button>
        </div>
      ) : (
        <ul className="lkb-rows" role="list">
          {stored.map(r => {
            const it = item(r.item_id);
            if (!it) return null;
            return (
              <li key={r.id} className="lkb-row stack">
                <span className="lkb-row-icon" aria-hidden="true"><LockerItemIllustration id={it.id} category={it.category} /></span>
                <span className="lkb-row-copy">
                  <strong>{it.name}</strong>
                  <small><span className="lkb-num">{it.w}×{it.d}</span> · {PLACE_WORD[it.place]} · уровень {r.level}{house && roomName(r.space) ? ` · из комнаты «${roomName(r.space)}»` : ''}</small>
                  <small className="lkb-row-meta"><span className="lkb-comfort">Уют +{it.comfort * r.level}</span></small>
                </span>
                <span className="lkb-row-act">
                    <button type="button" className="lkb-btn ghost" disabled={busy} onClick={() => setAsking(r.id)}>Продать</button>
                    <button type="button" className="lkb-btn primary" disabled={busy} onClick={() => onPlace(r)}>Поставить</button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {askingRow && askingItem && <LockerDialog title="Продать со склада?" onClose={() => setAsking(null)} footer={
        <div className="lk-dialog-confirm-actions">
          <button type="button" className="lkb-btn ghost" onClick={() => setAsking(null)}>Отмена</button>
          <button type="button" className="lkb-btn danger" disabled={busy} onClick={() => { setAsking(null); onSell(askingRow); }}
            aria-label={`Продать «${askingItem.name}» за ${fmt(refundOf(askingRow))} ₳`}>Продать · {fmt(refundOf(askingRow))} ₳</button>
        </div>
      }>
        <p>{askingRow.gift ? `Убрать «${askingItem.name}» насовсем? Это подарок клуба: монеты за него не вернутся.`
          : `Продать «${askingItem.name}» за ${fmt(refundOf(askingRow))} ₳?${askingItem.crystals ? ' Кристаллы не возвращаются.' : ''}`}</p>
      </LockerDialog>}
    </BuilderSheet>
  );
}
