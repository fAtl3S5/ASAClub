import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../hm-story.css';
import { ClubEditor } from '../components/HockeyClub';
import { ambience, music, sfx } from '../components/HockeySound';
import type { ClubSettings } from '../api/hockey';
import { StoryTypewriter } from './StoryTypewriter';
import { campaignEnding, meterLabel, resolveScene, storyAmbient } from './engine';
import { FOUNDING_OFFER, INTERVIEW_GEAR, MANAGER_STYLES, managerStyle, type InterviewGear } from './foundingProfile';
import {
  STORY,
  fillText,
  speakerLabel,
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
  loadStory,
  restartStory,
  saveStory,
  setForceStory,
  type StoryFlags,
  type StorySave,
} from './storage';

type Props = {
  uid: string;
  initialClub: ClubSettings;
  onSkipToEditor: () => void;
  /** Flip the gate to Outlet before navigating into a live manager route. */
  onMissionStart: (club: ClubSettings) => void;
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

function preparePanel(url: string, priority: 'auto' | 'low') {
  const image = new Image();
  image.fetchPriority = priority;
  const ready = new Promise<void>((resolve) => {
    image.onerror = () => resolve();
    image.onload = () => {
      if (typeof image.decode === 'function') void image.decode().then(resolve, resolve);
      else resolve();
    };
  });
  image.src = url;
  return { url, image, ready };
}

export function HockeyStory({ uid, initialClub, onSkipToEditor, onMissionStart, onComplete }: Props) {
  const navigate = useNavigate();
  const [save, setSave] = useState<StorySave>(() => {
    const loaded = loadStory(uid);
    if (loaded.status === 'idle' || loaded.status === 'done' || loaded.status === 'skipped' || loaded.sceneId === 'offer') {
      return restartStory(uid, loaded);
    }
    if ((loaded.status === 'playing' || loaded.status === 'mission') && !STORY[loaded.sceneId]) {
      return saveStory(uid, { ...loaded, status: 'playing', sceneId: FOUNDING_OFFER, mission: undefined });
    }
    if (loaded.status === 'paused') return saveStory(uid, {
      ...loaded, status: 'playing', sceneId: STORY[loaded.sceneId] ? loaded.sceneId : FOUNDING_OFFER,
    });
    return loaded;
  });
  const [firstName, setFirstName] = useState(save.heroName || '');
  const [lastName, setLastName] = useState(save.heroLast || '');
  const [createdClub, setCreatedClub] = useState<ClubSettings | null>(
    initialClub.created ? initialClub : null,
  );
  const [revealedScene, setRevealedScene] = useState<string | null>(null);
  const [readyScene, setReadyScene] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [chapterCard, setChapterCard] = useState<null | { title: string; line: string; n: number }>(null);
  const transition = useRef<null | { timer: number }>(null);
  const warmed = useRef<ReturnType<typeof preparePanel> | null>(null);
  const restartDialog = useRef<HTMLDialogElement>(null);

  const resolved = useMemo(() => resolveScene(save), [save]);
  const scene = resolved.scene;
  const typedDone = revealedScene === scene.id;
  const onTyped = useCallback((done: boolean, instant?: boolean) => {
    setRevealedScene(done ? scene.id : null);
    if (instant) setReadyScene(scene.id);
  }, [scene.id]);
  const text = resolved.text;
  const hasCharacter = Boolean(scene.speaker && scene.speaker !== 'system' && scene.speaker !== 'hero');
  const who = scene.speaker ? speakerLabel(scene.speaker, save.heroName) : '';
  const clubLocked = Boolean(createdClub?.created || save.clubName);
  const panelSrc = storyPanel(scene);
  const nameForm = scene.kind === 'name' || scene.input === 'heroName';
  const mode = scene.kind === 'summary'
    ? 'summary'
    : scene.kind === 'offer'
    ? 'offer'
    : nameForm
      ? panelSrc ? 'form' : 'title'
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
  const recapLines = scene.kind === 'summary' ? campaignRecap(save) : null;
  const recapHighlights = scene.id === 'season_recap' ? (save.matches?.final ? 2 : 1) : recapLines?.length ?? 0;
  const gearItems = INTERVIEW_GEAR.filter(item => save.gear?.includes(item.id));
  const profile = save.flags.manager_style ? MANAGER_STYLES[save.flags.manager_style] : null;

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
      if (transition.current) window.clearTimeout(transition.current.timer);
      transition.current = null;
    };
  }, []);

  // Warm only the next unambiguous panel; branches load once the player picks one.
  useEffect(() => {
    const next = scene.next && STORY[scene.next];
    const url = next && !scene.choices?.length
      ? storyPanel(resolveScene({ ...save, sceneId: next.id }).scene)
      : '';
    if (!url || url === panelSrc) warmed.current = null;
    else if (warmed.current?.url !== url) warmed.current = preparePanel(url, 'low');
  }, [scene, panelSrc, save]);

  // Ambient bed by scene backdrop — arena murmur on ice/arena, quiet elsewhere.
  useEffect(() => {
    const bed = storyAmbient(scene.bg);
    if (bed === 'arena' || bed === 'ice') ambience.start();
    else ambience.stop();
    if (bed === 'ice' && scene.id.includes('match')) {
      sfx.prepare();
      sfx.arena('crowd');
    }
    if (scene.cue) sfx.story(scene.cue);
  }, [scene.id, scene.bg, scene.cue]);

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
    if (!typedDone || !useTypewriter || readyScene === scene.id) return undefined;
    const t = window.setTimeout(() => setReadyScene(scene.id), window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 550);
    return () => window.clearTimeout(t);
  }, [typedDone, useTypewriter, scene.id, readyScene]);

  function persist(next: StorySave) {
    const stored = saveStory(uid, next);
    setSave(stored);
    return stored;
  }

  function go(nextId: string, patch: Partial<StorySave> = {}) {
    if (transition.current !== null || chapterCard) return;
    if (nextId === '__decline__' || nextId === '__skip_editor__') {
      setForceStory(uid, false);
      persist({ ...save, ...patch, status: 'skipped', sceneId: FOUNDING_OFFER });
      if (nextId === '__decline__') navigate('/play', { replace: true });
      else if (createdClub) onComplete(createdClub);
      else onSkipToEditor();
      return;
    }
    if (nextId === '__finish__') {
      setForceStory(uid, false);
      const next: StorySave = { ...save, ...patch, status: 'done' };
      persist(grantUnlocks(uid, next, campaignDoneUnlocks(next.flags)));
      onComplete(createdClub);
      return;
    }
    let next: StorySave = { ...save, ...patch, sceneId: nextId, status: 'playing' };
    if (nextId === '__ending__') {
      const isSeason = scene.id.startsWith('season_');
      const ending = campaignEnding({ ...next, sceneId: scene.id });
      next = { ...next, flags: { ...next.flags, ending }, sceneId: `${isSeason ? 'season_' : ''}end_${ending}` };
    }
    // The animation is cosmetic: closing the app mid-fade still resumes at the committed scene.
    const stored = saveStory(uid, grantUnlocks(uid, next, unlocksForScene(next.sceneId, next.flags)));
    const pending = { timer: 0 };
    transition.current = pending;
    const show = () => {
      if (transition.current !== pending) return;
      window.clearTimeout(pending.timer);
      transition.current = null;
      setRevealedScene(null);
      setReadyScene(null);
      setSave(stored);
      setLeaving(false);
    };
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const url = STORY[stored.sceneId] ? storyPanel(resolveScene(stored).scene) : '';
    const prep = url && url !== panelSrc
      ? (warmed.current?.url === url ? warmed.current : preparePanel(url, 'auto'))
      : null;
    if (reduced && !prep) { show(); return; }
    setLeaving(true);
    const earliest = performance.now() + (reduced ? 0 : 240);
    // Keep the old image visible while the next loads, with a fallback for slow or failed requests.
    pending.timer = window.setTimeout(show, prep ? 800 : 240);
    if (prep) void prep.ready.then(() => {
      if (transition.current !== pending) return;
      window.clearTimeout(pending.timer);
      const delay = earliest - performance.now();
      if (delay <= 0) show();
      else pending.timer = window.setTimeout(show, delay);
    });
  }

  function onChoice(choice: StoryChoice) {
    if (leaving || chapterCard) return;
    sfx.prepare();
    sfx.ui('tap');
    let flags = applyEffects(save.flags, choice.effects);
    const history = [...(save.history || []), choice.id].slice(-40);
    const interview = choice.interview ? [...(save.interview ?? []), choice.interview] : save.interview;
    if (choice.interview && interview?.length === 3) flags = { ...flags, manager_style: managerStyle(interview) };
    go(choice.next, { flags, history, interview });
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
    if (transition.current !== null || chapterCard) return;
    restartDialog.current?.close();
    setSave(restartStory(uid, save));
    setFirstName('');
    setLastName('');
    setRevealedScene(null);
    setReadyScene(null);
  }

  function pause() {
    if (!createdClub || transition.current !== null || chapterCard) return;
    setForceStory(uid, false);
    persist({ ...save, status: 'paused' });
    onComplete(createdClub);
  }

  const showChoices = Boolean(
    resolved.choices.length
    && scene.kind !== 'club'
    && scene.kind !== 'name'
    && scene.kind !== 'mission'
    && scene.kind !== 'gear'
    && scene.input !== 'heroName',
  );
  const showNext = Boolean(
    !scene.choices?.length
    && scene.kind !== 'name'
    && scene.kind !== 'club'
    && scene.kind !== 'mission'
    && scene.kind !== 'gear'
    && scene.input !== 'heroName'
    && scene.next,
  );
  const actionsReady = (!useTypewriter || (typedDone && readyScene === scene.id)) && !chapterCard;

  function startMission() {
    if (!scene.mission || !createdClub?.created || leaving) return;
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
        matchSlot: scene.mission.matchSlot,
      },
    });
    onMissionStart(createdClub);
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
      data-cue={scene.cue}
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
        {createdClub ? (
          <button type="button" disabled={leaving || !!chapterCard} onClick={pause}>В клуб</button>
        ) : <span />}
        {showHud ? (
          <div className="hm-story__progress" aria-hidden="true">
            <span>{resolved.chapter.title}</span>
            <i style={{ width: `${resolved.progress}%` }} />
          </div>
        ) : <span />}
        <div className="hm-story__top-actions">
          {scene.id !== FOUNDING_OFFER && (
            <button type="button" disabled={leaving || !!chapterCard}
              onClick={() => restartDialog.current?.showModal()}>Сюжет заново</button>
          )}
          {!clubLocked && scene.kind !== 'offer' && scene.kind !== 'summary' && (
            <button type="button" disabled={leaving || !!chapterCard} onClick={() => go('skip1')}>Без истории</button>
          )}
        </div>
      </div>

      <dialog ref={restartDialog} className="hm-story__restart" aria-labelledby="hm-story-restart-title">
        <h2 id="hm-story-restart-title">Начать сюжет заново?</h2>
        <p>Пройденные сцены и решения сбросятся. Клуб, состав и награды останутся.</p>
        <form method="dialog" className="hm-story__restart-actions">
          <button type="submit" autoFocus>Отмена</button>
          <button type="button" onClick={restart}>Начать с начала</button>
        </form>
      </dialog>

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
            <img className="hm-story__keyart" src={panelSrc} alt="" decoding="async" />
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
              />
              {scene.cue && <span className="hm-story__scene-light" aria-hidden="true" />}
            </div>
            {!nameForm && (
              <StoryTypewriter key={scene.id} text={text} className="hm-story__text"
                containerClassName="hm-story__bubble" onDone={onTyped} paused={!!chapterCard}
                heading={hasCharacter || scene.speaker === 'system' ? (
                  <div className="hm-story__bubble-head">
                    {portraitSrc && <img className="hm-story__face" src={portraitSrc} alt="" decoding="async" />}
                    <div className="hm-story__who">{hasCharacter ? who : 'ASA'}</div>
                  </div>
                ) : null}
              />
            )}
          </>
        ) : null}
      </div>

      <div className="hm-story__panel">
        {mode === 'title' || mode === 'form' ? <p className="hm-story__text">{text}</p> : null}
        {mode === 'offer' ? (
          <StoryTypewriter key={scene.id} text={text} className="hm-story__text" onDone={onTyped} />
        ) : null}
        {recapLines ? (
          <section className="hm-story__recap-wrap" data-waiting={!actionsReady ? '' : undefined}
            aria-labelledby="campaign-recap-title">
            <h2 id="campaign-recap-title">Итоги кампании</h2>
            <ul className="hm-story__recap">
              {recapLines.slice(0, recapHighlights).map((line) => <li key={line}>{line}</li>)}
            </ul>
            {recapLines.length > recapHighlights && (
              <details className="hm-story__recap-more">
                <summary>Решения и достижения</summary>
                <ul className="hm-story__recap">
                  {recapLines.slice(recapHighlights).map((line) => <li key={line}>{line}</li>)}
                </ul>
              </details>
            )}
          </section>
        ) : null}

        {scene.kind === 'gear' && (
          <fieldset className="hm-story__gear" disabled={leaving || !actionsReady} data-waiting={!actionsReady ? '' : undefined}>
            <legend>Можно взять несколько вещей</legend>
            {INTERVIEW_GEAR.map((item) => (
              <label key={item.id}>
                <input type="checkbox" checked={save.gear?.includes(item.id) ?? false} onChange={(e) => {
                  const selected = new Set<InterviewGear>(save.gear);
                  if (e.target.checked) selected.add(item.id);
                  else selected.delete(item.id);
                  persist({ ...save, gear: [...selected] });
                }} />
                {item.label}
              </label>
            ))}
            <button type="button" className="hm-story__next" onClick={() => go(scene.next!)}>На собеседование</button>
          </fieldset>
        )}

        {nameForm ? (
          <form className="hm-story__fields" onSubmit={submitName}>
            <input
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Имя"
              aria-label="Имя"
              aria-describedby="hm-story-name-hint"
              autoComplete="given-name"
              maxLength={24}
            />
            <input
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Фамилия"
              aria-label="Фамилия"
              aria-describedby="hm-story-name-hint"
              autoComplete="family-name"
              maxLength={24}
            />
            <small id="hm-story-name-hint">Минимум по 2 символа в каждом поле.</small>
            <button
              type="submit"
              className="hm-story__submit"
              disabled={leaving || firstName.trim().length < 2 || lastName.trim().length < 2}
            >
              Так меня зовут
            </button>
          </form>
        ) : null}

        {scene.kind === 'club' && !chapterCard ? (
          <div className="hm-story__club">
            {(createdClub || initialClub).created ? (
              <button
                type="button"
                className="hm-story__next"
                disabled={leaving}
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

        {scene.kind === 'mission' && scene.mission ? (
          <div className="hm-story__quest" data-waiting={!actionsReady ? '' : undefined}>
            <small>Задание</small>
            <b>{scene.mission.title}</b>
            <p>{scene.mission.hint}</p>
            <ol>
              <li>Жми кнопку ниже — откроется нужный раздел</li>
              <li>Сделай шаг из подсказки</li>
              <li>Вернись кнопкой «К сюжету» наверху</li>
            </ol>
            <button type="button" className="hm-story__next" disabled={leaving || !actionsReady} onClick={startMission}>
              {scene.mission.cta}
            </button>
          </div>
        ) : null}

        {showChoices ? (
          <div className="hm-story__choices" data-waiting={!actionsReady ? '' : undefined}>
            {resolved.choices.map((c, index) => (
              <button
                key={c.id}
                type="button"
                disabled={leaving || !actionsReady}
                className={choiceClass(scene, c, index)}
                onClick={() => onChoice(c)}
              >
                {fillText(c.label, save.heroName, save.heroLast, save.clubName)}
              </button>
            ))}
          </div>
        ) : null}

        {showNext ? (
          <button
            type="button"
            disabled={leaving || !actionsReady}
            data-waiting={!actionsReady ? '' : undefined}
            className="hm-story__next"
            onClick={() => { sfx.prepare(); sfx.ui('tap'); go(scene.next!); }}
          >
            {scene.continueLabel || 'Дальше'}
          </button>
        ) : null}
        {showHud && (gearItems.length > 0 || profile) ? (
          <details className="hm-story__badges" key={scene.id} data-waiting={!actionsReady ? '' : undefined}>
            <summary>{profile ? profile.title : 'Собеседование'} · {gearItems.length + Number(!!profile)}</summary>
            <ul>
              {gearItems.map(item => <li key={item.id}>{item.badge}</li>)}
              {profile && <li>Стиль управления: {profile.title}</li>}
            </ul>
          </details>
        ) : null}
      </div>
    </div>
  );
}
