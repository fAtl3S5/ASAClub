import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { healthApi, type HealthRecord } from '../api/health';
import { useHealthDay } from '../components/HealthGate';
import { StateTabs, StateTrend, stateDate, type StateView } from '../components/AthleteStateUI';
import { buildSeries } from '../health/series';
import FunctionToolHeader, { ToolEmblem } from '../components/FunctionToolHeader';
import { findFunction } from '../health/catalog';

type Game = 'reaction' | 'sequence' | 'numbers';
type Phase = 'idle' | 'wait' | 'go' | 'show' | 'answer' | 'result';
const names = { reaction: 'Реакция', sequence: 'Последовательность', numbers: 'Память чисел' };
const randomTile = () => Math.floor(Math.random() * 9);

export default function Cognitive() {
  const today = useHealthDay();
  const [search, setSearch] = useSearchParams();
  const requestedGame = search.get('game');
  const selectedGame: Game = requestedGame === 'sequence' || requestedGame === 'numbers' ? requestedGame : 'reaction';
  const [game, setGame] = useState<Game>('reaction');
  const [phase, setPhase] = useState<Phase>('idle');
  const [notice, setNotice] = useState('');
  const [score, setScore] = useState<number | null>(null);
  const [times, setTimes] = useState<number[]>([]);
  const [sequence, setSequence] = useState<number[]>([]);
  const [lit, setLit] = useState<number | null>(null);
  const [cursor, setCursor] = useState(0);
  const [level, setLevel] = useState(1);
  const [digits, setDigits] = useState('');
  const [answer, setAnswer] = useState('');
  const [source, setSource] = useState('Мое устройство');
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [view, setView] = useState<StateView>('entry');
  const saveLock = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const frame = useRef(0), started = useRef(0), requestId = useRef(crypto.randomUUID());
  const attempt = useRef(0);
  function clearTimers() { timers.current.forEach(clearTimeout); timers.current = []; cancelAnimationFrame(frame.current); }
  function later(action: () => void, ms: number) { timers.current.push(setTimeout(action, ms)); }
  async function load() {
    setHistoryError('');
    try { setRecords((await healthApi.history('cognitive',0)).items); }
    catch (e) { setHistoryError((e as Error).message); }
  }
  useEffect(() => {
    void load();
    const hide = () => { if (document.hidden) { clearTimers(); setPhase('idle'); setScore(null); setNotice('Попытка отменена: приложение было свернуто.'); } };
    document.addEventListener('visibilitychange', hide);
    return () => { clearTimers(); document.removeEventListener('visibilitychange', hide); };
  }, []);
  useEffect(() => { reset(selectedGame); }, [selectedGame]);
  function finish(value: number) { clearTimers(); setScore(value); setPhase('result'); setSaved(false); requestId.current = crypto.randomUUID(); }
  function reset(next = game) { clearTimers(); attempt.current += 1; setGame(next); setPhase('idle'); setNotice(''); setScore(null); setTimes([]); setLevel(1); setCursor(0); setLit(null); setAnswer(''); setError(''); setSaved(false); setSaving(false); }
  function reaction() {
    setNotice(''); setPhase('wait');
    later(() => { frame.current = requestAnimationFrame(() => { started.current = performance.now(); setPhase('go'); }); }, 1500 + Math.random() * 2500);
  }
  function reactionTap() {
    if (phase === 'wait') { clearTimers(); setPhase('idle'); setTimes([]); setNotice('Слишком рано. Начни новую серию из пяти попыток.'); return; }
    if (phase !== 'go') return;
    const elapsed = Math.round(performance.now() - started.current);
    if (elapsed < 80 || elapsed > 10000) { reset(); setNotice('Попытка вне диапазона теста. Повтори без отвлечений.'); return; }
    const next = [...times, elapsed]; setTimes(next);
    if (next.length === 5) finish([...next].sort((a,b) => a-b)[2]); else reaction();
  }
  function playback(items: number[]) {
    clearTimers(); setSequence(items); setCursor(0); setPhase('show'); setLit(null);
    items.forEach((tile,index) => { later(() => setLit(tile), index*850 + 400); later(() => setLit(null), index*850 + 950); });
    later(() => setPhase('answer'), items.length*850 + 400);
  }
  function tileTap(tile: number) {
    if (phase !== 'answer') return;
    if (tile !== sequence[cursor]) { finish(sequence.length - 1); return; }
    if (cursor + 1 === sequence.length) {
      if (sequence.length >= 20) { finish(20); return; }
      playback([...sequence, randomTile()]);
    } else setCursor(n => n + 1);
  }
  function numberRound(length: number) {
    clearTimers(); setLevel(length); setAnswer('');
    setDigits(Array.from({length}, (_,i) => String(i === 0 ? 1 + Math.floor(Math.random()*9) : Math.floor(Math.random()*10))).join(''));
    setPhase('show'); later(() => setPhase('answer'), 1500 + length*400);
  }
  function start() { reset(); if (game === 'reaction') reaction(); else if (game === 'sequence') playback([randomTile()]); else numberRound(1); }
  async function save() {
    if (score === null || !source.trim() || saveLock.current || saved) return;
    saveLock.current = true;
    setSaving(true); setError('');
    const currentAttempt = attempt.current;
    try { await healthApi.save({ request_id:requestId.current, day:today, data:{kind:'cognitive',game,score,trials:game==='reaction'?5:Math.max(1,game==='sequence'?sequence.length:level),source:source.trim()} }); if (attempt.current === currentAttempt) setSaved(true); await load(); }
    catch(e) { if (attempt.current === currentAttempt) setError((e as Error).message); }
    finally { saveLock.current = false; if (attempt.current === currentAttempt) setSaving(false); }
  }
  const entry = findFunction(game)!;
  return <div className="sport-page health-page function-measurement athlete-state-page cognitive-page asa-hut hf hf-tool" data-kind="cognitive"><FunctionToolHeader id={game} compact />
    <StateTabs view={view} disabled={saving} onChange={next => { if (phase !== 'idle' && phase !== 'result') reset(); setView(next); }} />
    <section className="sport-section" hidden={view !== 'entry'}><div className="health-tabs">{(Object.keys(names) as Game[]).map(key => <button disabled={saving} aria-pressed={game===key} key={key} onClick={() => { if (key === game) reset(key); else setSearch({ game:key }); }}>{names[key]}</button>)}</div>
      <details className="health-guide"><summary>Правила и точность</summary><p>Реакция: дождись зеленого сигнала, затем нажми. Результат — медиана пяти попыток. Последовательность: повторяй подсвеченные клетки. Числа: запомни число и введи его после исчезновения.</p><p>Это самостоятельные упражнения ASA, не сервис Human Benchmark. Задержка экрана и ввода влияет на результат. Сравнивай себя на одном устройстве. Тест не измеряет интеллект и не диагностирует состояние здоровья. При сворачивании попытка отменяется. Наград за результат нет.</p></details>
      {notice && <p role="status" className="sport-inline-state">{notice}</p>}
      <div className="cognitive-stage">
        {phase==='idle' && <><ToolEmblem icon={entry.tool.icon} color={entry.group.color} /><button onClick={start} className="sport-solid-button">Начать</button></>}
        {game==='reaction' && (phase==='wait'||phase==='go') && <button className={'reaction-target is-'+phase} onPointerDown={e => { e.preventDefault(); reactionTap(); }} onKeyDown={e => { if (!e.repeat && (e.key===' '||e.key==='Enter')) { e.preventDefault(); reactionTap(); } }}>{phase==='go' ? 'Нажми сейчас' : 'Жди зеленого сигнала'}<small>{times.length} / 5</small></button>}
        {game==='sequence' && (phase==='show'||phase==='answer') && <><p>{phase==='show'?'Запомни':'Повтори'} · уровень {sequence.length}</p><div className="memory-grid">{Array.from({length:9},(_,i)=><button key={i} disabled={phase!=='answer'} className={lit===i?'is-lit':''} aria-label={'Клетка '+(i+1)} onClick={()=>tileTap(i)} />)}</div></>}
        {game==='numbers' && phase==='show' && <strong className="memory-number">{digits}</strong>}
        {game==='numbers' && phase==='answer' && <form onSubmit={e=>{e.preventDefault(); if(answer===digits){if(level>=12)finish(12);else numberRound(level+1);}else finish(level-1);}}><label>Какое число было показано?<input autoFocus autoComplete="off" inputMode="numeric" pattern="[0-9]+" required maxLength={12} value={answer} onChange={e=>setAnswer(e.target.value)}/></label><button className="sport-solid-button">Проверить</button></form>}
        {phase==='result' && <><p>Результат</p><strong className="memory-number">{score} {game==='reaction'?'мс':'ур.'}</strong><label>Устройство для сравнения<input maxLength={120} required value={source} onChange={e=>setSource(e.target.value)}/></label>{game==='reaction' && <p>{times.join(' · ')} мс</p>}<div className="health-actions"><button className="sport-solid-button" disabled={saving||saved||!source.trim()} onClick={save}>{saved?'Сохранено':saving?'Сохраняем...':'Сохранить результат'}</button><button className="health-outline" disabled={saving} onClick={()=>reset()}>Еще раз</button></div></>}
      </div>{error && <p role="alert" className="health-error">{error}</p>}
      {phase!=='idle' && phase!=='result' && <button className="health-outline" onClick={()=>reset()}>Отменить попытку</button>}
    </section><section className="sport-section" hidden={view === 'entry'}><div className="state-section-heading"><h2>{view === 'dynamics' ? 'Моя динамика' : 'Результаты упражнений'}</h2></div>{historyError?<p role="alert">{historyError}<button className="sport-text-link" onClick={load}>Повторить</button></p>:view === 'dynamics' ? <StateTrend series={buildSeries(records.filter(r=>r.data.game===game))}/> : <div className="health-records">{records.filter(r=>r.data.game===game).map(row=><article className="health-record" key={row.id}><header><time>{stateDate(row.day)}</time><b>{String(row.data.score)} {game === 'reaction' ? 'мс' : 'ур.'}</b></header><p>{String(row.data.source)}</p></article>)}{!records.some(r=>r.data.game===game)&&<p className="state-empty">Пока нет сохранённых результатов.</p>}</div>}</section>
  </div>;
}
