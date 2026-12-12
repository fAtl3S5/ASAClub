import { useDrill } from '../games/useDrill';
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RotateCcw, RotateCw, Shuffle, Trash2, Crosshair, Ship, X, Circle, Anchor, Bot, Users, UsersRound } from 'lucide-react';
import HutGameHead, { HutResult } from '../components/HutGameHead';
import SeaShip from '../components/SeaShip';
import { CELLS, FLEET, boardFor, chooseBotShot, coordinateLabel, fire, key, newSeaGame, placeShip, randomFleet, startBattle,
  type Direction, type Placement, type ShipType, type Shot, type TCoords } from '../games/seabattle/engine';
import '../games/seabattle/seabattle.css';
import PvpScreen, { usePvpMode } from '../pvp/PvpScreen';
const SeaBattleCoop = lazy(() => import('./SeaBattleCoop'));
import SeaBattlePvp, { type SeaPvpView } from '../pvp/SeaBattlePvp';

export function Ocean({ title, placements, shots, interactive, onCell, preview, onPreview, label, enemy = false }: {
  title: string; placements: Placement[]; shots: Shot[]; interactive: boolean; enemy?: boolean;
  onCell?: (coords: TCoords) => void; preview?: { cells: string[]; valid: boolean };
  onPreview?: (coords: TCoords | null) => void; label: string;
}) {
  const occupied = useMemo(() => boardFor(placements).takenCells, [placements]);
  const attacked = new Map(shots.map(shot => [key(shot.coords), shot]));
  const sunk = new Set(shots.flatMap(shot => (shot.sunkCells ?? []).map(key)));
  return <section className={`seabattle-ocean${enemy ? ' seabattle-enemy' : ''}`} aria-label={title} data-live={interactive}>
    <h2><span>{title}</span><small aria-hidden="true">{enemy ? 'потоплено' : 'флот'} {placements.length}/5</small></h2>
    <div className="seabattle-radar">
    <div className="seabattle-sweep" aria-hidden="true" />
    <div className="seabattle-grid" role="group" aria-label={label} onMouseLeave={() => onPreview?.(null)}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) onPreview?.(null); }}>
      <span aria-hidden="true" />{'АБВГДЕЖЗИК'.split('').map(letter => <span className="seabattle-axis" key={letter} aria-hidden="true">{letter}</span>)}
      {Array.from({ length: 10 }, (_, row) => <div className="seabattle-row" key={row}>
        <span className="seabattle-axis" aria-hidden="true">{row + 1}</span>
        {CELLS.slice(row * 10, row * 10 + 10).map(coords => {
          const id = key(coords), shot = attacked.get(id), ship = occupied.get(id);
          const isSunk = sunk.has(id), highlighted = preview?.cells.includes(id);
          const status = isSunk ? 'потоплен' : shot?.outcome === 'miss' ? 'мимо' : shot ? 'попадание' : ship ? 'корабль' : 'не обстреляна';
          return <button key={id} type="button"
            className={`seabattle-cell ${ship ? 'has-ship' : ''} ${shot ? `shot-${shot.outcome}` : ''} ${isSunk ? 'is-sunk' : ''} ${highlighted ? preview?.valid ? 'placement-valid' : 'placement-invalid' : ''}`}
            disabled={!interactive || !!shot} aria-label={`${coordinateLabel(coords)}: ${status}`}
            onClick={() => onCell?.(coords)} onMouseEnter={() => onPreview?.(coords)} onFocus={() => onPreview?.(coords)}>
            {shot && (!(enemy && isSunk && ship) || shot.outcome === 'sunk') && <span className="seabattle-shot-mark" aria-hidden="true">
              {isSunk ? <Anchor /> : shot.outcome === 'miss' ? <Circle /> : <X />}
            </span>}
          </button>;
        })}
      </div>)}
      {placements.map(placement => {
        const length = FLEET.find(ship => ship.type === placement.type)!.length;
        const vertical = placement.direction === 'vert';
        return <div key={placement.type} className="seabattle-ship-overlay" aria-hidden="true"
          data-sunk={sunk.has(key(placement.coords))}
          style={{ gridColumn: `${placement.coords.x + 1} / span ${vertical ? 1 : length}`,
            gridRow: `${placement.coords.y + 1} / span ${vertical ? length : 1}` }}>
          <SeaShip type={placement.type} direction={placement.direction} />
        </div>;
      })}
    </div>
    </div>
  </section>;
}

