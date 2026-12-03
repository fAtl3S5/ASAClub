import type { ReactNode } from 'react';
import { Trophy } from 'lucide-react';
import type { ClubCrest } from '../api/hockey';
import { CrestOf } from './HockeyLeague';
import '../hm6-compete.css';

// One bracket for the play-offs and the academy tournament: a column per round, a box per tie, lines that join two
// ties to the one their winners meet in. Every box has the same size; a long name is cut, never wraps.
export type TieSide = { name: string; crest?: ClubCrest; me?: boolean; seed?: number } | null;
export type Tie = {
  a: TieSide; b: TieSide;
  score: [number | string, number | string] | null;   // series wins or a match score
  winner: 'a' | 'b' | null;
  mine?: boolean; live?: boolean; note?: string;       // note replaces side b: «проходит дальше» for a bye
  onOpen?: () => void;
};
export type BracketRound = { name: string; sub?: string; ties: Tie[] };

function Row({ side, score, state }: { side: TieSide; score: number | string | null; state: 'won' | 'lost' | 'open' }) {
  return (
    <span className={`hm6c-tie-row ${state}${side?.me ? ' me' : ''}`}>
      {side ? <CrestOf c={side.crest} size={18} /> : <span className="hm6c-tie-tbd" aria-hidden="true" />}
      <span className="hm6c-tie-name">{side ? side.name : 'ждём'}</span>
      <b className="hk-num">{score ?? ''}</b>
    </span>
  );
}

function TieBox({ tie }: { tie: Tie }) {
  const stateOf = (k: 'a' | 'b') => (tie.winner === null ? 'open' : tie.winner === k ? 'won' : 'lost');
  const label = `${tie.a?.name ?? 'ждёт соперника'} — ${tie.note ?? tie.b?.name ?? 'ждёт соперника'}${tie.score ? `, ${tie.score[0]}:${tie.score[1]}` : ''}`;
  const body = (
    <>
      <Row side={tie.a} score={tie.score ? tie.score[0] : null} state={stateOf('a')} />
      {tie.note ? <span className="hm6c-tie-row note"><span className="hm6c-tie-name">{tie.note}</span></span>
        : <Row side={tie.b} score={tie.score ? tie.score[1] : null} state={stateOf('b')} />}
    </>
  );
  const cls = `hm6c-tie${tie.mine ? ' mine' : ''}${tie.live ? ' live' : ''}${tie.winner ? ' done' : ''}`;
  return tie.onOpen
    ? <button type="button" className={cls} aria-label={label} onClick={tie.onOpen}>{body}</button>
    : <div className={cls} aria-label={label}>{body}</div>;
}

export function Bracket({ rounds, champion, label }: { rounds: BracketRound[]; champion?: ReactNode; label: string }) {
  const first = Math.max(1, rounds[0]?.ties.length ?? 1);
  return (
    <div className={`hm6c-bracket${rounds.length > 3 ? ' wide' : ''}`} role="group" aria-label={label} tabIndex={rounds.length > 3 ? 0 : undefined}>
      <div className="hm6c-bracket-grid" style={{ gridTemplateColumns: `repeat(${rounds.length}, ${rounds.length > 3 ? '112px' : 'minmax(0, 1fr)'})`, minHeight: first * 64 }}>
        {rounds.map((r, ri) => (
          <div key={ri} className="hm6c-round">
            <header className="hm6c-round-head"><b>{r.name}</b>{r.sub && <small>{r.sub}</small>}</header>
            <div className={`hm6c-round-ties${ri > 0 ? ' joined' : ''}${ri < rounds.length - 1 ? ' joins' : ''}`}>
              {r.ties.length ? r.ties.map((t, i) => <div key={i} className="hm6c-tie-cell"><TieBox tie={t} /></div>)
                : Array.from({ length: Math.max(1, first >> ri) }, (_, i) => (
                  <div key={i} className="hm6c-tie-cell"><TieBox tie={{ a: null, b: null, score: null, winner: null }} /></div>))}
            </div>
          </div>
        ))}
      </div>
      {champion && <div className="hm6c-champion"><Trophy size={18} aria-hidden="true" />{champion}</div>}
    </div>
  );
}
