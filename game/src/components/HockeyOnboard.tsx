import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, CircleHelp, Coins, Volume2, VolumeX } from 'lucide-react';
import { tutorialApi, type TutorialState, type TutorialStepId } from '../api/hockeyTutorial';
import { flyCoins } from './CoinFlight';
import HockeyGuide from './HockeyGuide';
import HockeySoundSheet, { useSoundPrefs } from './HockeySoundSheet';
import { music, sfx } from './HockeySound';
import type { HockeySection } from './HockeyUi';
import '../hm6-onboard.css';

// ---- where each step points -------------------------------------------------------------------------------------
// A step looks at the page as it is now and names the one control to press and a short line: what to do and why.
// `free` leaves the rest of the page usable (a form); otherwise taps outside the lit control are held back.
type Hint = { el: HTMLElement; text: string; free?: boolean };
type Ctx = { tab: HockeySection; state: TutorialState };

const shown = (el: Element | null | undefined): HTMLElement | null =>
  (el instanceof HTMLElement && el.getClientRects().length > 0 ? el : null);
const q = (sel: string) => shown(document.querySelector(sel));
const byText = (sel: string, text: string) => shown(Array.from(document.querySelectorAll<HTMLElement>(sel)).find(e => (e.textContent ?? '').includes(text)));
const modeLink = (tab: string) => q(`.hut-modes a[href*="tab=${tab}"]`);
const PLACE: Record<string, string> = { F1: 'центральный', F2: 'левый нападающий', F3: 'правый нападающий', D1: 'левый защитник', D2: 'правый защитник', G1: 'вратарь' };

