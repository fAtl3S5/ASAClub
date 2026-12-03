import { useMemo, useState, type ReactNode } from 'react';
import { Crosshair, Eye, RotateCcw, RotateCw, Shuffle, Ship, Trash2, Users } from 'lucide-react';
import HutGameHead, { HutResult } from '../components/HutGameHead';
import SeaShip from '../components/SeaShip';
import { Ocean } from './SeaBattle';
import { FLEET, boardFor, coordinateLabel, key, placeShip, randomFleet, type Direction, type Placement, type ShipType, type Shot, type TCoords } from '../games/seabattle/engine';
import '../games/seabattle/seabattle.css';
import '../games/seabattle-coop.css';

// «Морской бой 2×2» на одном телефоне: две команды по два игрока, у каждой команды один общий флот. Команды
// стреляют по очереди, внутри команды напарники чередуются. Между ходами — экран передачи телефона, чтобы
// соперники не видели чужое поле. Правила выстрелов те же, что в тренировке: строго по очереди, без наград.

type Team = 0 | 1;
const TEAMS = [{ name: 'Синие', tone: 'blue' }, { name: 'Красные', tone: 'red' }] as const;
type Phase = 'setup' | 'handoff' | 'battle' | 'over';
type State = { phase: Phase; fleets: [Placement[], Placement[]]; shots: [Shot[], Shot[]]; team: Team; shooter: [0 | 1, 0 | 1]; winner: Team | null; message: string; setupTeam: Team };

const initial = (): State => ({ phase: 'setup', fleets: [[], []], shots: [[], []], team: 0, shooter: [0, 0], winner: null, message: 'Синие расставляют флот.', setupTeam: 0 });

/** One shot by `team` at the other team's fleet; same rules as the engine's `fire`. */
function shoot(s: State, coords: TCoords): State {
  const team = s.team, enemy = (1 - team) as Team;
  const shots = s.shots[team];
  if (shots.some(x => key(x.coords) === key(coords))) return s;
  const board = boardFor(s.fleets[enemy], shots);
  board.receiveAttack(coords);
  const type = board.takenCells.get(key(coords));
  const ship = type ? board.ships.get(type) : undefined;
  const outcome: Shot['outcome'] = !ship ? 'miss' : ship.isSunk() ? 'sunk' : 'hit';
  const shot: Shot = { coords: { ...coords }, outcome, ...(outcome === 'sunk' && ship ? { sunkCells: Array.from(ship, c => ({ x: c.x, y: c.y })) } : {}) };
  const nextShots = [...s.shots] as [Shot[], Shot[]]; nextShots[team] = [...shots, shot];
  const lost = board.hasLost();
  const shooter = [...s.shooter] as [0 | 1, 0 | 1]; shooter[team] = shooter[team] === 0 ? 1 : 0;
  const result = outcome === 'miss' ? 'мимо' : outcome === 'sunk' ? 'потоплен' : 'попадание';
  return { ...s, shots: nextShots, shooter, winner: lost ? team : null, phase: lost ? 'over' : 'handoff', team: lost ? team : enemy,
    message: `${TEAMS[team].name}: ${coordinateLabel(coords)}, ${result}.` };
}

