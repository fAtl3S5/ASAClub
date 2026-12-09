import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  completeStoryMission,
  loadStory,
  storyUidFromTelegram,
  type StorySave,
} from '../story/storage';

/** Floating quest bar while the founding campaign is paused inside the manager. */
export function StoryMissionBar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [save, setSave] = useState<StorySave | null>(null);

  useEffect(() => {
    setSave(loadStory(storyUidFromTelegram()));
  }, [location.pathname, location.search]);

  if (!save || save.status !== 'mission' || !save.mission) return null;
  const { title, hint } = save.mission;

  return (
    <div className="hm-story-mission" role="status">
      <div>
        <b>Кампания · {title}</b>
        <p>{hint}</p>
      </div>
      <button
        type="button"
        className="hm-story-mission__btn"
        onClick={() => {
          const uid = storyUidFromTelegram();
          completeStoryMission(uid);
          navigate('/cardgame?tab=play', { replace: true });
        }}
      >
        Вернуться к сюжету
      </button>
    </div>
  );
}