const STEP: Record<TutorialStepId, { home: HockeySection; goal: string; find: (c: Ctx) => Hint | null }> = {
  club: {
    home: 'club', goal: 'Создайте клуб: название, эмблема и цвета. Это бесплатно, без клуба нельзя играть.',
    find: ({ tab }) => {
      if (tab === 'club') { const el = q('.hut-club-form'); return el && { el, free: true, text: 'Придумайте название, выберите эмблему и цвета и нажмите кнопку внизу. Под этим именем клуб выйдет на лёд.' }; }
      if (tab === 'play') { const el = q('.hm7-club-call'); if (el) return { el, text: 'Начнём с клуба. Нажмите «Создать клуб»: это бесплатно.' }; return null; }
      const el = modeLink('play'); return el && { el, text: 'Откройте «Моя команда»: там создаётся клуб.' };
    },
  },
  cards: {
    home: 'shop', goal: 'Заберите бесплатный стартовый набор в магазине: 24 игрока для первого состава.',
    find: ({ tab }) => {
      if (tab === 'shop') {
        const el = q('.hk-pack[aria-label="Стартовый набор"] .hk-btn');
        if (el) return { el, text: 'Заберите стартовый набор: 24 игрока бесплатно. Из них соберём первое звено.' };
        const packs = q('.hut-store-tabs .hk-choice[aria-pressed="false"]:first-child');
        return packs && { el: packs, text: 'Стартовый набор лежит во вкладке «Паки».' };
      }
      const el = modeLink('shop');
      return el && { el, text: 'Клубу нужны игроки. Откройте «Магазин»: там ждёт бесплатный стартовый набор.' };
    },
  },
  line: {
    home: 'squad', goal: 'Поставьте на лёд первое звено: трёх нападающих, двух защитников и вратаря.',
    find: ({ tab, state }) => {
      if (tab === 'squad') {
        if (!q('.hm5-squad')) { const el = byText('.hut-obj-tabs button', 'На льду'); return el && { el, text: 'Откройте вид «На льду»: так проще расставлять.' }; }
        const left = state.line_missing.length;
        if (q('.hm5-rink .hm5-slot.on')) {
          // the strongest player who is not on the ice yet (a player already on the ice would only change places)
          const chip = shown(Array.from(document.querySelectorAll<HTMLElement>('.hm5-bench-chip.fits:not([disabled])'))
            .find(c => /свободен|в резерве/.test(c.querySelector('.hm5-bench-where')?.textContent ?? '')));
          return chip && { el: chip, text: 'Теперь нажмите игрока на скамейке: он встанет на выбранное место. Подсвечен самый сильный из свободных.' };
        }
        const empty = q('.hm5-rink .hm5-slot.empty');
        if (empty) return { el: empty, text: `Нажмите пустое место на льду. Первое звено играет больше всех. Осталось мест: ${left}${left === 1 ? ` (${PLACE[state.line_missing[0]] ?? ''})` : ''}.` };
        const first = q('.hm5-lines button[aria-pressed="false"]:first-child') ?? q('.hm5-unit button[aria-pressed="false"]:first-of-type');
        return first && { el: first, text: 'Вернитесь к первому звену, первой паре и основному вратарю: в них ещё есть пустые места.' };
      }
      const el = tab === 'play' ? q('.hm-team-action[data-tile="squad"]') : modeLink('play');
      return el && { el, text: tab === 'play' ? 'Игроки есть. Откройте «Состав» и поставьте их на лёд.' : 'Вернитесь в «Моя команда»: пора расставить игроков.' };
    },
  },
  match: {
    home: 'season', goal: 'Сыграйте первый матч лиги: за него клуб получит монеты и очки.',
    find: ({ tab }) => {
      if (tab === 'season') {
        const pve = q('.hm5-modes .hm5-mode:first-child[aria-pressed="false"]');
        if (pve) return { el: pve, text: 'Выберите «Против ботов»: первая лига играется с ними.' };
        const go = q('.hut-ladder-go:not([disabled])');
        return go && { el: go, text: 'Сыграйте первый матч. Он стоит 20 энергии; за игру клуб получает монеты, за победу — очки лиги.' };
      }
      // the league has no tab of its own any more: it opens with the big «Играть» on the home screen
      const el = tab === 'play' ? q('.hm5-play') : modeLink('play');
      return el && { el, text: tab === 'play' ? 'Звено на льду. Нажмите «Играть»: пора сыграть первый матч лиги.' : 'Звено на льду. Вернитесь в «Моя команда»: там большая кнопка «Играть».' };
    },
  },
  base: {
    home: 'base', goal: 'Постройте первое здание на базе: оно будет помогать клубу после каждого матча.',
    find: ({ tab }) => {
      if (tab === 'base') {
        const city = q('[data-act="open-city"]');
        if (city) return { el: city, text: 'Раскройте город: внутри находятся стройка и управление зданиями клуба.' };
        if (q('.hcity-sheet:not(.hb9-city-management)')) {
          const build = q('.hcity-sheet:not(.hb9-city-management) .hk-btn.primary.wide:not([disabled])');
          return build && { el: build, text: 'Нажмите, чтобы построить. Монеты спишутся один раз, а здание работает всегда.' };
        }
        const menu = !q('.hb9-city-management') && q('[data-act="city-menu"]');
        if (menu) return { el: menu, text: 'Откройте «Управление городом»: здесь можно построить первое здание клуба.' };
        const tabBtn = q('#hb5-tab-buildings[aria-selected="false"]');
        if (tabBtn) return { el: tabBtn, text: 'Откройте вкладку «Здания».' };
        const row = shown(Array.from(document.querySelectorAll<HTMLElement>('.hb5-row .hb5-cta')).find(b => (b.textContent ?? '').trim() === 'Построить'));
        return row && { el: row, text: 'Постройте первое здание. Спонсоры платят за каждый матч, тренировочная база быстрее возвращает энергию, бар зарабатывает на домашних играх.' };
      }
      const el = tab === 'play' ? q('.hm-team-action[data-tile="base"]') : modeLink('base');
      return el && { el, text: 'На заработанные монеты можно строить. Откройте «База и раздевалка».' };
    },
  },
  locker: {
    home: 'base', goal: 'Зайдите в раздевалку: клуб дарит туда шесть секций шкафчиков, две лавки и ковёр с логотипом.',
    find: ({ tab }) => {
      if (tab === 'base') {
        if (q('.hcity-sheet')) { const x = q('.hcity-sheet .hut-sheet-close'); return x && { el: x, text: 'Здание построено. Закройте это окно: остался последний шаг.' }; }
        const enter = q('.hb9-city-locker') ?? q('.hb9-destination.locker');
        return enter && { el: enter, text: 'Зайдите в раздевалку: клуб дарит шесть секций шкафчиков, две лавки и ковёр. Уют там быстрее возвращает энергию. Потом вернитесь сюда за наградой.' };
      }
      const el = tab === 'play' ? q('.hm-team-action[data-tile="base"]') : modeLink('base');
      return el && { el, text: 'Остался один шаг: раздевалка. Она на «Базе».' };
    },
  },
};