function Setup({ s, onDone }: { s: State; onDone: (fleet: Placement[]) => void }) {
  const [fleet, setFleet] = useState<Placement[]>([]);
  const [selected, setSelected] = useState<ShipType>('aircraft_carrier');
  const [direction, setDirection] = useState<Direction>('hor');
  const [hovered, setHovered] = useState<TCoords | null>(null);
  const [msg, setMsg] = useState('Выберите корабль и клетку.');
  const current = FLEET.find(x => x.type === selected)!;
  const preview = useMemo(() => hovered ? {
    cells: Array.from({ length: current.length }, (_, i) => key({ x: hovered.x + (direction === 'hor' ? i : 0), y: hovered.y + (direction === 'vert' ? i : 0) })),
    valid: !!placeShip(fleet, { type: selected, coords: hovered, direction }),
  } : undefined, [hovered, current.length, direction, fleet, selected]);
  function place(coords: TCoords) {
    const next = placeShip(fleet, { type: selected, direction, coords });
    if (!next) { setMsg('Корабль выходит за поле или пересекает другой.'); return; }
    setFleet(next); const left = FLEET.find(x => !next.some(p => p.type === x.type));
    setMsg(left ? `${current.name} на позиции. Следующий: ${left.name.toLowerCase()}.` : 'Флот готов.'); if (left) setSelected(left.type); setHovered(null);
  }
  function rotate() {
    const nd = direction === 'hor' ? 'vert' : 'hor'; setDirection(nd);
    const placed = fleet.find(x => x.type === selected);
    if (placed) { const next = placeShip(fleet, { ...placed, direction: nd }); if (next) setFleet(next); else setMsg('Здесь поворот невозможен.'); }
  }
  return <>
    <div className="hg-status seabattle-status" role="status"><Users size={20} /><span><b>{TEAMS[s.setupTeam].name}</b> расставляют флот. {msg} Соперники — отвернитесь.</span></div>
    <div className="seabattle-fleet" role="group" aria-label="Выберите корабль">{FLEET.map(ship => { const placed = fleet.find(x => x.type === ship.type);
      return <button key={ship.type} aria-pressed={selected === ship.type} data-placed={!!placed} onClick={() => { setSelected(ship.type); if (placed) setDirection(placed.direction); }}>
        <span className="seabattle-ship-preview"><SeaShip type={ship.type} /></span><span className="seabattle-ship-name">{ship.name}</span><small>{placed ? 'На поле' : `${ship.length} клеток`}</small></button>; })}</div>
    <div className="seabattle-tools">
      <button className="hg-icon sport-icon-button" title="Повернуть" aria-label="Повернуть" onClick={rotate}><RotateCw size={19} /></button>
      <span>{direction === 'hor' ? 'Горизонтально' : 'Вертикально'}</span>
      <button className="hg-icon sport-icon-button" title="Случайно" aria-label="Случайная расстановка" onClick={() => { setFleet(randomFleet()); setMsg('Флот готов.'); }}><Shuffle size={19} /></button>
      <button className="hg-icon sport-icon-button" title="Очистить" aria-label="Очистить поле" onClick={() => { setFleet([]); setSelected('aircraft_carrier'); }}><Trash2 size={19} /></button>
      <button className="seabattle-primary ah-btn gold" disabled={fleet.length !== 5} onClick={() => onDone(fleet)}><Ship size={18} />Готово</button>
    </div>
    <div className="seabattle-boards seabattle-setup">
      <Ocean title={`Флот · ${TEAMS[s.setupTeam].name}`} label="Поле расстановки" placements={fleet} shots={[]} interactive onCell={place} preview={preview} onPreview={setHovered} />
    </div>
  </>;
}

