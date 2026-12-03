import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import TeamBattlePanel from '../components/team/TeamBattlePanel';
import '../hm7-team.css';

// The battle of the athletes' own teams. It runs by itself every week (see TeamBattlePanel); there is nothing to
// create, join or close by hand here.
export default function Battles() {
  return (
    <div className="tm7 tm7-battles fade-in">
      <header className="tm7-top">
        <Link className="tm7-back" to="/play?tab=team" aria-label="Назад к разделу «Команда»" title="Назад"><ArrowLeft size={20} aria-hidden="true" /></Link>
        <div>
          <h1>Битва команд</h1>
          <p>Идёт сама: старт, итоги и награды</p>
        </div>
      </header>
      <TeamBattlePanel />
    </div>
  );
}