// Another window is open over the page (a match result, a pack, the town in full screen, somebody's sheet).
const FOREIGN = '[role="dialog"][aria-modal="true"]:not(.hm6-own):not(.hm6-card), .hut-club-done, .hut-levelup, .p5-overlay, .hut-picker-overlay:not(.hut-sheet-overlay)';
// Town management sheets are siblings of the full-screen city. The last mounted
// dialog is above it, so a tutorial targeting that sheet must stay reachable.
const foreignModal = (): Element | null => { const dialogs = document.querySelectorAll(FOREIGN); return dialogs[dialogs.length - 1] ?? null; };
// A moment that must not be interrupted by a reward window: a match result, a pack, a celebration, the town in full screen.
const SHOW = '.hut-reveal, .p5-overlay, .hut-levelup, .hut-club-done, .hbc, .hut-campus.full';
const showOpen = (): boolean => !!document.querySelector(SHOW);

type Rect = { x: number; y: number; w: number; h: number };
const PAD = 6;

function Dots({ state }: { state: TutorialState }) {
  const n = state.steps.findIndex(s => s.id === state.current);
  return (
    <span className="hm6-dots" role="img" aria-label={`Шаг ${n + 1} из ${state.steps.length}`}>
      {state.steps.map(s => <i key={s.id} className={s.claimed ? 'done' : s.id === state.current ? 'now' : undefined} />)}
    </span>
  );
}

