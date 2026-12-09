import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { sfx } from './HockeySound';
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
          sfx.prepare();
          sfx.ui('open');
          const uid = storyUidFromTelegram();
          completeStoryMission(uid);
          // Query bump forces HockeyClubGate to re-pick entry → story resume.
          navigate('/cardgame?tab=play&storyResume=1', { replace: true });
        }}
      >
        Вернуться к сюжету
      </button>
    </div>
  );
}
