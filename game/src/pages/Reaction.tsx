import { useDrill } from '../games/useDrill';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import HutGameHead from '../components/HutGameHead';
import Celebration from '../components/Celebration';
import '../hockey-minigames.css';

// «Кто быстрее»: the lamp lights after a random wait, the first tap on your puck-button wins the round. Two players on
// one phone (the top card is turned to the second player) or alone against the computer, whose reaction is drawn
// from a range by level. A tap before the lamp is a false start and loses the round. Five rounds.

type Mode = 'duo' | 'easy' | 'normal' | 'hard';
const MODES: { id: Mode; label: string; short: string; bot?: [number, number] }[] = [
  { id: 'duo', label: 'Вдвоём', short: 'вдвоём' },
  { id: 'easy', label: 'ИИ юниор', short: 'юниор', bot: [320, 480] },
  { id: 'normal', label: 'ИИ профи', short: 'профи', bot: [230, 330] },
  { id: 'hard', label: 'ИИ НХЛ', short: 'НХЛ', bot: [170, 240] },
];
const ROUNDS = 5;
type Side = 'top' | 'bottom';   // bottom: игрок 1 (синие), top: игрок 2 или ИИ (оранжевые)
type Round = { winner: Side; ms: number | null; false_start: boolean };
type Phase = 'idle' | 'wait' | 'lit' | 'result' | 'done';
const bestKey = 'asa.reaction.best';

