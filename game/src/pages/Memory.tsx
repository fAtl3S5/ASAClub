import { useDrill } from '../games/useDrill';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import HutGameHead from '../components/HutGameHead';
import '../puzzle-games.css';

// «Память карт»: a field of face-down cards with hockey pairs (4×3, 4×4 or 5×4). Open two; a match stays open,
// a miss shakes and turns back. The score is the number of attempts and the time; the best attempts on each size
// is kept on the phone.

type Face = { id: string; name: string; art: ReactNode };
const OSWALD = 'Oswald, sans-serif';
/** Ten filled, multi-colour illustrations (64×64 viewBox): enough for the 5×4 field. Ported from the design frame. */
const FACES: Face[] = [
  { id: 'stick', name: 'Клюшка', art: <>
    <path d="M44 4 L50 6 L30 50 L24 48 Z" fill="#c9a46b" /><path d="M44 4 L47 5 L27 49 L24 48 Z" fill="#e2c28e" />
    <path d="M24 46 L32 50 L28 58 Q26 60 22 60 L8 58 Q6 54 10 52 Z" fill="#1b1f2a" /><path d="M24 48 L31 51 L29 55 L22 52 Z" fill="#f4f7fc" />
    <ellipse cx="46" cy="56" rx="9" ry="3.5" fill="#07080b" /><ellipse cx="46" cy="53" rx="9" ry="3.5" fill="#2c313c" />
  </> },
  { id: 'puck', name: 'Шайба', art: <>
    <ellipse cx="32" cy="40" rx="24" ry="9" fill="#07080b" /><rect x="8" y="28" width="48" height="12" fill="#0e1016" />
    <path d="M8 30 L56 30" stroke="#20242d" style={{ strokeWidth: 1 }} /><ellipse cx="32" cy="28" rx="24" ry="9" fill="#2c313c" />
    <ellipse cx="32" cy="28" rx="17" ry="6" fill="none" stroke="#4d5465" style={{ strokeWidth: 1.2 }} />
    <text x="32" y="31" textAnchor="middle" fill="#f2c14e" style={{ fontFamily: OSWALD, fontSize: 9, fontWeight: 700 }}>ASA</text>
    <path d="M14 24 Q22 20 32 20" fill="none" stroke="rgba(255, 255, 255, .25)" style={{ strokeWidth: 2, strokeLinecap: 'round' }} />
  </> },
  { id: 'skates', name: 'Коньки', art: <>
    <path d="M12 12 L30 10 Q34 22 44 26 Q56 28 56 38 L56 44 L12 44 Z" fill="#1b1f2a" /><path d="M12 12 L30 10 L31 14 L12 16 Z" fill="#f2c14e" />
    <path d="M22 20 L32 18 M22 25 L34 23 M22 30 L38 28" stroke="#f4f7fc" style={{ strokeWidth: 2, strokeLinecap: 'round' }} />
    <path d="M44 26 Q52 28 55 34" fill="none" stroke="#3a4152" style={{ strokeWidth: 2 }} /><rect x="14" y="44" width="40" height="5" fill="#c9d3e6" />
    <path d="M8 50 L56 50 Q60 50 60 54 L10 54 Q6 54 8 50 Z" fill="#9aa6bc" /><path d="M10 51 L54 51" stroke="#ffffff" style={{ strokeWidth: 1.2 }} />
  </> },
  { id: 'helmet', name: 'Шлем', art: <>
    <path d="M10 38 Q8 12 32 10 Q56 12 54 38 L54 44 L10 44 Z" fill="#1f4fbf" /><path d="M14 22 Q32 8 50 22" fill="none" stroke="#f2c14e" style={{ strokeWidth: 5 }} />
    <path d="M12 36 L52 36 L50 48 Q32 54 14 48 Z" fill="rgba(150, 200, 255, .75)" stroke="#c9d3e6" style={{ strokeWidth: 1.5 }} />
    <path d="M18 38 L30 38" stroke="#ffffff" style={{ strokeWidth: 2, strokeLinecap: 'round' }} />
    <circle cx="12" cy="40" r="4" fill="#0d1b3d" /><circle cx="52" cy="40" r="4" fill="#0d1b3d" />
  </> },
  { id: 'jersey', name: 'Свитер', art: <>
    <path d="M20 8 L8 14 L4 28 L14 30 L14 58 L50 58 L50 30 L60 28 L56 14 L44 8 Q40 16 32 16 Q24 16 20 8 Z" fill="#1f4fbf" />
    <path d="M20 8 Q24 16 32 16 Q40 16 44 8" fill="none" stroke="#f2c14e" style={{ strokeWidth: 3 }} />
    <path d="M5 24 L15 26 M49 26 L59 24" stroke="#f2c14e" style={{ strokeWidth: 4 }} /><rect x="14" y="48" width="36" height="4" fill="#f2c14e" />
    <text x="32" y="42" textAnchor="middle" fill="#ffffff" style={{ fontFamily: OSWALD, fontSize: 18, fontWeight: 700 }}>9</text>
  </> },
  { id: 'glove', name: 'Ловушка', art: <>
    <path d="M8 22 Q6 8 22 6 Q34 4 42 12 L56 26 Q60 40 48 50 L22 58 Q10 54 8 40 Z" fill="#f2c14e" /><path d="M38 8 L56 26 L46 32 Z" fill="#d29a2a" />
    <path d="M42 14 L52 24 M38 18 L48 28" stroke="#8a5f12" style={{ strokeWidth: 1.8 }} /><circle cx="26" cy="32" r="11" fill="#d29a2a" />
    <path d="M14 22 Q20 14 30 14" fill="none" stroke="#ffe7a0" style={{ strokeWidth: 3, strokeLinecap: 'round' }} />
    <rect x="12" y="50" width="26" height="9" rx="3" fill="#1f4fbf" />
  </> },
  { id: 'trophy', name: 'Кубок', art: <>
    <path d="M16 8 L48 8 L48 22 Q48 38 32 40 Q16 38 16 22 Z" fill="#f2c14e" /><path d="M20 10 L26 10 L26 30 Q20 26 20 20 Z" fill="#ffe7a0" />
    <path d="M16 12 Q4 12 6 22 Q8 30 18 30" fill="none" stroke="#d29a2a" style={{ strokeWidth: 4 }} />
    <path d="M48 12 Q60 12 58 22 Q56 30 46 30" fill="none" stroke="#d29a2a" style={{ strokeWidth: 4 }} />
    <rect x="28" y="40" width="8" height="8" fill="#d29a2a" /><rect x="18" y="48" width="28" height="10" rx="2" fill="#1f4fbf" />
    <rect x="22" y="51" width="20" height="3" fill="#f2c14e" />
  </> },
  { id: 'medal', name: 'Медаль', art: <>
    <path d="M20 4 L30 4 L36 26 L28 28 Z" fill="#1f4fbf" /><path d="M44 4 L34 4 L28 26 L36 28 Z" fill="#c0392b" />
    <circle cx="32" cy="42" r="17" fill="#f2c14e" /><circle cx="32" cy="42" r="12" fill="#d29a2a" />
    <path d="M32 33 L34.6 39 L41 39.4 L36 43.4 L37.8 49.6 L32 46 L26.2 49.6 L28 43.4 L23 39.4 L29.4 39 Z" fill="#ffe7a0" />
  </> },
  { id: 'whistle', name: 'Свисток', art: <>
    <path d="M44 22 Q52 6 40 6 Q30 8 34 18" fill="none" stroke="#e8792b" style={{ strokeWidth: 3, strokeLinecap: 'round' }} />
    <path d="M8 36 A14 14 0 1 0 36 36 L58 36 L58 24 L22 24 A14 14 0 0 0 8 36 Z" fill="#c9d3e6" stroke="#8a96ad" style={{ strokeWidth: 1.5 }} />
    <path d="M24 26 L56 26" stroke="#ffffff" style={{ strokeWidth: 2 }} /><circle cx="22" cy="38" r="5" fill="#26314d" />
    <rect x="40" y="24" width="4" height="6" fill="#8a96ad" />
  </> },
  { id: 'goal', name: 'Ворота', art: <>
    <rect x="12" y="16" width="40" height="34" fill="#1d2849" />
    <path d="M12 22 L52 22 M12 28 L52 28 M12 34 L52 34 M12 40 L52 40 M12 46 L52 46 M18 16 L18 50 M24 16 L24 50 M30 16 L30 50 M36 16 L36 50 M42 16 L42 50 M48 16 L48 50"
      stroke="rgba(255, 255, 255, .45)" style={{ strokeWidth: 1 }} />
    <path d="M10 52 L10 14 L54 14 L54 52" fill="none" stroke="#d7262e" style={{ strokeWidth: 5, strokeLinejoin: 'round' }} />
    <path d="M6 54 L58 54" stroke="#d33a3f" style={{ strokeWidth: 2 }} /><ellipse cx="36" cy="46" rx="5" ry="2" fill="#07080b" />
  </> },
];
const SIZES = [{ id: '4x3', cols: 4, pairs: 6, label: '4×3' }, { id: '4x4', cols: 4, pairs: 8, label: '4×4' }, { id: '5x4', cols: 5, pairs: 10, label: '5×4' }] as const;
type SizeId = typeof SIZES[number]['id'];
type Card = { id: number; face: Face; open: boolean; done: boolean };

