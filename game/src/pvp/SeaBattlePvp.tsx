import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Anchor, Circle, Crosshair, RotateCcw, RotateCw, Ship, Shuffle, Trash2, X } from 'lucide-react';
import { HutResult } from '../components/HutGameHead';
import SeaShip from '../components/SeaShip';
import { Ocean } from '../pages/SeaBattle';
import { FLEET, coordinateLabel, key, placeShip, randomFleet, type Direction, type Placement, type ShipType, type Shot, type TCoords } from '../games/seabattle/engine';
import { PvpBar, resultDetail, type PvpGameProps } from './PvpScreen';
import '../games/seabattle/seabattle.css';

export interface SeaPvpView {
  phase: 'setup' | 'battle'; myFleet: Placement[] | null; ready: [boolean, boolean];
  myShots: Shot[]; enemyShots: Shot[]; enemyVisible: Placement[]; myTurn: boolean;
  myHits: number; enemyHits: number; cells: number;
}

/** Sea battle against an athlete: place the fleet, the server hides it from the opponent and judges every shot. */
export default function SeaBattlePvp({ state, act, resign, busy, receivedAt }: PvpGameProps<SeaPvpView>) {
  const view = state.view!;
  const [fleet, setFleet] = useState<Placement[]>([]);
  const [selected, setSelected] = useState<ShipType>('aircraft_carrier');
  const [direction, setDirection] = useState<Direction>('hor');
  const [hovered, setHovered] = useState<TCoords | null>(null);
  const [note, setNote] = useState('Расставьте 5 кораблей. Соперник их не увидит.');
  const placing = state.status === 'active' && view.phase === 'setup' && !view.ready[0];
  const currentShip = FLEET.find(ship => ship.type === selected)!;
  const preview = useMemo(() => hovered && placing ? {
    cells: Array.from({ length: currentShip.length }, (_, i) => key({ x: hovered.x + (direction === 'hor' ? i : 0), y: hovered.y + (direction === 'vert' ? i : 0) })),
    valid: !!placeShip(fleet, { type: selected, coords: hovered, direction }),
  } : undefined, [hovered, placing, currentShip.length, direction, fleet, selected]);

  function place(coords: TCoords) {
    const next = placeShip(fleet, { type: selected, direction, coords });
    if (!next) { setNote('Корабль выходит за поле или пересекает другой. Выберите другую клетку.'); return; }
    setFleet(next);
    const remaining = FLEET.find(ship => !next.some(p => p.type === ship.type));
    setNote(remaining ? `${currentShip.name} на позиции. Следующий: ${remaining.name.toLowerCase()}.` : 'Флот готов. Отправьте расстановку.');
    if (remaining) setSelected(remaining.type);
    setHovered(null);
  }
  function rotate() {
    const next = direction === 'hor' ? 'vert' : 'hor';
    setDirection(next);
    const placed = fleet.find(ship => ship.type === selected);
    if (placed) {
      const moved = placeShip(fleet, { ...placed, direction: next });
      if (moved) setFleet(moved); else setNote('Здесь поворот невозможен. Выберите новую начальную клетку.');
    }
  }

  const tone = state.outcome ?? undefined;
  const last = view.myTurn ? view.enemyShots[view.enemyShots.length - 1] : view.myShots[view.myShots.length - 1];
  const lastText = last ? `${view.myTurn ? 'Соперник' : 'Вы'}: ${coordinateLabel(last.coords)}, ${last.outcome === 'miss' ? 'мимо' : last.outcome === 'sunk' ? 'потоплен' : 'попадание'}. ` : '';
  const status = state.status === 'finished' ? (tone === 'win' ? 'Победа! Флот соперника потоплен.' : tone === 'loss' ? 'Ваш флот потоплен.' : 'Бой не состоялся.')
    : busy ? 'Связь с сервером…' : placing ? note : view.phase === 'setup' ? 'Флот на позициях. Ждём, пока соперник расставит корабли…'
      : `${lastText}${view.myTurn ? 'Ваш выстрел.' : 'Стреляет соперник…'}`;

  return <div className="seabattle-content">
    <PvpBar state={state} receivedAt={receivedAt} busy={busy} onResign={() => void resign()}
      mySub={view.phase === 'setup' ? (view.ready[0] ? 'флот готов' : 'расставляет') : `попаданий ${view.myHits} из ${view.cells}`}
      theirSub={view.phase === 'setup' ? (view.ready[1] ? 'флот готов' : 'расставляет') : `попаданий ${view.enemyHits} из ${view.cells}`} />
    <div className="seabattle-status hg-status" data-tone={tone === 'draw' ? undefined : tone} role="status" aria-live="polite"><Crosshair size={20} /><span>{status}</span></div>
    {tone && <HutResult tone={tone} title={tone === 'win' ? 'Победа' : tone === 'loss' ? 'Флот потоплен' : 'Ничья'}
      detail={resultDetail(state) || `Ваших попаданий: ${view.myHits} из ${view.cells}, у соперника: ${view.enemyHits}.`}>
      <Link className={`seabattle-primary ah-btn ${tone === 'win' ? 'gold' : 'primary'}`} to={{ search: '?mode=pvp' }}><RotateCcw size={18} />Новый вызов</Link>
    </HutResult>}
    {placing && <>
      <div className="seabattle-fleet" role="group" aria-label="Выберите корабль">{FLEET.map(ship => {
        const placed = fleet.find(item => item.type === ship.type);
        return <button key={ship.type} aria-pressed={selected === ship.type} data-placed={!!placed}
          aria-label={`${ship.name}, ${ship.length} клеток${placed ? ', размещён' : ', не размещён'}`}
          onClick={() => { setSelected(ship.type); if (placed) setDirection(placed.direction); }}>
          <span className="seabattle-ship-preview"><SeaShip type={ship.type} /></span>
          <span className="seabattle-ship-name">{ship.name}</span><small>{placed ? 'На поле' : `${ship.length} клеток`}</small>
        </button>;
      })}</div>
      <div className="seabattle-tools">
        <button className="hg-icon sport-icon-button" title="Повернуть выбранный корабль" aria-label="Повернуть выбранный корабль" onClick={rotate}><RotateCw size={19} /></button>
        <span>{direction === 'hor' ? 'Горизонтально' : 'Вертикально'}</span>
        <button className="hg-icon sport-icon-button" title="Случайная расстановка" aria-label="Случайная расстановка" onClick={() => { setFleet(randomFleet()); setNote('Флот готов. Отправьте расстановку.'); }}><Shuffle size={19} /></button>
        <button className="hg-icon sport-icon-button" title="Очистить поле" aria-label="Очистить поле" onClick={() => { setFleet([]); setSelected('aircraft_carrier'); }}><Trash2 size={19} /></button>
        <button className="seabattle-primary ah-btn gold" disabled={fleet.length !== FLEET.length || busy} onClick={() => void act({ fleet })}><Ship size={18} />Флот готов</button>
      </div>
    </>}
    <div className={`seabattle-boards ${view.phase === 'setup' ? 'seabattle-setup' : ''}`}>
      {view.phase === 'battle' && <Ocean enemy title="Поле соперника" label="Цели для выстрела" placements={view.enemyVisible} shots={view.myShots}
        interactive={state.status === 'active' && view.myTurn && !busy} onCell={coords => void act({ x: coords.x, y: coords.y })} />}
      <Ocean title="Ваш флот" label={placing ? 'Поле расстановки кораблей' : 'Ваше поле'} placements={placing ? fleet : view.myFleet ?? []}
        shots={view.enemyShots} interactive={placing} onCell={place} preview={preview} onPreview={placing ? setHovered : undefined} />
    </div>
    <div className="seabattle-legend" aria-label="Обозначения"><span className="seabattle-miss-key"><Circle size={12} aria-hidden="true" />Мимо</span>
      <span className="seabattle-hit-key"><X size={14} aria-hidden="true" />Попадание</span><span className="seabattle-sunk-key"><Anchor size={14} aria-hidden="true" />Потоплен</span></div>
    <p className="hg-note">Бой с атлетом · без ставок, XP и монет · выстрелы строго по очереди</p>
  </div>;
}