/** Grows a block to the free height above the bottom nav (minus `reserve`) so its fixed-size content can be centred. */
function useFreeHeight(reserve: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(0);
  useLayoutEffect(() => {
    const measure = () => {
      const el = ref.current;
      if (!el) return;
      const nav = document.querySelector('nav.bottom-nav')?.getBoundingClientRect().height ?? 0;
      const top = el.getBoundingClientRect().top + window.scrollY;
      setH(Math.max(0, Math.floor(window.innerHeight - top - nav - reserve)));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [reserve]);
  return [ref, h] as const;
}

export default function Reaction() {
  const [mode, setMode] = useState<Mode>(() => { try { return (localStorage.getItem('asa.reaction.mode') as Mode) || 'normal'; } catch { return 'normal'; } });
  const duo = mode === 'duo';
  const modeInfo = MODES.find(m => m.id === mode) ?? MODES[2];
  const bot = modeInfo.bot;
  const [phase, setPhaseState] = useState<Phase>('idle');
  useDrill('reaction', phase==='done');
  const [rounds, setRounds] = useState<Round[]>([]);
  const [last, setLast] = useState<Round | null>(null);
  const [best, setBest] = useState(() => { try { return Number(localStorage.getItem(bestKey)) || 0; } catch { return 0; } });
  const litAt = useRef(0); const timers = useRef<number[]>([]); const lastPtr = useRef(0);
  const phaseRef = useRef<Phase>('idle'); const roundsRef = useRef<Round[]>([]); const bestRef = useRef(best);
  const [fitRef, free] = useFreeHeight(84);   // the rules note and the raised centre button of the nav stay clear
  const setPhase = (p: Phase) => { phaseRef.current = p; setPhaseState(p); };
  const wins = (s: Side) => rounds.filter(r => r.winner === s).length;
  const clear = () => { timers.current.forEach(t => window.clearTimeout(t)); timers.current = []; };
  useEffect(() => () => clear(), []);
  useEffect(() => { try { localStorage.setItem('asa.reaction.mode', mode); } catch { /* ok */ } }, [mode]);

  useEffect(()=>{
    const stop=()=>{if(phaseRef.current==='wait'||phaseRef.current==='lit'){clear();setPhase('idle')}};
    const hide=()=>{if(document.hidden)stop()};
    document.addEventListener('visibilitychange',hide); window.addEventListener('blur',stop);
    return ()=>{document.removeEventListener('visibilitychange',hide); window.removeEventListener('blur',stop)};
  },[]);
  function finish(r: Round) {
    clear(); setLast(r); setPhase('result');
    const next = [...roundsRef.current, r]; roundsRef.current = next; setRounds(next);
    try { (window as any).Telegram?.WebApp?.HapticFeedback?.impactOccurred('medium'); } catch { /* no haptics */ }
    if (!duo && r.winner === 'bottom' && r.ms && (!bestRef.current || r.ms < bestRef.current)) {
      bestRef.current = r.ms; setBest(r.ms); try { localStorage.setItem(bestKey, String(r.ms)); } catch { /* ok */ }
    }
    timers.current.push(window.setTimeout(() => setPhase(next.length >= ROUNDS ? 'done' : 'idle'), 1300));
  }
  function start() {
    if (phaseRef.current !== 'idle' || roundsRef.current.length >= ROUNDS) return;
    setPhase('wait'); setLast(null);
    const wait = 1200 + Math.random() * 2300;
    timers.current.push(window.setTimeout(() => {
      litAt.current = performance.now(); setPhase('lit');
      if (bot) { const ms = bot[0] + Math.random() * (bot[1] - bot[0]); timers.current.push(window.setTimeout(() => finish({ winner: 'top', ms: Math.round(ms), false_start: false }), ms)); }
    }, wait));
  }
  function tap(side: Side) {
    const p = phaseRef.current;
    if (p === 'idle') { start(); return; }
    if (p === 'wait') { finish({ winner: side === 'top' ? 'bottom' : 'top', ms: null, false_start: true }); return; }   // false start: the other side wins
    if (p === 'lit') { if (!duo && side === 'top') return; finish({ winner: side, ms: Math.round(performance.now() - litAt.current), false_start: false }); }
  }
  function reset() { clear(); roundsRef.current = []; setRounds([]); setLast(null); setPhase('idle'); }

  const showResult = (phase === 'result' || phase === 'done') && !!last;
  const lampOn = phase === 'lit' || (phase === 'result' && !!last && !last.false_start);
  const s1 = wins('bottom'), s2 = wins('top');
  const p2Name = duo ? 'Игрок 2' : modeInfo.label;
  const p2Short = duo ? 'Игрок 2' : 'ИИ';
  const roundNo = Math.min(rounds.length + (phase === 'result' || phase === 'done' ? 0 : 1), ROUNDS);
  const sessionBest = rounds.reduce<number | null>((b, r) => r.winner === 'bottom' && r.ms != null ? (b == null ? r.ms : Math.min(b, r.ms)) : b, null);
  const sessionBest2 = rounds.reduce<number | null>((b, r) => r.winner === 'top' && r.ms != null ? (b == null ? r.ms : Math.min(b, r.ms)) : b, null);
  const times=rounds.filter(r=>r.winner==='bottom'&&r.ms!==null).map(r=>r.ms!).sort((a,b)=>a-b);
  const mid=Math.floor(times.length/2);
  const median=times.length?Math.round((times[mid]+times[Math.floor((times.length-1)/2)])/2):null;
  const winnerLabel = s1 === s2 ? 'Ничья' : s1 > s2 ? 'Победил игрок 1' : duo ? 'Победил игрок 2' : 'Победил ИИ';
  const celebrate = duo ? s1 !== s2 : s1 > s2;
  const status = phase === 'wait' ? 'Внимание…' : phase === 'lit' ? 'Сигнал!' : showResult && last?.false_start ? 'Фальстарт' : `Раунд ${roundNo} из ${ROUNDS}`;

  /** What one card shows: the text on its puck-button, a state for styling, and two lines beside it. */
  function view(side: Side) {
    const isAI = side === 'top' && !duo;
    if (showResult && last && phase === 'result') {
      if (last.winner === side) return { state: 'win', btn: '+1', line: last.ms != null ? `${last.ms} мс` : 'Соперник поспешил' };
      if (last.false_start) return { state: 'false', btn: 'Рано', line: 'Фальстарт' };
      return { state: 'lose', btn: '—', line: isAI ? 'Не успел' : 'Не успел' };
    }
    if (phase === 'lit') return { state: 'go', btn: isAI ? 'ИИ' : 'ЖМИ!', line: isAI ? 'Целится…' : 'Сейчас!' };
    if (phase === 'wait') return { state: 'wait', btn: isAI ? 'ИИ' : 'Жди', line: 'Жди лампу' };
    if (isAI) return { state: 'idle', btn: 'ИИ', line: `${bot![0]}–${bot![1]} мс` };
    return { state: 'idle', btn: rounds.length ? 'Далее' : 'Старт', line: rounds.length ? 'Нажми — следующий раунд' : 'Нажми, чтобы начать' };
  }

  const card = (side: Side) => {
    const top = side === 'top';
    const isAI = top && !duo;
    const v = view(side);
    const name = top ? p2Name : 'Игрок 1';
    const sub = top
      ? (isAI ? (sessionBest2 != null ? `Лучшая за матч ${sessionBest2} мс` : 'Реакция компьютера') : (sessionBest2 != null ? `Лучшая реакция ${sessionBest2} мс` : 'Держи палец над кнопкой'))
      : (!duo ? (best ? `Рекорд ${best} мс` : 'Рекорда пока нет') : (sessionBest != null ? `Лучшая реакция ${sessionBest} мс` : 'Держи палец над кнопкой'));
    const aria = isAI ? `${modeInfo.label}: кнопка компьютера` : `${name}: нажми, когда загорится лампа`;
    return <div className={`hmg-rx-card ${top ? 'is-top' : 'is-bottom'}${top && duo ? ' is-flipped' : ''}`} data-state={v.state}>
      <div key={`${phase}-${rounds.length}`} className="hmg-rx-card-in">
        <button type="button" className="hmg-rx-btn" aria-label={aria} disabled={isAI || phase === 'done'}
          onPointerDown={e => { if (e.button !== 0) return; e.preventDefault(); lastPtr.current = Date.now(); tap(side); }}
          onClick={() => { if (Date.now() - lastPtr.current < 500) return; tap(side); }}
          onContextMenu={e => e.preventDefault()}>
          <span className="hmg-rx-btn-face">{v.btn}</span>
        </button>
        <div className="hmg-rx-copy">
          <span className="hmg-rx-name">{name}</span>
          <span className="hmg-rx-line">{v.line}</span>
          <span className="hmg-rx-sub">{sub}</span>
        </div>
      </div>
    </div>;
  };

  return <section className="asa-hut hut-game hmg-page hmg-rx">
    <HutGameHead kicker={duo ? 'Вдвоём на одном телефоне' : `Против компьютера · ${modeInfo.short}`} title="Кто быстрее">
      <button type="button" className="hg-icon" onClick={reset} aria-label="Заново" title="Заново"><RotateCcw size={20} /></button>
    </HutGameHead>

    <div className="hmg-ui">
      <div className="hmg-seg" data-n="4" role="group" aria-label="Режим">
        {MODES.map(m => <button key={m.id} type="button" className="hmg-chip" aria-pressed={mode === m.id} disabled={phase === 'wait' || phase === 'lit' || phase === 'result'}
          onClick={() => { setMode(m.id); reset(); }}>{m.label}</button>)}
      </div>

      <div className="hmg-rx-fit" ref={fitRef} style={free ? { minHeight: free } : undefined}>
        <div className="hmg-rx-stack" data-phase={phase}>
          {card('top')}

          <div className="hmg-rx-board" role="group" aria-label={`Счёт: игрок 1 — ${s1}, ${p2Short} — ${s2}`}>
            {lampOn && <i className="hmg-a hmg-rx-beam" aria-hidden="true" />}
            <div className="hmg-rx-score is-p2"><small>{duo ? 'ИГРОК 2' : 'ИИ'}</small><b>{s2}</b></div>
            <div className="hmg-rx-mid">
              <span className={`hmg-rx-lamp${lampOn ? ' is-on' : ''}`} aria-hidden="true"><i className="dome" /><i className="glint" /><i className="base" /></span>
              <span className={`hmg-rx-status${phase === 'wait' ? ' hmg-breathe' : ''}`}>{status}</span>
            </div>
            <div className="hmg-rx-score is-p1"><small>ИГРОК 1</small><b>{s1}</b></div>
            <span className="hmg-sr" aria-live="polite">
              {phase === 'wait' ? 'Жди лампу' : phase === 'lit' ? 'Сигнал! Жми' : phase === 'result' && last ? (last.false_start ? `Фальстарт. Раунд — ${last.winner === 'bottom' ? 'игроку 1' : p2Short}` : `${last.winner === 'bottom' ? 'Игрок 1' : p2Short} быстрее: ${last.ms} мс`) : ''}
            </span>
          </div>

          {card('bottom')}

          {phase === 'done' && <div className="hmg-final" role="group" aria-label="Матч окончен">
            {celebrate && <Celebration />}
            <span className="hmg-final-kicker hmg-rise">Матч окончен</span>
            <span className="hmg-final-title is-big hmg-rise">{winnerLabel}</span>
            <span className="hmg-final-big is-mid hmg-rise">{s1} : {s2}</span>
            <span className="hmg-final-sub hmg-rise">
              {duo ? `Лучшая реакция игрока 1: ${sessionBest == null ? 'нет' : `${sessionBest} мс`}`
                : `Лучшая реакция за матч: ${sessionBest == null ? 'нет' : `${sessionBest} мс`}${best ? `. Рекорд: ${best} мс` : ''}`}
            </span>
            <span className="hmg-final-sub">{median!==null?'Медиана '+(duo?'игрока 1 ':'')+median+' мс · ':''}Фальстарты в матче — {rounds.filter(r=>r.false_start).length}</span>
            <button type="button" className="hmg-cta" onClick={reset}>Ещё матч</button>
          </div>}
        </div>
      </div>
    </div>
    <p className="hg-note">Первый, кто нажмёт после лампы, берёт раунд. Раньше лампы — фальстарт, раунд сопернику. Тренировка без XP и монет.</p>
  </section>;
}
