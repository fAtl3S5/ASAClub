import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { sfx } from './HockeySound';
import { MISSION_EVENTS, onStoryProgress, storyProgressLabel } from '../story/events';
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
  const [progressHint, setProgressHint] = useState('');

  useEffect(() => {
    setSave(loadStory(storyUidFromTelegram()));
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!save || save.status !== 'mission' || !save.mission) return undefined;
    const title = save.mission.title;
    const spec = missionCheckFor(title);
    const accepted = MISSION_EVENTS[title] || [];
    setDone(null);
    setProgressHint('');
    if (spec) setCheckLabel(spec.label);
    else if (accepted.length) setCheckLabel('Сделай действие в этом разделе');
    else setCheckLabel('');

    let alive = true;
    const markProgress = (event: Parameters<typeof storyProgressLabel>[0]) => {
      if (!accepted.includes(event)) return;
      const label = storyProgressLabel(event);
      setCheckLabel(label);
      setProgressHint(`${label}. Можно возвращаться к сюжету.`);
      setDone(true);
    };
    if (spec) {
      const tick = () => {
        void spec.check().then((ok) => { if (alive && ok) setDone(true); }).catch(() => undefined);
      };
      tick();
      const id = window.setInterval(tick, 4000);
      const off = onStoryProgress(markProgress);
      return () => { alive = false; window.clearInterval(id); off(); };
    }
    const off = onStoryProgress(markProgress);
    return () => { alive = false; off(); };
  }, [save, location.pathname, location.search]);

  if (!save || save.status !== 'mission' || !save.mission) return null;
  const { title, hint } = save.mission;

  return (
    <div className={`hm-story-mission${done ? ' is-ready' : ''}`} role="status">
      <div>
        <b>Кампания · {title}</b>
        <p>{progressHint || hint}</p>
        {checkLabel ? (
          <p className="hm-story-mission__check">
            {done ? `Готово: ${checkLabel}` : `В процессе: ${checkLabel}`}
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