function SeaBattleTraining({ modeSwitch }: { modeSwitch: ReactNode }) {
  const [state, setState] = useState(newSeaGame);
  const [selected, setSelected] = useState<ShipType>('aircraft_carrier');
  const [direction, setDirection] = useState<Direction>('hor');
  const [hovered, setHovered] = useState<TCoords | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const setup = state.phase === 'setup';
  const ended = state.phase === 'win' || state.phase === 'loss';
  useDrill('seabattle', ended);
  const visibleEnemy = useMemo(() => {
    if (ended) return state.enemy;
    const knownSunk = new Set(state.playerShots.filter(shot => shot.outcome === 'sunk').flatMap(shot => (shot.sunkCells ?? []).map(key)));
    return state.enemy.filter(placement => {
      const length = FLEET.find(ship => ship.type === placement.type)!.length;
      return Array.from({ length }, (_, i) => key({
        x: placement.coords.x + (placement.direction === 'hor' ? i : 0),
        y: placement.coords.y + (placement.direction === 'vert' ? i : 0),
      })).every(cell => knownSunk.has(cell));
    });
  }, [ended, state.enemy, state.playerShots]);
  const currentShip = FLEET.find(ship => ship.type === selected)!;
  const preview = useMemo(() => hovered && setup ? {
    cells: Array.from({ length: currentShip.length }, (_, i) => key({ x: hovered.x + (direction === 'hor' ? i : 0), y: hovered.y + (direction === 'vert' ? i : 0) })),
    valid: !!placeShip(state.player, { type: selected, coords: hovered, direction }),
  } : undefined, [hovered, setup, currentShip.length, direction, state.player, selected]);

  useEffect(() => {
    if (state.phase !== 'battle' || state.turn !== 'bot') return;
    const timer = window.setTimeout(() => {
      const coords = chooseBotShot(state.botShots);
      if (coords) setState(current => fire(current, 'bot', coords));
    }, 650);
    return () => window.clearTimeout(timer);
  }, [state]);

  function newGame() {
    setState(newSeaGame()); setSelected('aircraft_carrier'); setDirection('hor'); setHovered(null); setResetOpen(false);
  }
  function place(coords: TCoords) {
    const fleet = placeShip(state.player, { type: selected, direction, coords });
    if (!fleet) { setState({ ...state, message: 'Корабль выходит за поле или пересекает другой. Выберите другую клетку.' }); return; }
    const next = FLEET.find(ship => !fleet.some(placed => placed.type === ship.type));
    setState({ ...state, player: fleet, message: next ? `${currentShip.name} на позиции. Следующий: ${next.name.toLowerCase()}.` : 'Флот готов. Можно начать бой или переставить корабли.' });
    if (next) setSelected(next.type);
    setHovered(null);
  }
  function rotate() {
    const next = direction === 'hor' ? 'vert' : 'hor';
    setDirection(next);
    const placed = state.player.find(ship => ship.type === selected);
    if (placed) {
      const fleet = placeShip(state.player, { ...placed, direction: next });
      setState({ ...state, player: fleet ?? state.player,
        message: fleet ? 'Корабль повёрнут.' : 'Здесь поворот невозможен. Выберите новую начальную клетку.' });
    }
  }
  const status = state.phase === 'win' ? 'Победа! Флот соперника потоплен.' : state.phase === 'loss' ? 'Ваш флот потоплен. Попробуем ещё?'
    : setup ? state.message : `${state.message} ${state.turn === 'player' ? 'Ваш ход.' : 'Ход компьютера...'}`;

  const playerHits = state.playerShots.filter(shot => shot.outcome !== 'miss').length;
  const botHits = state.botShots.filter(shot => shot.outcome !== 'miss').length;
  const tone = state.phase === 'win' ? 'win' : state.phase === 'loss' ? 'loss' : undefined;
  return <div className="seabattle-page asa-hut hut-game hg-wide hg-seabattle">
    <HutGameHead kicker="Тренировка · без XP" title="Морской бой">
      <button className="hg-icon sport-icon-button" title="Новая игра" aria-label="Новая игра" onClick={() => ended ? newGame() : setResetOpen(!resetOpen)}><RotateCcw size={19} /></button>
    </HutGameHead>
    {modeSwitch}
    <div className="seabattle-content">
      {resetOpen && <div className="seabattle-reset hg-confirm" role="group" aria-label="Начать заново"><span>Начать новую игру?</span>
        <button className="ah-btn gold" onClick={newGame}>Начать</button><button className="ah-btn line" onClick={() => setResetOpen(false)}>Продолжить текущую</button></div>}
      {!setup && <div className="seabattle-score hg-score" aria-label={`Попадания: ваши ${playerHits} из 17, бота ${botHits} из 17`}>
        <span className="hg-side" data-side="home" data-active={state.phase === 'battle' && state.turn === 'player'}>
          <span className="hg-side-copy"><span className="hg-side-name">Вы</span><span className="hg-side-sub">{state.phase === 'battle' && state.turn === 'player' ? 'огонь!' : 'попадания'}</span></span>
          <b className="hg-side-val">{playerHits}</b>
        </span>
        <span className="hg-mid" aria-hidden="true"><small>из 17</small><b>:</b></span>
        <span className="hg-side" data-side="away" data-active={state.phase === 'battle' && state.turn === 'bot'}>
          <span className="hg-side-copy"><span className="hg-side-name">Компьютер</span><span className="hg-side-sub">{state.phase === 'battle' && state.turn === 'bot' ? 'целится…' : 'попадания'}</span></span>
          <b className="hg-side-val">{botHits}</b>
        </span>
      </div>}
      <div className={`seabattle-status hg-status ${ended ? 'seabattle-result' : ''}`} data-tone={tone} role="status" aria-live="polite"><Crosshair size={20} /><span>{status}</span></div>
      {tone && <HutResult tone={tone} title={tone === 'win' ? 'Победа' : 'Флот потоплен'}
        detail={tone === 'win' ? `Все 5 кораблей соперника на дне. Ваших попаданий: ${playerHits} из 17.` : `Компьютер нашёл все ваши корабли. Ваших попаданий: ${playerHits} из 17.`}>
        <button className={`seabattle-primary ah-btn ${tone === 'win' ? 'gold' : 'primary'}`} onClick={newGame}><RotateCcw size={18} />Ещё игра</button>
      </HutResult>}
      {setup && <>
        <div className="seabattle-fleet" role="group" aria-label="Выберите корабль">{FLEET.map(ship => {
          const placed = state.player.find(item => item.type === ship.type);
          return <button key={ship.type} aria-pressed={selected === ship.type} data-placed={!!placed} aria-label={`${ship.name}, ${ship.length} клеток${placed ? ', размещён' : ', не размещён'}`}
            onClick={() => { setSelected(ship.type); if (placed) setDirection(placed.direction); }}>
            <span className="seabattle-ship-preview"><SeaShip type={ship.type} /></span>
            <span className="seabattle-ship-name">{ship.name}</span><small>{placed ? 'На поле' : `${ship.length} клеток`}</small>
          </button>;
        })}</div>
        <div className="seabattle-tools">
          <button className="hg-icon sport-icon-button" title="Повернуть выбранный корабль" aria-label="Повернуть выбранный корабль" onClick={rotate}><RotateCw size={19} /></button>
          <span>{direction === 'hor' ? 'Горизонтально' : 'Вертикально'}</span>
          <button className="hg-icon sport-icon-button" title="Случайная расстановка" aria-label="Случайная расстановка" onClick={() => { setState({ ...newSeaGame(), player: randomFleet(), message: 'Флот готов к бою.' }); setHovered(null); }}><Shuffle size={19} /></button>
          <button className="hg-icon sport-icon-button" title="Очистить поле" aria-label="Очистить поле" onClick={() => { setState(newSeaGame()); setSelected('aircraft_carrier'); setHovered(null); }}><Trash2 size={19} /></button>
          <button className="seabattle-primary ah-btn gold" disabled={state.player.length !== 5} onClick={() => { setState(startBattle(state)); setHovered(null); }}><Ship size={18} />В бой</button>
        </div>
      </>}
      <div className={`seabattle-boards ${setup ? 'seabattle-setup' : ''}`}>
        {!setup && <Ocean enemy title="Поле соперника" label="Цели для выстрела" placements={visibleEnemy} shots={state.playerShots}
          interactive={state.phase === 'battle' && state.turn === 'player'} onCell={coords => setState(current => fire(current, 'player', coords))} />}
        <Ocean title="Ваш флот" label={setup ? 'Поле расстановки кораблей' : 'Ваше поле'} placements={state.player} shots={state.botShots}
          interactive={setup} onCell={place} preview={preview} onPreview={setup ? setHovered : undefined} />
      </div>
      <div className="seabattle-legend" aria-label="Обозначения"><span className="seabattle-miss-key"><Circle size={12} aria-hidden="true" />Мимо</span><span className="seabattle-hit-key"><X size={14} aria-hidden="true" />Попадание</span><span className="seabattle-sunk-key"><Anchor size={14} aria-hidden="true" />Потоплен</span></div>
      <details className="seabattle-help hg-rules"><summary>Правила и расстановка</summary>
        <p>Флот: 5, 4, 3, 3 и 2 клетки. Выберите корабль, затем его начальную клетку. Поворот меняет направление. Уже поставленный корабль можно выбрать и перенести. Случайная расстановка и очистка доступны над полем.</p>
        <p>В этой версии корабли могут касаться друг друга, но не пересекаться. Они должны целиком помещаться на поле 10 × 10.</p>
        <p>Нажимайте клетки на поле соперника. Выстрелы строго по очереди, даже после попадания. Потопите все 5 кораблей раньше компьютера. Бот выбирает цели только по результатам своих предыдущих выстрелов.</p>
        <p>Тренировка без XP и монет. Партия хранится только до ухода со страницы.</p>
        <p><a href="/licenses/durak-seabattle-NOTICES.txt" target="_blank" rel="noreferrer">Авторы и лицензии</a> · <a href="/licenses/seabattle-battleships-engine-MIT.txt" target="_blank" rel="noreferrer">MIT</a></p>
      </details>
    </div>
  </div>;
}