/** The dimmed page with a hole over the control to press, and the coach's line next to it. */
function Spotlight({ hint, state, onSkip }: { hint: Hint; state: TutorialState; onSkip: () => void }) {
  const [rect, setRect] = useState<Rect | null>(null);
  const [nudge, setNudge] = useState(0);
  const tip = useRef<HTMLDivElement>(null);
  const [tipH, setTipH] = useState(150);
  const el = hint.el;

  // bring the control into view once, then follow it every frame (the page scrolls, sheets slide)
  useEffect(() => {
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    const navBounds = el.closest('.hut-modes')?.getBoundingClientRect();
    const left = Math.max(0, navBounds?.left ?? 0) + PAD;
    const right = Math.min(window.innerWidth, navBounds?.right ?? window.innerWidth) - PAD;
    if (r.top < 70 || r.bottom > vh - 190 || r.left < left || r.right > right) {
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      try { el.scrollIntoView({ block: r.height > vh * 0.5 ? 'start' : 'center', inline: 'center', behavior: reduce ? 'auto' : 'smooth' }); } catch { /* old webview */ }
    }
    let raf = 0;
    let last = '';
    const tick = () => {
      const b = el.getBoundingClientRect();
      const key = `${Math.round(b.left)},${Math.round(b.top)},${Math.round(b.width)},${Math.round(b.height)}`;
      if (key !== last) { last = key; setRect({ x: b.left, y: b.top, w: b.width, h: b.height }); }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [el]);
  useLayoutEffect(() => { if (tip.current) setTipH(tip.current.offsetHeight); }, [hint.text, rect?.w]);

  if (!rect || rect.w < 2 || rect.h < 2) return null;
  const vw = window.innerWidth, vh = window.innerHeight;
  const x = Math.max(0, rect.x - PAD), y = Math.max(0, rect.y - PAD);
  const right = Math.min(vw, rect.x + rect.w + PAD), bottom = Math.min(vh, rect.y + rect.h + PAD);
  const w = Math.max(0, right - x), h = Math.max(0, bottom - y);
  // the line goes under the control, above it when there is no room, or along the bottom edge over a tall form
  const below = bottom + 12 + tipH <= vh - 8;
  const above = y - 12 - tipH >= 8;
  const tipTop = below ? bottom + 12 : above ? y - 12 - tipH : vh - tipH - 10;
  const n = state.steps.findIndex(s => s.id === state.current);
  const step = state.steps[n];
  const block = hint.free ? undefined : () => { setNudge(v => v + 1); sfx.ui('error'); };
  const dim = (key: string, style: React.CSSProperties) => <div key={key} className={`hm6-dim${hint.free ? ' free' : ''}`} style={style} onClick={block} />;

  return (
    <div className="hm6-spot" data-step={state.current ?? ''}>
      {dim('t', { left: 0, top: 0, width: vw, height: y })}
      {dim('b', { left: 0, top: bottom, width: vw, height: Math.max(0, vh - bottom) })}
      {dim('l', { left: 0, top: y, width: x, height: h })}
      {dim('r', { left: right, top: y, width: Math.max(0, vw - right), height: h })}
      <span key={nudge} className={`hm6-ring${nudge ? ' nudge' : ''}`} style={{ left: x, top: y, width: w, height: h }} aria-hidden="true" />
      <div ref={tip} className={`hm6-tip${below ? ' below' : above ? ' above' : ' pinned'}`} style={{ top: tipTop }} role="status" aria-live="polite">
        <div className="hm6-tip-head">
          <span className="hm6-tip-step">Шаг {n + 1} из {state.steps.length}</span>
          <Dots state={state} />
          <span className="hm6-tip-reward"><Coins size={14} aria-hidden="true" /> +{step?.reward ?? 0} ₳</span>
        </div>
        <p className="hm6-tip-text">{hint.text}</p>
        <button type="button" className="hm6-skip" onClick={onSkip}>Пропустить обучение</button>
      </div>
    </div>
  );
}

/** A small window of the tutorial itself: the welcome, a step's reward, the end. */
function Card({ kicker, title, children, actions }: { kicker?: string; title: string; children: React.ReactNode; actions: React.ReactNode }) {
  return (
    <div className="hm6-card-wrap">
      <div className="hm6-card" role="dialog" aria-modal="true" aria-label={title}>
        {kicker && <span className="hm6-card-kicker">{kicker}</span>}
        <h2>{title}</h2>
        {children}
        <div className="hm6-card-actions">{actions}</div>
      </div>
    </div>
  );
}

const INTRO_KEY = 'asa.hm6.tutorial.intro';
const seenIntro = () => { try { return sessionStorage.getItem(INTRO_KEY) === '1'; } catch { return false; } };

// The manager's top-bar tools (help, sound) and the tutorial that leads a new club through its first session.
export default function HockeyOnboard({ tab, version, onNavigate, onChanged }: {
  tab: HockeySection; version: number; onNavigate: (to: HockeySection) => void; onChanged: () => void;
}) {
  const prefs = useSoundPrefs();
  const [state, setState] = useState<TutorialState | null>(null);
  const [guide, setGuide] = useState(false);
  const [sound, setSound] = useState(false);
  const [intro, setIntro] = useState(() => !seenIntro());
  const [askSkip, setAskSkip] = useState(false);
  const [finale, setFinale] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [hint, setHint] = useState<Hint | null>(null);
  const [covered, setCovered] = useState(false);     // another window is open: the tutorial waits
  const [lost, setLost] = useState(false);           // nothing to point at for a while: show the step as a card at the bottom

  const load = useCallback(() => { tutorialApi.get().then(setState).catch(() => undefined); }, []);
  useEffect(() => { load(); }, [load, version, tab]);
  const active = state?.status === 'active' && !!state.current;
  // the server is the judge of a step; ask it again now and then, and when the player comes back to the page
  useEffect(() => {
    if (!active) return undefined;
    const t = window.setInterval(() => { if (!document.hidden) load(); }, 4000);
    const onShow = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onShow);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', onShow); };
  }, [active, load]);

  // music belongs to the manager's pages: it is asked for here and stops when the player leaves
  useEffect(() => { music.start(); return () => music.stop(); }, []);
  // every button and link of the manager ticks under the finger
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (t?.closest?.('.hm6-tool')) return;
      if (t?.closest?.('.hk-root button, .hk-root a, .hut-picker button, .hm6-card button')) sfx.ui('tap');
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  const cur = active ? state!.steps.find(s => s.id === state!.current) ?? null : null;
  const toClaim = !!cur && cur.done && !cur.claimed;
  // the welcome is for a club that has done nothing yet; a player who comes back mid-way goes straight to his step
  const fresh = active && state!.earned === 0 && !state!.steps.some(s => s.done);
  const pointing = active && !!cur && !toClaim && !(intro && fresh) && !askSkip && !guide && !sound && !finale;

  // look for the control a few times a second: pages load, tabs switch, sheets open
  useEffect(() => {
    if (!pointing || !state || !cur) { setHint(null); setLost(false); return undefined; }
    let misses = 0;
    const look = () => {
      const modal = foreignModal();
      let next: Hint | null = null;
      try { next = STEP[cur.id].find({ tab, state }); } catch { next = null; }
      const blocked = !!modal && !(next && modal.contains(next.el));
      setCovered(blocked);
      if (blocked) next = null;
      misses = next ? 0 : misses + 1;
      setLost(!blocked && misses >= 8);
      setHint(prev => (prev?.el === next?.el && prev?.text === next?.text ? prev : next));
    };
    look();
    const t = window.setInterval(look, 200);
    return () => window.clearInterval(t);
  }, [pointing, state, cur, tab]);
  // a reward window does not jump over a match result or a pack: it waits until they close
  useEffect(() => {
    if (!toClaim && !finale) return undefined;
    const t = window.setInterval(() => setCovered(showOpen()), 250);
    setCovered(showOpen());
    return () => window.clearInterval(t);
  }, [toClaim, finale]);

  const claim = async (from: Element | null) => {
    if (busy || !cur) return;
    setBusy(true); setError('');
    try {
      const r = await tutorialApi.claim(cur.id);
      if (r.paid > 0) { flyCoins(r.paid, from); sfx.ui('reward'); }
      setState(r);
      if (r.status === 'done') setFinale(true);
      onChanged();
    } catch (e) { setError((e as Error).message || 'Не получилось. Попробуйте ещё раз.'); sfx.ui('error'); load(); }
    finally { setBusy(false); }
  };
  const skip = async () => {
    setAskSkip(false);
    try { setState(await tutorialApi.skip()); } catch { /* stays as it was */ }
  };
  const resume = async () => {
    setGuide(false);
    try { sessionStorage.setItem(INTRO_KEY, '1'); } catch { /* ok */ }
    setIntro(false);
    try { setState(await tutorialApi.resume()); } catch { /* stays as it was */ }
  };
  const closeIntro = () => { setIntro(false); try { sessionStorage.setItem(INTRO_KEY, '1'); } catch { /* ok */ } };

  const left = state ? state.steps.filter(s => !s.claimed).reduce((a, s) => a + s.reward, 0) : 0;
  const stepNo = cur && state ? state.steps.findIndex(s => s.id === cur.id) + 1 : 0;
  const silent = !prefs.sfx && !prefs.arena && !prefs.music;
  let layer: React.ReactNode = null;
  if (guide || sound) layer = null;
  else if (finale && !covered) {
    layer = <Card kicker="Обучение пройдено" title="Клуб готов к сезону" actions={<button type="button" className="hk-btn primary wide" onClick={() => setFinale(false)}>Играть дальше</button>}>
      <p>Вы получили {state?.earned ?? 0} ₳ за шесть шагов. Дальше лига: она открывается большой кнопкой «Играть». Усиливайте состав паками и рынком, стройте базу, забирайте награды в «Достижениях».</p>
      <p className="hm6-card-note"><CircleHelp size={16} aria-hidden="true" /> Кнопка со знаком вопроса наверху открывает «Как играть»: короткую справку по каждому разделу.</p>
    </Card>;
  } else if (active && fresh && intro) {
    layer = <Card kicker="Первые шаги" title="Соберём клуб за шесть шагов" actions={<>
      <button type="button" className="hk-btn primary wide" onClick={closeIntro}>Начать</button>
      <button type="button" className="hm6-skip" onClick={() => { closeIntro(); setAskSkip(true); }}>Пропустить обучение</button>
    </>}>
      <p>Покажем, куда нажимать: клуб, игроки, первое звено, матч, база и раздевалка. За каждый шаг — монеты.</p>
      <ol className="hm6-steps">{state!.steps.map((s, i) => <li key={s.id}><span className="hk-num">{i + 1}</span><b>{s.title}</b><i className="hk-num">+{s.reward} ₳</i></li>)}</ol>
      <p className="hm6-card-total">Всего {state!.total_reward} ₳</p>
    </Card>;
  } else if (askSkip) {
    layer = <Card title="Пропустить обучение?" actions={<>
      <button type="button" className="hk-btn primary wide" onClick={() => setAskSkip(false)}>Продолжить обучение</button>
      <button type="button" className="hm6-skip" onClick={() => void skip()}>Да, пропустить</button>
    </>}>
      <p>Подсказки исчезнут. Невзятые награды ({left} ₳) останутся: вернуться к обучению можно из «Как играть», это кнопка со знаком вопроса наверху.</p>
    </Card>;
  } else if (toClaim && cur && !covered) {
    layer = <Card kicker={`Шаг ${stepNo} из ${state!.steps.length} выполнен`} title={cur.title} actions={
      <button type="button" className="hk-btn primary wide hm6-claim" disabled={busy} onClick={e => void claim(e.currentTarget)}>{busy ? 'Начисляем…' : `Забрать ${cur.reward} ₳`}</button>}>
      <span className="hm6-card-check" aria-hidden="true"><Check size={30} /></span>
      <Dots state={state!} />
      {error && <p className="hk-error" role="alert">{error}</p>}
    </Card>;
  } else if (pointing && hint && !covered) {
    layer = <Spotlight hint={hint} state={state!} onSkip={() => setAskSkip(true)} />;
  } else if (pointing && lost && cur) {
    layer = (
      <div className="hm6-coach" role="status">
        <div className="hm6-tip-head">
          <span className="hm6-tip-step">Шаг {stepNo} из {state!.steps.length}</span>
          <Dots state={state!} />
          <span className="hm6-tip-reward"><Coins size={14} aria-hidden="true" /> +{cur.reward} ₳</span>
        </div>
        <p className="hm6-tip-text">{STEP[cur.id].goal}</p>
        <div className="hm6-coach-acts">
          {tab !== STEP[cur.id].home && <button type="button" className="hk-btn primary" onClick={() => onNavigate(STEP[cur.id].home)}>Перейти</button>}
          <button type="button" className="hm6-skip" onClick={() => setAskSkip(true)}>Пропустить обучение</button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="hm6-tools">
        <button type="button" className="hm6-tool" aria-label="Как играть" title="Как играть" onClick={() => { sfx.ui('open'); setGuide(true); }}><CircleHelp size={19} aria-hidden="true" /></button>
        <button type="button" className="hm6-tool" aria-label="Настройки звука" title="Звук" onClick={() => { sfx.ui('open'); setSound(true); }}>
          {silent ? <VolumeX size={19} aria-hidden="true" /> : <Volume2 size={19} aria-hidden="true" />}
        </button>
      </div>
      {guide && <HockeyGuide onClose={() => setGuide(false)} onGo={to => { setGuide(false); onNavigate(to); }}
        resume={state?.status === 'skipped' ? { left, onResume: () => void resume() } : null} />}
      {sound && <HockeySoundSheet onClose={() => setSound(false)} />}
      {layer && createPortal(layer, document.body)}
    </>
  );
}
