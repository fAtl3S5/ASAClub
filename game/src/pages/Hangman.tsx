import { useDrill } from '../games/useDrill';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Lightbulb, RotateCcw, Trophy } from 'lucide-react';
import HutGameHead, { HutResult } from '../components/HutGameHead';
import { WORDS } from '../games/hangmanWords';
import HangmanArena from '../components/HangmanArena';
import '../logic-games.css';
import '../hangman-refresh.css';

// «Виселица» по-хоккейному: guess a hockey term letter by letter. Every miss drops another puck on the goalie —
// seven and he is buried. A hint (the definition) is free after the first miss. Streak of wins is kept on the phone.

const ALPHABET = 'абвгдежзийклмнопрстуфхцчшщъыьэюя';
const MAX = 7, STREAK_KEY = 'asa.hangman.streak', BEST_KEY = 'asa.hangman.best';
const pick = (not?: string) => { const pool = WORDS.filter(w => w[0] !== not); return pool[Math.floor(Math.random() * pool.length)] ?? WORDS[0]; };
const read = (k: string) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } };
const norm = (ch: string) => ch === 'ё' ? 'е' : ch;
const haptic = (fn: (h: any) => void) => { try { const h = (window as any).Telegram?.WebApp?.HapticFeedback; if (h) fn(h); } catch { /* no haptics */ } };

export default function Hangman() {
  const [[word, hint], setWord] = useState<[string, string]>(() => pick());
  const [tried, setTried] = useState<Set<string>>(new Set());
  const [showHint, setShowHint] = useState(false);
  const [streak, setStreak] = useState(() => read(STREAK_KEY));
  const [best, setBest] = useState(() => read(BEST_KEY));
  const [say, setSay] = useState('');
  const resultRef = useRef<HTMLDivElement>(null);
  const letters = useMemo(() => word.split('').map(norm), [word]);
  const misses = [...tried].filter(l => !letters.includes(l)).length;
  const won = letters.every(l => tried.has(l) || !/[а-я]/.test(l));
  const lost = misses >= MAX;
  const over = won || lost;
  useDrill('hangman', over);

  useEffect(() => {
    if (!over) return;
    const s = won ? streak + 1 : 0;
    setStreak(s); try { localStorage.setItem(STREAK_KEY, String(s)); } catch { /* ok */ }
    if (s > best) { setBest(s); try { localStorage.setItem(BEST_KEY, String(s)); } catch { /* ok */ } }
    haptic(h => h.notificationOccurred(won ? 'success' : 'error'));
    const t = window.setTimeout(() => resultRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 700);
    return () => window.clearTimeout(t);
  }, [over]);   // eslint-disable-line react-hooks/exhaustive-deps

  function guess(l: string) {
    if (over || tried.has(l)) return;
    const hit = letters.includes(l);
    setTried(t => new Set(t).add(l));
    setSay(hit ? `Есть буква ${l.toUpperCase()}` : `Нет буквы ${l.toUpperCase()}. Промахов ${misses + 1} из ${MAX}`);
    haptic(h => h.impactOccurred(hit ? 'light' : 'medium'));
  }
  function next() { setWord(w => pick(w[0])); setTried(new Set()); setShowHint(false); setSay(''); }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { const l = norm(e.key.toLowerCase()); if (/^[а-я]$/.test(l)) guess(l); };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  });   // eslint-disable-line react-hooks/exhaustive-deps

  const n = word.length;
  const hintOpen = showHint || misses > 0 || over;
  const wordLabel = 'Слово: ' + word.split('').map(ch => { const l = norm(ch); return !/[а-я]/.test(l) ? 'дефис' : tried.has(l) || lost ? ch.toUpperCase() : 'пусто'; }).join(', ');

  return <section className="asa-hut hut-game lgc lgc-hm" data-state={won ? 'win' : lost ? 'loss' : 'play'}>
    <HutGameHead kicker="Хоккейные слова" title="Виселица">
      <span className="lgc-hm-streak" aria-label={`Серия побед ${streak}, рекорд ${best}`}>
        <small>Серия<span className="lgc-wide"> побед</span></small><b>{streak}</b>{best > 0 && <small className="best">рекорд {best}</small>}
      </span>
      <button className="hg-icon" onClick={next} aria-label="Другое слово" title="Другое слово"><RotateCcw size={20} /></button>
    </HutGameHead>

    <div className="hm-rules"><span>Как играть</span><p>Нажимай буквы и открой хоккейное слово. Можно ошибиться <b>6 раз</b> — седьмой промах завершит раунд.</p></div>

    <HangmanArena misses={misses} won={won} lost={lost} />

    <div className="hm-word-caption"><span>{letters.filter(l => /[а-я]/.test(l)).length} букв · Ё = Е</span><b>{over ? won ? 'Отличный сейв!' : 'Попробуй ещё' : `Ошибок осталось: ${MAX - misses}`}</b></div>
    <div className="lgc-hm-word" role="img" aria-label={wordLabel} style={{ '--n': n } as CSSProperties} data-size={n > 9 ? 's' : n > 7 ? 'm' : 'l'}>
      {word.split('').map((ch, i) => { const l = norm(ch), isLetter = /[а-я]/.test(l), got = isLetter && tried.has(l);
        const state = !isLetter ? 'sep' : got ? 'open' : lost ? 'missed' : 'blank';
        return <span key={`${word}${i}`} className="lgc-hm-tile" data-state={state} style={{ '--i': i } as CSSProperties}>{state === 'blank' ? '' : ch}</span>; })}
    </div>

    <div className="lgc-hm-hint" data-open={hintOpen}>
      <Lightbulb size={22} aria-hidden="true" />
      {hintOpen ? <p><b>Подсказка.</b> {hint}</p>
        : <p className="closed"><span>Нужна помощь?<br /><small>Подсказка бесплатная</small></span><button type="button" className="lgc-hm-hint-btn" onClick={() => setShowHint(true)} aria-label="Показать подсказку">Подсказка</button></p>}
    </div>

    {over ? <div className="lgc-hm-result" ref={resultRef}>
      <HutResult tone={won ? 'win' : 'loss'} title={won ? 'Слово угадано' : 'Вратаря завалило'} detail={<><Trophy size={14} aria-hidden="true" /> {won ? <>Серия <b className="ah-num">{streak}</b>{best > streak ? ` · рекорд ${best}` : ' · рекорд!'}</> : <>Это было «{word}». Серия сброшена.</>}</>}>
        <button className={`ah-btn ${won ? 'gold' : 'primary'}`} onClick={next}><RotateCcw size={20} />Следующее слово</button>
      </HutResult>
    </div> : <div className="lgc-hm-keys" role="group" aria-label="Буквы">
      {ALPHABET.split('').map(l => {
        const used = tried.has(l), ok = used && letters.includes(l);
        return <button key={l} type="button" className="lgc-hm-key" disabled={used} data-state={used ? (ok ? 'hit' : 'miss') : ''} onClick={() => guess(l)}
          aria-label={`буква ${l.toUpperCase()}${used ? (ok ? ', есть в слове' : ', нет в слове') : ''}`}>{l}</button>;
      })}
    </div>}
    <p className="lgc-sr" aria-live="polite">{say}</p>
    {!over && <div className="hm-key-legend"><span><i /> Буква есть</span><span><i /> Буквы нет</span></div>}
    <p className="hg-note lgc-note">Каждый промах добавляет шайбу на лёд. Тренировка без XP и монет.</p>
  </section>;
}