export default function SeaBattleCoop({ modeSwitch }: { modeSwitch: ReactNode }) {
  const [s, setS] = useState<State>(initial);
  const [resetOpen, setResetOpen] = useState(false);
  const team = s.team, enemy = (1 - team) as Team;
  const hits = (t: Team) => s.shots[t].filter(x => x.outcome !== 'miss').length;
  const visibleEnemy = useMemo(() => {
    if (s.phase === 'over') return s.fleets[enemy];
    const sunk = new Set(s.shots[team].flatMap(x => (x.sunkCells ?? []).map(key)));
    return s.fleets[enemy].filter(p => { const len = FLEET.find(f => f.type === p.type)!.length;
      return Array.from({ length: len }, (_, i) => key({ x: p.coords.x + (p.direction === 'hor' ? i : 0), y: p.coords.y + (p.direction === 'vert' ? i : 0) })).every(c => sunk.has(c)); });
  }, [s, team, enemy]);
  function done(fleet: Placement[]) {
    const fleets = [...s.fleets] as [Placement[], Placement[]]; fleets[s.setupTeam] = fleet;
    if (s.setupTeam === 0) setS({ ...s, fleets, setupTeam: 1, message: 'Красные расставляют флот.' });
    else setS({ ...s, fleets, phase: 'handoff', team: 0, message: 'Флоты готовы. Первыми стреляют Синие.' });
  }
  function reset() { setS(initial()); setResetOpen(false); }
  const shooterLabel = `${TEAMS[team].name} · игрок ${s.shooter[team] + 1}`;
  const winner = s.winner;

  return <div className="seabattle-page asa-hut hut-game hg-wide hg-seabattle hg-seacoop">
    <HutGameHead kicker="2×2 на одном телефоне · без XP" title="Морской бой">
      <button className="hg-icon sport-icon-button" title="Новая игра" aria-label="Новая игра" onClick={() => s.phase === 'over' ? reset() : setResetOpen(!resetOpen)}><RotateCcw size={19} /></button>
    </HutGameHead>
    {modeSwitch}
    <div className="seabattle-content">
      {resetOpen && <div className="seabattle-reset hg-confirm" role="group"><span>Начать новую игру?</span><button className="ah-btn gold" onClick={reset}>Начать</button><button className="ah-btn line" onClick={() => setResetOpen(false)}>Продолжить</button></div>}
      {s.phase !== 'setup' && <div className="seabattle-score hg-score" aria-label={`Попадания: Синие ${hits(0)}, Красные ${hits(1)}`}>
        <span className="hg-side" data-side="home" data-active={s.phase === 'battle' && team === 0}><span className="hg-side-copy"><span className="hg-side-name">Синие</span><span className="hg-side-sub">{team === 0 && s.phase !== 'over' ? `игрок ${s.shooter[0] + 1}` : 'попадания'}</span></span><b className="hg-side-val">{hits(0)}</b></span>
        <span className="hg-mid" aria-hidden="true"><small>из 17</small><b>:</b></span>
        <span className="hg-side" data-side="away" data-active={s.phase === 'battle' && team === 1}><span className="hg-side-copy"><span className="hg-side-name">Красные</span><span className="hg-side-sub">{team === 1 && s.phase !== 'over' ? `игрок ${s.shooter[1] + 1}` : 'попадания'}</span></span><b className="hg-side-val">{hits(1)}</b></span>
      </div>}
      {s.phase === 'setup' && <Setup key={s.setupTeam} s={s} onDone={done} />}
      {s.phase === 'handoff' && <div className="sc-handoff" role="group" aria-label="Передача хода">
        <Eye size={28} aria-hidden="true" />
        <p>{s.message}</p>
        <h3>Телефон — команде <b data-team={team}>{TEAMS[team].name}</b></h3>
        <small>Стреляет игрок {s.shooter[team] + 1}. Соперники не смотрят на экран.</small>
        <button className="ah-btn gold" onClick={() => setS({ ...s, phase: 'battle' })}><Crosshair size={18} />Готовы, показать поле</button>
      </div>}
      {(s.phase === 'battle' || s.phase === 'over') && <>
        <div className={`seabattle-status hg-status ${s.phase === 'over' ? 'seabattle-result' : ''}`} data-tone={s.phase === 'over' ? 'win' : undefined} role="status" aria-live="polite"><Crosshair size={20} /><span>{s.phase === 'over' ? `Победа команды ${TEAMS[winner!].name}!` : `${s.message} Ход: ${shooterLabel}.`}</span></div>
        {s.phase === 'over' && <HutResult tone="win" title={`Победили ${TEAMS[winner!].name}`} detail={`Все 5 кораблей соперника на дне. Попадания: Синие ${hits(0)}, Красные ${hits(1)}.`}>
          <button className="seabattle-primary ah-btn gold" onClick={reset}><RotateCcw size={18} />Ещё игра</button>
        </HutResult>}
        <div className="seabattle-boards">
          <Ocean enemy title={`Поле · ${TEAMS[enemy].name}`} label="Цели для выстрела" placements={visibleEnemy} shots={s.shots[team]} interactive={s.phase === 'battle'} onCell={c => setS(cur => shoot(cur, c))} />
          <Ocean title={`Наш флот · ${TEAMS[team].name}`} label="Наше поле" placements={s.fleets[team]} shots={s.shots[enemy]} interactive={false} />
        </div>
      </>}
      <details className="seabattle-help hg-rules"><summary>Правила 2×2</summary>
        <p>Две команды по два игрока, у каждой команды один общий флот из 5 кораблей. Команды стреляют по очереди; внутри команды напарники чередуются выстрелами — игрок 1, затем игрок 2.</p>
        <p>Перед каждым ходом экран передачи: передайте телефон стреляющей команде и только потом откройте поле. Выстрелы строго по очереди, даже после попадания. Побеждает команда, первой потопившая все корабли соперника.</p>
        <p>Тренировка без XP и монет. Партия хранится только до ухода со страницы.</p>
      </details>
    </div>
  </div>;
}
