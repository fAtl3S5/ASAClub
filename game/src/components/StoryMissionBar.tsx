import { useNavigate } from 'react-router-dom';
import {
  completeStoryMission,
  loadStory,
  storyUidFromTelegram,
} from '../story/storage';

/** Floating bar while a founding-story quest is paused inside the manager. */
export function StoryMissionBar() {
  const navigate = useNavigate();
  const uid = storyUidFromTelegram();
  const save = loadStory(uid);
  if (save.status !== 'mission' || !save.mission) return null;
  const { title, hint } = save.mission;

  return (
    <div className="hm-story-mission" role="status">
      <div>
        <b>Сюжет · {title}</b>
        <p>{hint}</p>
      </div>
      <button
        type="button"
        className="hm-story-mission__btn"
        onClick={() => {
          completeStoryMission(uid);
          navigate('/cardgame?tab=play', { replace: true });
        }}
      >
        Вернуться к сюжету
      </button>
    </div>
  );
}
