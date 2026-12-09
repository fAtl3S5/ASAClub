import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../hm-story.css';
import { ClubEditor } from '../components/HockeyClub';
import { HockeyStoryAdminReset } from '../components/HockeyStoryAdminReset';
import { ambience, music, sfx } from '../components/HockeySound';
import type { ClubSettings } from '../api/hockey';
import { StoryTypewriter } from './StoryTypewriter';
import { meterLabel, resolveScene, storyAmbient } from './engine';
import {
  STORY,
  fillText,
  scoreEnding,
  speakerLabel,
  storyOfferKeyArt,
  storyPanel,
  storyPortrait,
  type StoryChoice,
  type StoryScene,
} from './script';
import {
  activeStoryTheme,
  campaignDoneUnlocks,
  campaignRecap,
  grantUnlocks,
  unlocksForScene,
} from './rewards';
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
  /** Flip the gate to Outlet before navigating into a live manager route. */
  onMissionStart?: () => void;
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

function prefetchPanel(url: string) {
  if (!url || typeof document === 'undefined') return;
  const existing = document.querySelector(`link[data-hs-pre="${url}"]`);
  if (existing) return;
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.href = url;
  link.setAttribute('data-hs-pre', url);
  document.head.appendChild(link);
}

function nextPanelUrls(scene: StoryScene): string[] {
  const ids = new Set<string>();
  if (scene.next && STORY[scene.next]) ids.add(scene.next);
  scene.choices?.forEach((c) => { if (STORY[c.next]) ids.add(c.next); });
  if (scene.mission?.next && STORY[scene.mission.next]) ids.add(scene.mission.next);
  return [...ids].map((id) => storyPanel(STORY[id])).filter(Boolean);
}

