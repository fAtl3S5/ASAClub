import { GameBoard, type Direction, type ShipType, type TCoords } from 'battleships-engine';

export type { Direction, ShipType, TCoords };
export const FLEET: { type: ShipType; length: number; name: string }[] = [
  { type: 'aircraft_carrier', length: 5, name: 'Авианосец' },
  { type: 'battleship', length: 4, name: 'Линкор' },
  { type: 'destroyer', length: 3, name: 'Эсминец' },
  { type: 'submarine', length: 3, name: 'Подлодка' },
  { type: 'cruiser', length: 2, name: 'Катер' },
];
export type Placement = { type: ShipType; coords: TCoords; direction: Direction };
export type Shot = { coords: TCoords; outcome: 'miss' | 'hit' | 'sunk'; sunkCells?: TCoords[] };
export type SeaState = {
  player: Placement[]; enemy: Placement[]; playerShots: Shot[]; botShots: Shot[];
  phase: 'setup' | 'battle' | 'win' | 'loss'; turn: 'player' | 'bot'; message: string;
};
export const key = ({ x, y }: TCoords) => `(${x},${y})`;
export const coordinateLabel = ({ x, y }: TCoords) => `${'АБВГДЕЖЗИК'[x - 1]}${y}`;
export const CELLS: TCoords[] = Array.from({ length: 100 }, (_, i) => ({ x: i % 10 + 1, y: Math.floor(i / 10) + 1 }));
const inBounds = (c: TCoords) => Number.isInteger(c.x) && Number.isInteger(c.y) && c.x >= 1 && c.x <= 10 && c.y >= 1 && c.y <= 10;

export function boardFor(placements: Placement[], shots: readonly Shot[] = []): GameBoard {
  const board = new GameBoard();
  for (const placement of placements) board.placeShip(placement);
  // The upstream core tracks damage but does not reject duplicate hit cells.
  const seen = new Set<string>();
  for (const shot of shots) {
    if (!inBounds(shot.coords) || seen.has(key(shot.coords))) throw new Error('Invalid shot history');
    seen.add(key(shot.coords));
    board.receiveAttack(shot.coords);
  }
  return board;
}

export function placeShip(fleet: Placement[], placement: Placement): Placement[] | null {
  if (!inBounds(placement.coords) || !FLEET.some(ship => ship.type === placement.type)) return null;
  const others = fleet.filter(ship => ship.type !== placement.type);
  try {
    const board = boardFor(others);
    board.placeShip(placement);
    return [...others, { ...placement, coords: { ...placement.coords } }];
  } catch { return null; }
}

export function randomFleet(random: () => number = Math.random): Placement[] {
  let fleet: Placement[] = [];
  for (const ship of FLEET) {
    const candidates: Placement[][] = [];
    // Bounded enumeration delegates placement legality to the library and avoids
    // its recursive random-placement retry and last-row off-by-one behavior.
    for (const coords of CELLS) for (const direction of ['hor', 'vert'] as const) {
      const next = placeShip(fleet, { type: ship.type, coords, direction });
      if (next) candidates.push(next);
    }
    if (!candidates.length) throw new Error('No legal fleet placement');
    fleet = candidates[Math.min(candidates.length - 1, Math.floor(random() * candidates.length))];
  }
  return fleet;
}

export function newSeaGame(): SeaState {
  return { player: [], enemy: [], playerShots: [], botShots: [], phase: 'setup', turn: 'player', message: 'Расставьте 5 кораблей.' };
}

export function startBattle(state: SeaState): SeaState {
  if (state.phase !== 'setup' || state.player.length !== FLEET.length) return state;
  try {
    if (boardFor(state.player).ships.size !== FLEET.length) return state;
  } catch { return state; }
  return { ...state, enemy: randomFleet(), phase: 'battle', turn: 'player', message: 'Ваш ход. Выберите клетку на поле соперника.' };
}

export function fire(state: SeaState, actor: 'player' | 'bot', coords: TCoords): SeaState {
  if (state.phase !== 'battle' || state.turn !== actor || !inBounds(coords)) return state;
  const shots = actor === 'player' ? state.playerShots : state.botShots;
  if (shots.some(shot => key(shot.coords) === key(coords))) return state;
  const board = boardFor(actor === 'player' ? state.enemy : state.player, shots);
  board.receiveAttack(coords);
  const shipType = board.takenCells.get(key(coords));
  const ship = shipType ? board.ships.get(shipType) : undefined;
  const outcome = !ship ? 'miss' : ship.isSunk() ? 'sunk' : 'hit';
  const shot: Shot = { coords: { ...coords }, outcome,
    ...(outcome === 'sunk' && ship ? { sunkCells: Array.from(ship, c => ({ x: c.x, y: c.y })) } : {}),
  };
  const phase = board.hasLost() ? actor === 'player' ? 'win' : 'loss' : 'battle';
  const who = actor === 'player' ? 'Вы' : 'Компьютер';
  const result = outcome === 'miss' ? 'мимо' : outcome === 'sunk' ? 'потоплен' : 'попадание';
  return { ...state, phase, turn: actor === 'player' ? 'bot' : 'player',
    [actor === 'player' ? 'playerShots' : 'botShots']: [...shots, shot],
    message: `${who}: ${coordinateLabel(coords)}, ${result}.`,
  };
}

// Deliberately accepts only public shot feedback, never a board or enemy fleet.
export function chooseBotShot(history: readonly Shot[], random: () => number = Math.random): TCoords | null {
  const tried = new Set(history.map(shot => key(shot.coords)));
  const sunk = new Set(history.flatMap(shot => (shot.sunkCells ?? []).map(key)));
  const targets = new Map<string, TCoords>();
  for (const shot of history) {
    if (shot.outcome !== 'hit' || sunk.has(key(shot.coords))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = { x: shot.coords.x + dx, y: shot.coords.y + dy };
      if (inBounds(c) && !tried.has(key(c))) targets.set(key(c), c);
    }
  }
  const remaining = CELLS.filter(c => !tried.has(key(c)));
  const parity = remaining.filter(c => (c.x + c.y) % 2 === 0);
  const pool = targets.size ? [...targets.values()] : parity.length ? parity : remaining;
  return pool.length ? pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))] : null;
}
