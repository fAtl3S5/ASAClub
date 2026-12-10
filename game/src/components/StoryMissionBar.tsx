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
    // Older quests may use account-wide totals; the new fixtures need a result from this run.
    const slot = save.mission.matchSlot;
    const spec = slot ? null : missionCheckFor(title);
    const accepted = MISSION_EVENTS[title] || [];
    setDone(slot ? Boolean(save.matches?.[slot]) : null);
    setProgressHint('');
    if (spec) setCheckLabel(spec.label);
    else if (slot) setCheckLabel(save.matches?.[slot] ? 'Результат записан' : 'Нужен новый матч сезона');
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
  const [missionPath, missionSearch = ''] = save.mission.route.split('?');
  const here = new URLSearchParams(location.search);
  const onTarget = location.pathname === missionPath && [...new URLSearchParams(missionSearch)].every(([key, value]) => here.get(key) === value);

  const primary = done
    ? { label: 'К сюжету · задание сделано', action: () => {
      sfx.ui('reward');
      completeStoryMission(storyUidFromTelegram());
      navigate('/cardgame?tab=play&storyResume=1', { replace: true });
    } }
    : onTarget
      ? { label: checkLabel ? `Сделай: ${checkLabel}` : 'Сделай действие в этом разделе', action: null }
      : { label: 'К заданию', action: () => { sfx.ui('open'); navigate(save.mission!.route); } };

  return (
    <div className={`hm-story-mission${done ? ' is-ready' : ''}`} role="status">
      <div>
        <b>Сейчас · {title}</b>
        <p>{progressHint || hint}</p>
        {checkLabel ? (
          <p className="hm-story-mission__check">
            {done ? `Готово: ${checkLabel}` : `Нужно: ${checkLabel}`}
          </p>
        ) : null}
      </div>
      <div className="hm-story-mission__actions">
        {primary.action ? (
          <button type="button" className="hm-story-mission__btn" onClick={primary.action}>{primary.label}</button>
        ) : (
          <p className="hm-story-mission__wait">{primary.label}</p>
        )}
        {!done && (
          <button
            type="button"
            className="hm-story-mission__btn is-soft"
            onClick={() => {
              sfx.prepare();
              sfx.ui('open');
              completeStoryMission(storyUidFromTelegram());
              navigate('/cardgame?tab=play&storyResume=1', { replace: true });
            }}
          >
            {save.mission.matchSlot ? 'Продолжить без результата' : 'Вернуться к сюжету'}
          </button>
        )}
      </div>
    </div>
  );
}