export function HockeyStory({ uid, initialClub, onSkipToEditor, onMissionStart, onComplete }: Props) {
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
  const [typedDone, setTypedDone] = useState(true);
  const [choicesReady, setChoicesReady] = useState(true);
  const [leaving, setLeaving] = useState(false);
  const [chapterCard, setChapterCard] = useState<null | { title: string; line: string; n: number }>(null);
  const onTyped = useCallback((done: boolean) => setTypedDone(done), []);
  const pendingGo = useRef<{ nextId: string; patch: Partial<StorySave>; base: StorySave } | null>(null);

  const resolved = useMemo(() => resolveScene(save), [save]);
  const scene = resolved.scene;
  const text = resolved.text;
  const hasCharacter = Boolean(scene.speaker && scene.speaker !== 'system' && scene.speaker !== 'hero');
  const who = scene.speaker ? speakerLabel(scene.speaker, save.heroName) : '';
  const clubLocked = Boolean(createdClub?.created || save.clubName);
  const panelSrc = storyPanel(scene);
  const mode = scene.kind === 'summary'
    ? 'summary'
    : scene.kind === 'offer'
    ? 'offer'
    : scene.kind === 'name' || scene.input === 'heroName'
      ? 'title'
      : panelSrc
        ? 'comic'
        : 'title';
  const useTypewriter = mode === 'comic' || mode === 'offer' || mode === 'summary';
  const meters = meterLabel(save.flags);
  const showHud = mode === 'comic' && scene.kind !== 'offer';
  const theme = activeStoryTheme(save);
  const portraitSrc = hasCharacter && scene.speaker
    ? storyPortrait(scene.speaker, scene.emotion || 'neutral')
    : '';
  const recapLines = scene.id === 'recap' ? campaignRecap(save) : null;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sfx.prepare();
    music.start();
    return () => {
      document.body.style.overflow = prev;
      ambience.stop();
      music.stop();
    };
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

  useEffect(() => {
    nextPanelUrls(scene).forEach(prefetchPanel);
  }, [scene]);

  // Ambient bed by scene backdrop — arena murmur on ice/arena, quiet elsewhere.
  useEffect(() => {
    const bed = storyAmbient(scene.bg);
    if (bed === 'arena' || bed === 'ice') ambience.start();
    else ambience.stop();
    if (bed === 'ice' && scene.id.includes('match')) {
      sfx.prepare();
      sfx.arena('crowd');
    }
  }, [scene.id, scene.bg]);

  // Chapter title card when the act changes.
  useEffect(() => {
    const ch = resolved.chapter;
    if (save.lastChapter === ch.id || scene.kind === 'offer' || scene.kind === 'name') return;
    setChapterCard({ title: ch.title, line: ch.line, n: ch.n });
    const t = window.setTimeout(() => {
      setChapterCard(null);
      setSave((prev) => saveStory(uid, { ...prev, lastChapter: ch.id }));
    }, 1600);
    return () => window.clearTimeout(t);
  }, [resolved.chapter.id, scene.kind, scene.id, save.lastChapter, uid]);

  useEffect(() => {
    setTypedDone(!useTypewriter);
    setChoicesReady(!useTypewriter);
    setLeaving(false);
  }, [scene.id, useTypewriter]);

  useEffect(() => {
    if (!typedDone || !useTypewriter) return undefined;
    const t = window.setTimeout(() => setChoicesReady(true), 780);
    return () => window.clearTimeout(t);
  }, [typedDone, useTypewriter, scene.id]);

  function persist(next: StorySave) {
    const stored = saveStory(uid, next);
    setSave(stored);
    return stored;
  }

  function applyGo(base: StorySave, nextId: string, patch: Partial<StorySave> = {}) {
    if (nextId === '__skip_editor__') {
      persist({ ...base, ...patch, status: 'skipped', sceneId: 'offer' });
      onSkipToEditor();
      return;
    }
    if (nextId === '__finish__') {
      const next: StorySave = { ...base, ...patch, status: 'done' };
      persist(grantUnlocks(uid, next, campaignDoneUnlocks(next.flags)));
      onComplete(createdClub);
      return;
    }
    if (nextId === '__ending__') {
      const mergedFlags = { ...base.flags, ...patch.flags };
      const ending = scoreEnding(mergedFlags);
      const next: StorySave = {
        ...base,
        ...patch,
        flags: { ...mergedFlags, ending },
        sceneId: ending === 'win' ? 'end_win' : 'end_bitter',
        status: 'playing',
      };
      persist(grantUnlocks(uid, next, unlocksForScene(next.sceneId, next.flags)));
      return;
    }
    const next: StorySave = { ...base, ...patch, sceneId: nextId, status: 'playing' };
    persist(grantUnlocks(uid, next, unlocksForScene(nextId, next.flags)));
  }

  function go(nextId: string, patch: Partial<StorySave> = {}) {
    if (nextId === '__skip_editor__' || nextId === '__finish__') {
      applyGo(save, nextId, patch);
      return;
    }
    if (leaving) return;
    pendingGo.current = { nextId, patch, base: save };
    setLeaving(true);
  }

  useEffect(() => {
    if (!leaving || !pendingGo.current) return undefined;
    const { nextId, patch, base } = pendingGo.current;
    const t = window.setTimeout(() => {
      pendingGo.current = null;
      applyGo(base, nextId, patch);
    }, 520);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);

  function onChoice(choice: StoryChoice) {
    if (leaving || chapterCard) return;
    sfx.prepare();
    sfx.ui('tap');
    const flags = applyEffects(save.flags, choice.effects);
    const history = [...(save.history || []), choice.id].slice(-40);
    go(choice.next, { flags, history });
  }

  function submitName(e: FormEvent) {
    e.preventDefault();
    const heroName = firstName.trim();
    const heroLast = lastName.trim();
    if (heroName.length < 2 || heroLast.length < 2) return;
    sfx.prepare();
    sfx.ui('open');
    go(scene.next || 'prologue', { heroName, heroLast });
  }

  function restart() {
    if (clubLocked) return;
    if (!window.confirm('Сбросить сюжет и начать с начала?')) return;
    const fresh = saveStory(uid, { ...defaultSave(), status: 'playing', sceneId: 'offer' });
    setSave(fresh);
    setFirstName('');
    setLastName('');
    setCreatedClub(null);
    setChapterCard(null);
  }

  const showChoices = Boolean(
    resolved.choices.length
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
  const actionsReady = (!useTypewriter || (typedDone && choicesReady)) && !leaving && !chapterCard;

  function startMission() {
    if (!scene.mission) return;
    sfx.prepare();
    sfx.ui('open');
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
    onMissionStart?.();
    navigate(scene.mission.route);
  }

  return (
    <div
      className="hm-story"
      data-bg={scene.bg || 'night'}
      data-mode={mode}
      data-theme={theme}
      data-leaving={leaving ? '1' : undefined}
      data-chapter={resolved.chapter.id}
    >
      <div className="hm-story__fx" aria-hidden="true">
        <span className="hm-story__fx-grain" />
        <span className="hm-story__fx-drift" />
        <span className="hm-story__fx-shine" />
      </div>

      {chapterCard ? (
        <div className="hm-story__chapter" role="dialog" aria-label={`Глава ${chapterCard.n}`}>
          <small>Глава {chapterCard.n}</small>
          <b>{chapterCard.title}</b>
          <p>{chapterCard.line}</p>
        </div>
      ) : null}

      <div className="hm-story__top">
        {!clubLocked && scene.kind === 'offer' ? (
          <button type="button" onClick={restart}>Заново</button>
        ) : clubLocked ? <HockeyStoryAdminReset uid={uid} compact /> : <span />}
        {showHud ? (
          <div className="hm-story__progress" aria-hidden="true">
            <span>{resolved.chapter.title}</span>
            <i style={{ width: `${resolved.progress}%` }} />
          </div>
        ) : <span />}
        {!clubLocked && scene.kind !== 'offer' && scene.kind !== 'summary' ? (
          <button type="button" onClick={() => go('skip1')}>Без истории</button>
        ) : <span />}
      </div>

      {showHud ? (
        <div className="hm-story__meters" aria-label="Состояние кампании">
          {meters.map((m) => (
            <div key={m.key} className="hm-story__meter" data-v={m.value}>
              <span>{m.name}</span>
              <b>{'●'.repeat(m.value)}{'○'.repeat(Math.max(0, 3 - m.value))}</b>
            </div>
          ))}
        </div>
      ) : null}

      <div className="hm-story__stage" data-empty={mode === 'title' ? '1' : undefined}>
        {scene.kind === 'offer' ? (
          <div className="hm-story__hero">
            <img className="hm-story__keyart" src={storyOfferKeyArt} alt="" decoding="async" />
            <div className="hm-story__hero-copy">
              <p className="hm-story__kicker">ASA · кампания</p>
              <h1 className="hm-story__title">Основание клуба</h1>
            </div>
          </div>
        ) : panelSrc ? (
          <>
            <div className="hm-story__panel-frame" key={scene.id}>
              <img
                className="hm-story__panel-art"
                src={panelSrc}
                alt=""
                decoding="async"
                fetchPriority="high"
              />
            </div>
            <div className="hm-story__bubble" key={`${scene.id}-bubble`}>
              <div className="hm-story__bubble-head">
                {portraitSrc ? (
                  <img className="hm-story__face" src={portraitSrc} alt="" decoding="async" />
                ) : null}
                {hasCharacter || scene.speaker === 'system' ? (
                  <div className="hm-story__who">{hasCharacter ? who : 'ASA'}</div>
                ) : null}
              </div>
              <StoryTypewriter text={text} className="hm-story__text" onDone={onTyped} />
              {!typedDone ? <span className="hm-story__tap-hint">Нажми, чтобы ускорить</span> : null}
            </div>
          </>
        ) : null}
      </div>

      <div className="hm-story__panel">
        {mode === 'title' ? <p className="hm-story__text">{text}</p> : null}
        {mode === 'offer' ? (
          <StoryTypewriter text={text} className="hm-story__text" onDone={onTyped} />
        ) : null}
        {recapLines ? (
          <section className="hm-story__recap-wrap" aria-labelledby="campaign-recap-title">
            <h2 id="campaign-recap-title">Итоги кампании</h2>
            <ul className="hm-story__recap">
              {recapLines.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </section>
        ) : null}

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
                  sfx.ui('open');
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
                  sfx.ui('reward');
                  go(scene.next || 'club_done', { clubName: club.name });
                }}
              />
            )}
          </div>
        ) : null}

        {scene.kind === 'mission' && scene.mission && actionsReady ? (
          <button type="button" className="hm-story__next" onClick={startMission}>
            {scene.mission.cta}
          </button>
        ) : null}

        {showChoices && actionsReady ? (
          <div className="hm-story__choices">
            {resolved.choices.map((c, index) => (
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

        {showNext && actionsReady ? (
          <button
            type="button"
            className="hm-story__next"
            onClick={() => { sfx.prepare(); sfx.ui('tap'); go(scene.next!); }}
          >
            Дальше
          </button>
        ) : null}
      </div>
    </div>
  );
}