const SIZE_KEY = 'asa.memory.size';
const bestKey = (s: SizeId) => `asa.memory.best.${s}`;
const isSize = (v: unknown): v is SizeId => SIZES.some(s => s.id === v);
const sizeOf = (id: SizeId) => SIZES.find(s => s.id === id) ?? SIZES[1];
const readBest = (s: SizeId) => { try { return Number(localStorage.getItem(bestKey(s))) || 0; } catch { return 0; } };
const shuffle = <T,>(xs: T[]) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const deal = (pairs: number): Card[] => {
  const faces = shuffle(FACES).slice(0, pairs);
  return shuffle([...faces, ...faces]).map((face, id) => ({ id, face, open: false, done: false }));
};
const fmt = (ms: number) => { const t = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const haptic = (kind: 'success' | 'error') => { try { (window as any).Telegram?.WebApp?.HapticFeedback?.notificationOccurred(kind); } catch { /* no haptics */ } };
const CONFETTI = ['#f2c14e', '#8fb4ff', '#e8792b', '#ffffff', '#3f6ff0'];

export default function Memory() {
  const [sizeId, setSizeId] = useState<SizeId>(() => { try { const v = localStorage.getItem(SIZE_KEY); return isSize(v) ? v : '4x4'; } catch { return '4x4'; } });
  const size = sizeOf(sizeId);
  const [cards, setCards] = useState<Card[]>(() => deal(size.pairs));
  const [picked, setPicked] = useState<number[]>([]);
  const [combo, chain] = useState({run:0,peak:0});
  const [tries, setTries] = useState(0);
  const [started, setStarted] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [shake, setShake] = useState<number[]>([]);
  const [miss, setMiss] = useState<number[]>([]);
  const [win, setWin] = useState(false);
  useDrill('memory', win);
  const [round, setRound] = useState(0);
  const [best, setBest] = useState(() => readBest(sizeId));
  const [newBest, setNewBest] = useState(false);
  const lock = useRef(false);
  const timers = useRef<number[]>([]);

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  const clearTimers = () => { timers.current.forEach(t => window.clearTimeout(t)); timers.current = []; };
  useEffect(() => clearTimers, []);
  useEffect(() => { try { localStorage.setItem(SIZE_KEY, sizeId); } catch { /* ok */ } }, [sizeId]);

  const allDone = cards.length > 0 && cards.every(c => c.done);
  useEffect(() => {
    if (!started || allDone) return;
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [started, allDone]);

  function newGame(next: SizeId = sizeId) {
    clearTimers(); lock.current = false;
    setSizeId(next); setCards(deal(sizeOf(next).pairs)); setPicked([]); setTries(0); chain({run:0,peak:0}); setStarted(null); setNow(0);
    setShake([]); setMiss([]); setWin(false); setNewBest(false); setRound(r => r + 1); setBest(readBest(next));
  }

  function flip(i: number) {
    if (lock.current || win) return;
    const c = cards[i]; if (!c || c.open || c.done) return;
    const t = Date.now();
    if (!started) setStarted(t);
    setNow(t);
    const opened = cards.map((x, j) => j === i ? { ...x, open: true } : x);
    const pick = [...picked, i];
    if (pick.length < 2) { setCards(opened); setPicked(pick); return; }
    const [a, b] = pick;
    const n = tries + 1;
    setTries(n); setPicked([]);
    if (opened[a].face.id === opened[b].face.id) {
      const done = opened.map((x, j) => j === a || j === b ? { ...x, done: true } : x);
      chain(x=>({run:x.run+1,peak:Math.max(x.peak,x.run+1)}));
      setCards(done);
      if (done.every(x => x.done)) {
        setNow(t);
        const record = !best || n < best;
        if (record) { setBest(n); try { localStorage.setItem(bestKey(sizeId), String(n)); } catch { /* ok */ } }
        setNewBest(record);
        haptic('success');
        later(() => setWin(true), 700);
      }
      return;
    }
    chain(x=>({...x,run:0}));
    setCards(opened);
    lock.current = true;
    later(() => setMiss([a, b]), 300);
    later(() => setShake([a, b]), 460);
    later(() => {
      setCards(cs => cs.map((x, j) => j === a || j === b ? { ...x, open: false } : x));
      setShake([]); setMiss([]); lock.current = false;
    }, 1000);
  }

  const elapsed = started ? (now || Date.now()) - started : 0;
  const donePairs = cards.filter(c => c.done).length / 2;
  const hint = win ? 'Готово' : started ? 'Открой две карты. Пара остаётся открытой.' : 'Нажми любую карту, чтобы начать. Время пойдёт с первой карты.';

  return <section className="asa-hut hut-game pzg pzg-memory">
    <HutGameHead kicker="Найди все пары" title="Память карт">
      <span className="pzg-best" aria-label={`Рекорд ${size.label}: ${best ? `${best} попыток` : 'нет'}`}>
        <small>Рекорд {size.label}</small><b>{best ? `${best} попыт.` : 'нет'}</b>
      </span>
    </HutGameHead>

    <div className="pzg-body">
      <div className="pzg-seg" role="group" aria-label="Размер поля" style={{ '--n': SIZES.length } as CSSProperties}>
        {SIZES.map(s => <button key={s.id} type="button" className="pzg-chip" aria-pressed={sizeId === s.id} onClick={() => newGame(s.id)}>{s.label}</button>)}
      </div>
      <div className="pzg-stats" style={{ '--n': 3 } as CSSProperties}>
        <div className="pzg-stat"><span>Попытки</span><b>{tries}</b></div>
        <div className="pzg-stat"><span>Время</span><b>{fmt(elapsed)}</b></div>
        <div className="pzg-stat"><span>{combo.run>1?'Серия ×'+combo.run:'Пары'}</span><b key={donePairs} className="gold">{donePairs} / {size.pairs}</b></div>
      </div>

      <div className="pzg-mm-board" data-cols={size.cols} style={{ '--cols': size.cols } as CSSProperties}>
        {cards.map((c, i) => {
          const shown = c.open || c.done;
          const fx = shake.includes(i) ? 'shake' : c.done ? 'match' : '';
          const tilt = miss[0] === i ? 'l' : miss[1] === i ? 'r' : undefined;
          return <button key={`${round}-${c.id}`} type="button" className="pzg-mm-card" data-shown={shown} data-done={c.done} data-miss={tilt}
            style={{ animationDelay: `${i * 25}ms` }} aria-label={shown ? `Карта: ${c.face.name}${c.done ? ', пара найдена' : ''}` : `Закрытая карта ${i + 1}`}
            aria-disabled={c.done || undefined} onClick={() => flip(i)}>
            <span className={`pzg-mm-fx ${fx}`}>
              <span className="pzg-mm-flip">
                <span className="pzg-mm-back" aria-hidden="true"><span className="pzg-mm-emblem">ASA</span></span>
                <span className="pzg-mm-face" aria-hidden="true">
                  <svg viewBox="0 0 64 64">{c.face.art}</svg>
                  <span className="pzg-mm-name">{c.face.name}</span>
                  {c.done && <span className="pzg-mm-shine" />}
                </span>
              </span>
            </span>
          </button>;
        })}
      </div>

      <div className="pzg-foot">
        <span className="pzg-hint" aria-live="polite">{hint}</span>
        <button type="button" className="pzg-cta" onClick={() => newGame()}>Новая раскладка</button>
      </div>
      <p className="hg-note pzg-note">Совпали — остаются, нет — закрываются. Тренировка без XP и монет.</p>

      {win && <div className="pzg-overlay" role="dialog" aria-modal="true" aria-label="Все пары найдены">
        {Array.from({ length: 14 }, (_, k) => <span key={k} className="pzg-confetti" aria-hidden="true"
          style={{ left: `${((12 + k * 27) / 390) * 100}%`, width: k % 3 === 0 ? 10 : 7, background: CONFETTI[k % CONFETTI.length], animationDelay: `${(k * 173) % 1400}ms` }} />)}
        <div className="pzg-overlay-in">
          <span className="pzg-rise pzg-ov-kicker">Все пары найдены</span>
          <span className="pzg-rise pzg-ov-big">{tries}</span>
          <span className="pzg-rise pzg-ov-mid">попыток за {fmt(elapsed)} · подряд {combo.peak}</span>
          <span className="pzg-rise pzg-ov-note">{newBest ? `Новый рекорд на поле ${size.label}` : `Рекорд на поле ${size.label}: ${best || tries} попыток`}</span>
          <button type="button" className="pzg-cta gold big" onClick={() => newGame()} autoFocus>Ещё раз</button>
        </div>
      </div>}
    </div>
  </section>;
}
