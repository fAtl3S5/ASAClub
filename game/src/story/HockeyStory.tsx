import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../hm-story.css';
import { ClubEditor } from '../components/HockeyClub';
import { HockeyStoryAdminReset } from '../components/HockeyStoryAdminReset';
import type { ClubSettings } from '../api/hockey';
import {
  STORY,
  fillText,
  scoreEnding,
  speakerLabel,
  storyOfferKeyArt,
  storyPanel,
  type StoryChoice,
  type StoryScene,
} from './script';
import {
  bump,
  defaultSave,
  loadStory,
  saveStory,
  type StoryFlags,
  type StorySave,
} from './storage';

type Props = {
  uid: string;
  initialClub: ClubSettings;
  onSkipToEditor: () => void;
  onComplete: (club: ClubSettings | null) => void;
};

function applyEffects(flags: StoryFlags, effects?: StoryChoice['effects']): StoryFlags {
  if (!effects?.length) return flags;
  let next = { ...flags };
  for (const fx of effects) {
    if (fx.bump) {
      const [key, delta] = fx.bump;
      if (key === 'trust' || key === 'money' || key === 'form' || key === 'rep') {
        next = bump(next, key, delta);
      }
    } else if (fx.value !== undefined) {
      next = { ...next, [fx.flag]: fx.value } as StoryFlags;
    } else {
      next = { ...next, [fx.flag]: true } as StoryFlags;
    }
  }
  return next;
}

function choiceClass(scene: StoryScene, choice: StoryChoice, index: number) {
  const danger = choice.id === 'end'
    || choice.id === 'more'
    || (choice.id === 'yes' && (scene.id === 'skip2' || scene.id.startsWith('refuse')));
  if (danger) return 'is-danger';
  if (scene.kind === 'offer' && index === 0) return 'is-primary';
  if (scene.kind === 'offer' && index === 1) return 'is-secondary';
  if (index === 0 && (scene.kind === 'confirm' || scene.kind === 'ending')) return 'is-primary';
  return undefined;
}

