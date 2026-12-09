import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { sfx } from './HockeySound';
import { missionCheckFor } from '../story/missionChecks';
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
  const [done, setDone] = useState<boolean | null>(null);
  const [checkLabel, setCheckLabel] = useState('');

  useEffect(() => {
    setSave(loadStory(storyUidFromTelegram()));
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!save || save.status !== 'mission' || !save.mission) return undefined;
    const spec = missionCheckFor(save.mission.title);
    if (!spec) {
      setDone(null);
      setCheckLabel('');
      return undefined;
    }
    setCheckLabel(spec.label);
    let alive = true;
    const tick = () => {
      void spec.check().then((ok) => { if (alive) setDone(ok); }).catch(() => { if (alive) setDone(false); });
    };
    tick();
    const id = window.setInterval(tick, 4000);
    return () => { alive = false; window.clearInterval(id); };
  }, [save, location.pathname, location.search]);

  if (!save || save.status !== 'mission' || !save.mission) return null;
  const { title, hint } = save.mission;

  return (
    <div className={`hm-story-mission${done ? ' is-ready' : ''}`} role="status">
      <div>
        <b>Кампания · {title}</b>
        <p>{hint}</p>
        {checkLabel ? (
          <p className="hm-story-mission__check">
            {done == null ? 'Проверяем…' : done ? `Готово: ${checkLabel}` : `Ещё не сделано: ${checkLabel}`}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        className="hm-story-mission__btn"
        onClick={() => {
          sfx.prepare();
          sfx.ui(done ? 'reward' : 'open');
          const uid = storyUidFromTelegram();
          completeStoryMission(uid);
          navigate('/cardgame?tab=play&storyResume=1', { replace: true });
        }}
      >
        {done ? 'Задание сделано · к сюжету' : 'Вернуться к сюжету'}
      </button>
    </div>
  );
}
