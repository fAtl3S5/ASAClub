import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, CheckCircle2 } from 'lucide-react';
import { api, type HabitsResult } from '../api/client';
import FunctionToolHeader from '../components/FunctionToolHeader';
import { StateTabs, StateField, StateScale, StateTrend, stateDate, type StateView } from '../components/AthleteStateUI';
import type { Field } from '../health/config';

const fields: Field[] = [
  {key:'sleep_hours',label:'Сон, часов',type:'number',min:0,max:24,step:'any'},
  {key:'calories',label:'Калории, ккал',type:'number',min:0,max:20000,step:'any'},
  {key:'protein',label:'Белок, г',type:'number',min:0,max:2000,step:'any'},
  {key:'water_liters',label:'Вода, л',type:'number',min:0,max:30,step:'any'},
  {key:'steps',label:'Шаги за день',type:'number',min:0,max:200000,step:'1'},
];
const scales = [['sleep_quality','Качество сна'],['energy','Энергия'],['fatigue','Усталость']] as const;
const breakdownLabels: Record<string,string> = {sleep:'Сон',sleep_quality:'Качество сна',nutrition:'Питание',water:'Вода',activity:'Активность',energy:'Энергия'};
type HabitLog = Awaited<ReturnType<typeof api.habitsHistory>>[number];
const blank = () => Object.fromEntries([...fields.map(f=>f.key),...scales.map(([key])=>key)].map(key=>[key,'']));
export default function Habits() {
  const [view,setView] = useState<StateView>('entry');
  const [values,setValues] = useState(blank);
  const [workout,setWorkout] = useState(false), [workoutType,setWorkoutType] = useState(''), [comment,setComment] = useState('');
  const [busy,setBusy] = useState(false), [error,setError] = useState('');
  const [result,setResult] = useState<HabitsResult|null>(null);
  const [history,setHistory] = useState<HabitLog[]>([]), [historyError,setHistoryError] = useState(''), [loading,setLoading] = useState(true), [retry,setRetry] = useState(0);
  const lock = useRef(false);
  useEffect(()=>{
    let alive=true; setLoading(true); setHistoryError('');
    api.habitsHistory().then(rows=>{if(alive)setHistory(rows);}).catch(e=>{if(alive)setHistoryError(e.message);}).finally(()=>{if(alive)setLoading(false);});
    return ()=>{alive=false;};
  },[retry]);
  const set = (key:string,value:string)=>{setValues(v=>({...v,[key]:value}));setError('');};
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(lock.current || result || !event.currentTarget.reportValidity())return;
    lock.current=true;setBusy(true);setError('');
    try {
      setResult(await api.saveHabits({...Object.fromEntries(Object.entries(values).map(([key,value])=>[key,Number(value)])),workout_done:workout,workout_type:workout?workoutType.trim()||undefined:undefined,comment:comment.trim()||undefined}));
      setRetry(n=>n+1);
    } catch(e){setError((e as Error).message);} finally{lock.current=false;setBusy(false);}
  }
  const series = [
    {label:'Баллы дня',unit:'/ 100',points:[...history].reverse().map(row=>({day:row.date,value:row.score}))},
    ...fields.map(field=>({label:field.label.split(',')[0],unit:field.label.split(',')[1]?.trim()||'',points:[...history].reverse().map(row=>({day:row.date,value:Number(row[field.key as keyof HabitLog])}))})),
  ];
  return <div className="sport-page health-page function-measurement athlete-state-page asa-hut hf hf-tool" data-kind="habits">
    <FunctionToolHeader id="habits" compact/><StateTabs view={view} onChange={setView} disabled={busy}/>
    {view==='entry' && <section className="sport-section">{result ? <>
      <div className="state-saved-heading"><CheckCircle2 size={28}/><h2 role="status">День сохранён</h2></div>
      <div className="measure-score"><strong>{result.total_score}<small>/ 100</small></strong><p>{result.category.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'').trim()}</p></div>
      <dl className="state-result-values">{Object.entries(result.breakdown).map(([key,value])=><div key={key}><dt>{breakdownLabels[key]||key}</dt><dd>{value} баллов</dd></div>)}</dl>
      <button className="state-primary" onClick={()=>setView('dynamics')}>Посмотреть динамику</button>
      <button className="state-return" onClick={()=>{setResult(null);setValues(blank());setWorkout(false);setWorkoutType('');setComment('');}}>Новая запись</button>
    </> : <form className="health-form" onSubmit={submit}><div className="state-section-heading"><h2>Итоги дня</h2></div><fieldset disabled={busy}>
      <div className="state-fields">{fields.map(field=><StateField key={field.key} field={field} value={values[field.key]} onChange={value=>set(field.key,value)}/>)}</div>
      {scales.map(([key,label])=><StateScale key={key} name={key} label={label} value={values[key]} ends={key==='fatigue'?['Нет усталости','Сильная усталость']:['Низкое','Высокое']} onChange={value=>set(key,value)}/>)}
      <div className="nutrition-toggles"><label><input type="checkbox" checked={workout} onChange={e=>setWorkout(e.target.checked)}/>Тренировка выполнена</label></div>
      {workout && <label className="state-field">Тип тренировки<input name="workout_type" value={workoutType} maxLength={120} onChange={e=>setWorkoutType(e.target.value)}/></label>}
      <details className="state-note-disclosure"><summary>Комментарий</summary><label className="state-field">Заметка к дню<textarea name="comment" value={comment} rows={2} maxLength={1000} onChange={e=>setComment(e.target.value)}/></label></details>
    </fieldset>{error && <p className="state-error" role="alert">{error}</p>}<div className="health-actions"><button className="state-primary" disabled={busy}><Check size={18}/>{busy?'Сохраняем...':'Сохранить день'}</button></div>
    <details className="health-guide"><summary>О дневнике</summary><p>Запиши фактические итоги дня. Баллы — игровая сводка, а не оценка здоровья или индивидуальные нормы питания.</p></details>
    </form>}</section>}
    {view!=='entry' && <section className="sport-section"><div className="state-section-heading"><h2>{view==='dynamics'?'Динамика привычек':'Дневник привычек'}</h2><span>Последние {history.length}</span></div>
      {loading?<p role="status">Загружаем дневник...</p>:historyError?<div className="state-error" role="alert"><p>{historyError}</p><button onClick={()=>setRetry(n=>n+1)}>Повторить загрузку</button></div>:view==='dynamics'?<StateTrend series={series}/>:history.length?<div className="health-records">{history.map((row,i)=><article className="health-record" key={row.date+i}><header><time>{stateDate(row.date)}</time><b>{row.score} / 100</b></header><dl>{[...fields,...scales.map(([key,label])=>({key,label}))].map(field=><div key={field.key}><dt>{field.label}</dt><dd>{String(row[field.key as keyof HabitLog])}</dd></div>)}<div><dt>Тренировка</dt><dd>{row.workout_done?row.workout_type||'Выполнена':'Нет'}</dd></div></dl>{row.comment&&<p>{row.comment}</p>}</article>)}</div>:<div className="state-empty"><h2>Пока нет записей</h2></div>}
    </section>}<Link className="state-return" to="/functions/health">Здоровье и привычки</Link>
  </div>;
}
