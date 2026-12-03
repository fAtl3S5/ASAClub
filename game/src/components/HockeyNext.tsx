import './hockey-next.css';

// Round 7: the «Что делать сейчас» helper is gone (the season screen has one main step, its blue button). What is left
// here is the short analysis after a match.
type Strength = { attack: number; defense: number; goalie: number };
const LABEL: Record<keyof Strength, string> = { attack: 'Атака', defense: 'Защита', goalie: 'Вратарь' };
/** After a match: how the two teams compared and what to fix. The numbers are the ones the match was played with. */
export function MatchAnalysis({ me, opp, won, onSquad }: { me: Strength; opp: Strength; won: boolean; onSquad?: () => void }) {
  const keys = ['attack', 'defense', 'goalie'] as const;
  const diff = keys.map(k => ({ k, me: me[k], opp: opp[k], d: me[k] - opp[k] }));
  const worst = [...diff].sort((a, b) => a.d - b.d)[0];
  const best = [...diff].sort((a, b) => b.d - a.d)[0];
  const verdict = won
    ? best.d > 0 ? `Победу тянули: ${LABEL[best.k].toLowerCase()} (${best.d > 0 ? '+' : ''}${best.d}).` : 'Победили, хотя соперник был сильнее по всем линиям. Повезло или хорошая игра.'
    : worst.d < 0 ? `Просела линия «${LABEL[worst.k].toLowerCase()}»: ${worst.me} против ${worst.opp}. Усиль её картами в составе.` : 'По рейтингам вы были не слабее. Бывает, в хоккее решает и случай. Играй дальше.';
  return <div className="hn-analysis" aria-label="Разбор матча">
    <span className="hut-season-kicker">Разбор матча</span>
    <table><tbody>{diff.map(r => <tr key={r.k} className={r.k === (won ? best.k : worst.k) ? 'focus' : ''}>
      <th scope="row">{LABEL[r.k]}</th><td>{r.me}</td><td className={r.d > 0 ? 'up' : r.d < 0 ? 'down' : ''}>{r.d > 0 ? '+' : ''}{r.d}</td><td>{r.opp}</td></tr>)}</tbody></table>
    <p>{verdict}</p>
    {!won && worst.d < 0 && onSquad && <button type="button" className="hk-btn line" onClick={onSquad}>Открыть состав</button>}
  </div>;
}
