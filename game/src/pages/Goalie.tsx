import GoalieGame from '../components/goalie/GoalieGame';

// «Вратарь» — the goalie side of the one goalie/shootout game (components/goalie). /play/penalty opens the other side.
export default function Goalie() {
  return <GoalieGame side="goalie" />;
}