export function HockeyStory({ uid, initialClub, onSkipToEditor, onComplete }: Props) {
  const navigate = useNavigate();
  const [save, setSave] = useState<StorySave>(() => {
    const loaded = loadStory(uid);
    if (loaded.status === 'idle') {
      return saveStory(uid, { ...loaded, status: 'playing', sceneId: loaded.sceneId || 'offer' });
    }
    if ((loaded.status === 'playing' || loaded.status === 'mission') && !STORY[loaded.sceneId]) {
      return saveStory(uid, { ...loaded, status: 'playing', sceneId: 'offer', mission: undefined });
    }
    return loaded;
  });
  const [firstName, setFirstName] = useState(save.heroName || '');
  const [lastName, setLastName] = useState(save.heroLast || '');
  const [createdClub, setCreatedClub] = useState<ClubSettings | null>(
    initialClub.created ? initialClub : null,
  );

  const scene: StoryScene = STORY[save.sceneId] || STORY.offer;
  const text = useMemo(
    () => fillText(scene.text, save.heroName, save.heroLast, save.clubName),
    [scene.text, save.heroName, save.heroLast, save.clubName],
  );
  const hasCharacter = Boolean(scene.speaker && scene.speaker !== 'system' && scene.speaker !== 'hero');
  const who = scene.speaker ? speakerLabel(scene.speaker, save.heroName) : '';
  const clubLocked = Boolean(createdClub?.created || save.clubName);
  const panelSrc = storyPanel(scene);
  const mode = scene.kind === 'offer'
    ? 'offer'
    : scene.kind === 'name' || scene.input === 'heroName'
      ? 'title'
      : panelSrc
        ? 'comic'
        : 'title';

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  useEffect(() => {
    const flush = () => {
      try { saveStory(uid, { ...save, status: save.status === 'idle' ? 'playing' : save.status }); } catch { /* ignore */ }
    };
    const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [uid, save]);

  function persist(next: StorySave) {
    const stored = saveStory(uid, next);
    setSave(stored);
    return stored;
  }

  function go(nextId: string, patch: Partial<StorySave> = {}) {
    if (nextId === '__skip_editor__') {
      persist({ ...save, ...patch, status: 'skipped', sceneId: 'offer' });
      onSkipToEditor();
      return;
    }
    if (nextId === '__finish__') {
      persist({ ...save, ...patch, status: 'done' });
      onComplete(createdClub);
      return;
    }
    if (nextId === '__ending__') {
      const ending = scoreEnding(save.flags);
      persist({
        ...save,
        ...patch,
        flags: { ...save.flags, ...patch.flags, ending },
        sceneId: ending === 'win' ? 'end_win' : 'end_bitter',
        status: 'playing',
      });
      return;
    }
    persist({ ...save, ...patch, sceneId: nextId, status: 'playing' });
  }

  function onChoice(choice: StoryChoice) {
    const flags = applyEffects(save.flags, choice.effects);
    go(choice.next, { flags });
  }

  function submitName(e: FormEvent) {
    e.preventDefault();
    const heroName = firstName.trim();
    const heroLast = lastName.trim();
    if (heroName.length < 2 || heroLast.length < 2) return;
    go(scene.next || 'call_ring', { heroName, heroLast });
  }

  function restart() {
    if (clubLocked) return;
    if (!window.confirm('Сбросить сюжет и начать с начала?')) return;
    const fresh = saveStory(uid, { ...defaultSave(), status: 'playing', sceneId: 'offer' });
    setSave(fresh);
    setFirstName('');
    setLastName('');
    setCreatedClub(null);
  }

  const showChoices = Boolean(
    scene.choices?.length
    && scene.kind !== 'club'
    && scene.kind !== 'name'
    && scene.kind !== 'mission'
    && scene.input !== 'heroName',
  );
  const showNext = Boolean(
    !scene.choices?.length
    && scene.kind !== 'name'
    && scene.kind !== 'club'
    && scene.kind !== 'mission'
    && scene.input !== 'heroName'
    && scene.next,
  );

  function startMission() {
    if (!scene.mission) return;
    persist({
      ...save,
      status: 'mission',
      sceneId: scene.id,
      mission: {
        route: scene.mission.route,
        returnScene: scene.mission.next,
        title: scene.mission.title,
        hint: scene.mission.hint,
      },
    });
    navigate(scene.mission.route);
  }

  return (
    <div className="hm-story" data-bg={scene.bg || 'night'} data-mode={mode}>
      <div className="hm-story__top">
        {!clubLocked && scene.kind === 'offer' ? (
          <button type="button" onClick={restart}>Заново</button>
        ) : clubLocked ? <HockeyStoryAdminReset uid={uid} compact /> : <span />}
        {!clubLocked && scene.kind !== 'offer' ? (
          <button type="button" onClick={() => go('skip1')}>Без истории</button>
        ) : <span />}
      </div>

      <div className="hm-story__stage" data-empty={mode === 'title' ? '1' : undefined}>
        {scene.kind === 'offer' ? (
          <div className="hm-story__hero">
            <img className="hm-story__keyart" src={storyOfferKeyArt} alt="" />
            <div className="hm-story__hero-copy">
              <p className="hm-story__kicker">ASA · сюжет</p>
              <h1 className="hm-story__title">Основание клуба</h1>
            </div>
          </div>
        ) : panelSrc ? (
          <>
            <img
              key={scene.id}
              className="hm-story__panel-art"
              src={panelSrc}
              alt=""
            />
            <div className="hm-story__bubble" key={`${scene.id}-bubble`}>
              {hasCharacter || scene.speaker === 'system' ? (
                <div className="hm-story__who">{hasCharacter ? who : 'ASA'}</div>
              ) : null}
              <p className="hm-story__text">{text}</p>
            </div>
          </>
        ) : null}
      </div>

      <div className="hm-story__panel">
        {mode === 'title' ? <p className="hm-story__text">{text}</p> : null}
        {mode === 'offer' ? <p className="hm-story__text">{text}</p> : null}

        {scene.kind === 'name' || scene.input === 'heroName' ? (
          <form className="hm-story__fields" onSubmit={submitName}>
            <input
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Имя"
              autoComplete="given-name"
              maxLength={24}
            />
            <input
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Фамилия"
              autoComplete="family-name"
              maxLength={24}
            />
            <button
              type="submit"
              className="hm-story__submit"
              disabled={firstName.trim().length < 2 || lastName.trim().length < 2}
            >
              Так меня зовут
            </button>
          </form>
        ) : null}

        {scene.kind === 'club' ? (
          <div className="hm-story__club">
            {(createdClub || initialClub).created ? (
              <button
                type="button"
                className="hm-story__next"
                onClick={() => {
                  const club = createdClub || initialClub;
                  setCreatedClub(club);
                  go(scene.next || 'club_done', { clubName: club.name });
                }}
              >
                Клуб «{(createdClub || initialClub).name}» уже есть — дальше
              </button>
            ) : (
              <ClubEditor
                initialClub={createdClub || initialClub}
                onCreated={(club) => {
                  setCreatedClub(club);
                  go(scene.next || 'club_done', { clubName: club.name });
                }}
              />
            )}
          </div>
        ) : null}

        {scene.kind === 'mission' && scene.mission ? (
          <button type="button" className="hm-story__next" onClick={startMission}>
            {scene.mission.cta}
          </button>
        ) : null}

        {showChoices ? (
          <div className="hm-story__choices">
            {scene.choices!.map((c, index) => (
              <button
                key={c.id}
                type="button"
                className={choiceClass(scene, c, index)}
                onClick={() => onChoice(c)}
              >
                {fillText(c.label, save.heroName, save.heroLast, save.clubName)}
              </button>
            ))}
          </div>
        ) : null}

        {showNext ? (
          <button type="button" className="hm-story__next" onClick={() => go(scene.next!)}>
            Дальше
          </button>
        ) : null}
      </div>
    </div>
  );
}