/** Local three-way switch: «Против ИИ» / «С атлетом» / «2×2» — the first two mirror ModeSwitch, the third is the coop mode. */
function SeaModeSwitch({ coop }: { coop: boolean }) {
  const [, setParams] = useSearchParams();
  return <div className="ah-seg pvp-mode" role="group" aria-label="Режим игры">
    <button type="button" aria-pressed={!coop} onClick={() => setParams({}, { replace: true })}><Bot size={16} aria-hidden="true" />Против ИИ</button>
    <button type="button" aria-pressed={false} onClick={() => setParams({ mode: 'pvp' }, { replace: true })}><Users size={16} aria-hidden="true" />С атлетом</button>
    <button type="button" aria-pressed={coop} onClick={() => setParams({ mode: 'coop' }, { replace: true })}><UsersRound size={16} aria-hidden="true" />2×2</button>
  </div>;
}

/** «Против ИИ» — the local training above; «С атлетом» — lobby and server-judged games without rewards; «2×2» — two teams on one phone. */
export default function SeaBattlePage() {
  const { pvp } = usePvpMode();
  const [params] = useSearchParams();
  if (pvp) return <PvpScreen<SeaPvpView> game="seabattle" className="hg-wide hg-seabattle" kicker="С атлетом · без наград">{props => <SeaBattlePvp {...props} />}</PvpScreen>;
  if (params.get('mode') === 'coop') return <Suspense fallback={null}><SeaBattleCoop modeSwitch={<SeaModeSwitch coop />} /></Suspense>;
  return <SeaBattleTraining modeSwitch={<SeaModeSwitch coop={false} />} />;
}
