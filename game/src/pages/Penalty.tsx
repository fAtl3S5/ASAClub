import GoalieGame from '../components/goalie/GoalieGame';

// «Буллиты» — the shootout side of the one goalie/shootout game (components/goalie). /play/goalie opens the other side.
export default function Penalty() {
  return <GoalieGame side="shootout" />;
}
