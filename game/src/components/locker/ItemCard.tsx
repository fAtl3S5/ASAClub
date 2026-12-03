// The card of a thing standing in a builder's room (tap it in the scene): its colours, level and comfort, the upgrade,
// and Перенести / Повернуть / На склад / Продать. Selling asks once more, with the refund in the question. In the house
// (`space` 'house:<room>') it also says which rooms the thing suits.
import { useState } from 'react';
import { ArrowUpCircle, Gem, Lock, Move, Package, RotateCw, Trash2 } from 'lucide-react';
import type { BuilderState, LockerItem } from '../../api/client';
import type { LockerPlaced } from './lockerTypes';
import { canPay, fmt, isHouseState, PLACE_WORD, priceText, Swatches } from './builderUi';
import LockerDialog from './LockerDialog';
import LockerItemIllustration from './LockerItemIllustration';

type Props = {
  state: BuilderState;
  /** 'locker' (default) or 'house:<room>' */
  space?: string;
  row: LockerPlaced;
  item: LockerItem;
  busy: boolean;
  /** half of the coins paid (price + upgrades); crystals are not refunded */
  refund: number;
  onClose: () => void;
  onMove: () => void;
  onTurn: () => void;
  onStore: () => void;
  onSell: () => void;
  onUpgrade: () => void;
  onColor: (key: string) => void;
};

export default function ItemCard({ state, space, row, item, busy, refund, onClose, onMove, onTurn, onStore, onSell, onUpgrade, onColor }: Props) {
  const [confirm, setConfirm] = useState(false);
  const next = item.upgrades.find(u => u.level === row.level + 1);
  const pay = next ? canPay(state, next) : false;
  const cat = state.categories.find(c => c.id === item.category)?.title ?? '';
  const suits = isHouseState(state) && item.rooms?.length
    ? state.rooms.filter(r => item.rooms!.includes(r.id)).map(r => r.name) : [];
  const here = isHouseState(state) && space ? state.rooms.find(r => r.space === space)?.id : undefined;
  return (
    <LockerDialog title={item.name} subtitle={`${cat} · ${item.w}×${item.d} · ${PLACE_WORD[item.place]}`} onClose={onClose} className="lk-item-card-window" footer={<>
      {next ? (
        <button type="button" className={`lkb-btn ${next.crystals ? 'crystal' : 'primary'} wide`} disabled={busy || !pay} onClick={onUpgrade}
          aria-label={`Улучшить до ${next.level} за ${priceText(next)}${pay ? '' : ': не хватает'}`}>
          {pay ? <ArrowUpCircle size={17} aria-hidden="true" /> : <Lock size={15} aria-hidden="true" />}
          Улучшить до {next.level} · {next.crystals ? <><Gem size={13} aria-hidden="true" />{next.crystals}</> : `${fmt(next.price)} ₳`}
          <small>Уют +{item.comfort * next.level}</small>
        </button>
      ) : <p className="lkb-max">Максимальный уровень</p>}
      <div className="lkb-tools" role="group" aria-label="Перестановка">
        <button type="button" className="lkb-tool" onClick={onMove} disabled={busy}><Move size={19} aria-hidden="true" /><span>Перенести</span></button>
        <button type="button" className="lkb-tool" onClick={onTurn} disabled={busy}
          aria-label={item.place === 'wall' ? 'Повернуть: на другую стену' : 'Повернуть'}><RotateCw size={19} aria-hidden="true" /><span>Повернуть</span></button>
        <button type="button" className="lkb-tool" onClick={onStore} disabled={busy}><Package size={19} aria-hidden="true" /><span>На склад</span></button>
        <button type="button" className="lkb-tool danger" onClick={() => setConfirm(true)} disabled={busy}><Trash2 size={19} aria-hidden="true" /><span>Продать</span></button>
      </div>
    </>}>
      <div className="lkb-sheet-body">
      <div className="lkb-card-stats">
        <span className="lkb-card-icon" aria-hidden="true"><LockerItemIllustration id={item.id} category={item.category} /></span>
        <div className="lkb-level" aria-label={`Уровень ${row.level} из ${item.max_level}`}>
          <span>Уровень {row.level} из {item.max_level}</span>
          <span className="lkb-pips" aria-hidden="true">{Array.from({ length: item.max_level }, (_, k) => <i key={k} className={k < row.level ? 'on' : ''} />)}</span>
        </div>
        <span className="lkb-chip comfort">Уют +{item.comfort * row.level}</span>
      </div>
      {suits.length > 0 && (
        <p className={`lkb-muted${here && !item.rooms!.includes(here as never) ? ' warn' : ''}`}>
          {suits.length >= 6 ? 'Подходит для любой комнаты' : `Подходит: ${suits.join(', ')}`}
        </p>
      )}

      {item.colorable
        ? <Swatches colors={state.colors} value={row.color} onPick={onColor} disabled={busy} label={`Цвет: ${item.name}`} />
        : <p className="lkb-muted">Этот предмет не перекрашивается</p>}

      </div>
      {confirm && (
        <LockerDialog title="Продать предмет?" label="Продать?" onClose={() => setConfirm(false)} footer={
          <div className="lk-dialog-confirm-actions">
            <button type="button" className="lkb-btn ghost" onClick={() => setConfirm(false)}>Отмена</button>
            <button type="button" className="lkb-btn danger" disabled={busy} onClick={() => { setConfirm(false); onSell(); }}>Продать</button>
          </div>
        }>
          <p>{row.gift ? `Убрать «${item.name}» насовсем? Это подарок клуба: монеты за него не вернутся.` : <>Продать «{item.name}» за {fmt(refund)} ₳?{item.crystals > 0 && ' Кристаллы не возвращаются.'}</>}</p>
        </LockerDialog>
      )}
    </LockerDialog>
  );
}
