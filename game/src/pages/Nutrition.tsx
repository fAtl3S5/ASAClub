import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, CheckCircle2, ChevronRight, RotateCcw } from 'lucide-react';
import { api, type NutritionResult } from '../api/client';
import FunctionToolHeader from '../components/FunctionToolHeader';
import { useShellPlayer } from '../components/ShellPlayer';
import { StateField, StateTabs, StateTrend, stateDate, type StateView } from '../components/AthleteStateUI';
import type { Field } from '../health/config';
import { useWorkspaceScroll } from '../health/useWorkspaceScroll';
import '../health-workspace.css';

type Plan = Awaited<ReturnType<typeof api.nutritionHistory>>[number];
const initial: Record<string, string> = { sex:'male', age:'', height_cm:'', weight_kg:'', goal:'maintain', training_frequency:'moderate', trainings_per_week:'', position:'', body_fat_pct:'', restrictions:'', allergies:'', meals_per_day:'4', pace:'medium' };
const fields: Field[] = [
  { key:'sex', label:'Пол', options:[['male','Мужчина'],['female','Женщина']] },
  { key:'age', label:'Возраст, лет', type:'number', min:1, max:100, step:'1' },
  { key:'height_cm', label:'Рост, см', type:'number', min:80, max:250, step:'any' },
  { key:'weight_kg', label:'Вес, кг', type:'number', min:20, max:300, step:'any' },
  { key:'goal', label:'Цель', options:[['maintain','Поддержание'],['cut','Снижение веса'],['bulk','Набор массы']] },
  { key:'training_frequency', label:'Активность', options:[['sedentary','Без тренировок'],['light','1–2 тренировки / неделю'],['moderate','3–5 тренировок / неделю'],['active','6–7 тренировок / неделю'],['very_active','Две тренировки в день']] },
  { key:'meals_per_day', label:'Приёмов пищи', options:[['3','3'],['4','4'],['5','5']] },
  { key:'pace', label:'Темп изменения веса', options:[['slow','Медленный'],['medium','Средний'],['fast','Быстрый']] },
  { key:'position', label:'Амплуа', options:[['','Не указано'],['forward','Нападающий'],['defender','Защитник'],['goalkeeper','Вратарь']] },
  { key:'trainings_per_week', label:'Тренировок в неделю', type:'number', min:0, max:21, step:'1', optional:true },
  { key:'body_fat_pct', label:'Процент жира', type:'number', min:3, max:70, step:'any', optional:true },
];
const metrics: [keyof NutritionResult, string, string][] = [
  ['target_calories','Калории в день','ккал'], ['water_liters','Вода','л'],
  ['protein_g','Белки','г'], ['fat_g','Жиры','г'], ['carbs_g','Углеводы','г'],
  ['bmr','Базовый обмен','ккал'], ['tdee','Суточные расходы','ккал'],
];

function PlanDetails({ plan }: { plan: Partial<NutritionResult> }) {
  return <div className="nutrition-result">
    <dl className="nutrition-metrics">{metrics.filter(([key]) => typeof plan[key] === 'number').map(([key,label,unit]) => <div key={key}><dt>{label}</dt><dd>{Number(plan[key]).toLocaleString('ru-RU', { maximumFractionDigits:1 })}<small>{unit}</small></dd></div>)}</dl>
    {!!plan.sample_menu?.length && <details className="nutrition-detail" open><summary>Пример рациона</summary>{plan.sample_menu.map((meal,i) => <div className="nutrition-meal" key={i}><div><h3>{meal.name}</h3><span>{Math.round(meal.calories)} ккал</span></div><p>{meal.example}</p></div>)}</details>}
    {!!plan.ration?.length && <details className="nutrition-detail"><summary>Продукты и порции</summary>{plan.ration.map((meal,i) => <div className="nutrition-meal" key={i}><h3>{meal.name}</h3><p>{meal.kcal} ккал · Б {meal.protein} · Ж {meal.fat} · У {meal.carbs}</p><dl>{meal.items.map((item,j) => <div key={j}><dt>{item.product}</dt><dd>{item.grams} г · {item.kcal} ккал</dd></div>)}</dl></div>)}</details>}
    {([['recommendations','Рекомендации'],['recovery_notes','Восстановление']] as const).map(([key,title]) => !!plan[key]?.length && <details className="nutrition-detail" key={key}><summary>{title}</summary><ul>{plan[key]!.map((text,i) => <li key={i}>{text}</li>)}</ul></details>)}
  </div>;
}

export default function Nutrition() {
  const player = useShellPlayer();
  const [values, setValues] = useState(initial);
  const [hasIce, setHasIce] = useState(false), [hasGym, setHasGym] = useState(false);
  const [view, setView] = useState<StateView>('entry');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [result, setResult] = useState<NutritionResult | null>(null);
  const workspace = useWorkspaceScroll(view, result !== null);
  const [history, setHistory] = useState<Plan[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true), [historyError, setHistoryError] = useState(''), [retry, setRetry] = useState(0);
  const lock = useRef(false);
  const adult = Number(values.age) >= 18 && !(player?.user?.age != null && player.user.age < 18);
  useEffect(() => { if (!adult) setValues(v => ({ ...v, goal:'maintain' })); }, [adult]);
  useEffect(() => {
    let alive = true;
    setHistoryLoading(true); setHistoryError('');
    api.nutritionHistory().then(rows => { if (alive) setHistory(rows); })
      .catch(e => { if (alive) setHistoryError(e.message); })
      .finally(() => { if (alive) setHistoryLoading(false); });
    return () => { alive = false; };
  }, [retry]);
  function change(key: string, value: string) { setValues(v => ({ ...v, [key]:value })); setError(''); setNotice(''); }
  function field(key: string) {
    const item = fields.find(f => f.key === key)!;
    return <StateField key={key} field={key === 'goal' && !adult ? { ...item, options:item.options!.slice(0,1) } : item} value={values[key]} onChange={value => change(key,value)} />;
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || result || !event.currentTarget.reportValidity()) return;
    lock.current = true; setBusy(true); setError(''); setNotice('');
    try {
      const saved = await api.saveNutrition({
        sex:values.sex, age:Number(values.age), height_cm:Number(values.height_cm), weight_kg:Number(values.weight_kg),
        goal:adult ? values.goal : 'maintain', training_frequency:values.training_frequency,
        trainings_per_week:values.trainings_per_week !== '' ? Number(values.trainings_per_week) : undefined,
        position:values.position || undefined, has_ice:hasIce, has_gym:hasGym,
        body_fat_pct:values.body_fat_pct !== '' ? Number(values.body_fat_pct) : undefined,
        restrictions:values.restrictions.trim() || undefined, allergies:values.allergies.trim() || undefined,
        meals_per_day:Number(values.meals_per_day), pace:values.goal === 'maintain' ? undefined : values.pace,
      });
      if ('mode' in saved) setNotice(saved.notice); else setResult(saved);
      setRetry(n => n + 1);
    } catch (e) { setError((e as Error).message); }
    finally { lock.current = false; setBusy(false); }
  }
  // The API returns newest plans first. Keep the latest plan for each chart date.
  const daily = [...new Map([...history].reverse().map(row => [row.date.slice(0,10),row])).entries()].sort(([a],[b]) => a.localeCompare(b));
  return <div ref={workspace} className="sport-page health-page function-measurement athlete-state-page health-workspace nutrition-page asa-hut hf hf-tool" data-kind="nutrition">
    <FunctionToolHeader id="nutrition" compact description="Параметры, расчёт и сохранённые планы" />
    <StateTabs view={view} onChange={setView} disabled={busy} />
    {view === 'entry' && <section className="sport-section">
      {result ? <>
        <div className="state-saved-heading"><CheckCircle2 size={28}/><div><h2 role="status">План сохранён</h2><p>{result.goal}</p></div></div>
        <PlanDetails plan={result}/>
        <button className="state-primary" onClick={() => setView('history')}>Сохранённые планы<ChevronRight size={18}/></button>
        <button className="state-return" onClick={() => setResult(null)}><RotateCcw size={17}/>Изменить параметры</button>
      </> : <form className="health-form nutrition-form" onSubmit={submit}>
        <div className="state-section-heading"><h2>Параметры плана</h2></div>
        <fieldset disabled={busy}>
          <div className="state-fields">{['sex','age','height_cm','weight_kg','goal','meals_per_day','training_frequency'].map(field)}{values.goal !== 'maintain' && field('pace')}</div>
          <details className="nutrition-detail"><summary>Тренировки и состав тела</summary><div className="state-fields">{['position','trainings_per_week','body_fat_pct'].map(field)}</div><div className="nutrition-toggles"><label><input type="checkbox" checked={hasIce} onChange={e => setHasIce(e.target.checked)}/>Тренировки на льду</label><label><input type="checkbox" checked={hasGym} onChange={e => setHasGym(e.target.checked)}/>Тренировки в зале</label></div></details>
          <div className="nutrition-preferences">{[['restrictions','Пищевые ограничения'],['allergies','Аллергии']].map(([key,label]) => <label className="state-field" key={key}><span>{label}<small> · необяз.</small></span><input name={key} maxLength={500} value={values[key]} onChange={e => change(key,e.target.value)}/></label>)}</div>
        </fieldset>
        {error && <p className="state-error" role="alert">{error}</p>}
        {notice && <div className="fn-nutrition-notice" role="status"><p>{notice}</p><Link to="/health/meal">Дневник питания<ChevronRight size={18}/></Link></div>}
        <div className="health-actions"><button className="state-primary" type="submit" disabled={busy}><Check size={18}/>{busy ? 'Сохраняем...' : 'Рассчитать и сохранить'}</button></div>
        <details className="health-guide"><summary>О расчёте</summary><p>Расчётный ориентир, а не индивидуальное назначение. План учитывает введённые параметры. При аллергиях проверяй состав каждого продукта.</p><p>Вес измеряй в одинаковых условиях, рост — без обуви. Для несовершеннолетних доступен дневник питания без расчёта дефицита калорий.</p></details>
      </form>}
    </section>}
    {view !== 'entry' && <section className="sport-section"><div className="state-section-heading"><h2>{view === 'history' ? 'Сохранённые планы' : 'Динамика планов'}</h2><span>Последние {history.length}</span></div>
      {historyLoading ? <p role="status">Загружаем планы...</p> : historyError ? <div className="state-error" role="alert"><p>{historyError}</p><button onClick={() => setRetry(n => n + 1)}>Повторить загрузку</button></div> : view === 'dynamics' ? <StateTrend series={metrics.map(([key,label,unit]) => ({ label,unit,points:daily.filter(([,row]) => typeof (row.full?.[key] ?? row[key as keyof Plan]) === 'number').map(([day,row]) => ({ day,value:Number(row.full?.[key] ?? row[key as keyof Plan]) })) }))}/> : history.length ? <div className="nutrition-history">{history.map((row,i) => <details className="nutrition-detail" key={row.date + i}><summary><time>{stateDate(row.date.slice(0,10))}</time><span>{row.goal}</span><strong>{row.target_calories} ккал</strong></summary><PlanDetails plan={{ ...row, ...row.full }}/></details>)}</div> : <div className="state-empty"><h2>Пока нет планов</h2><p>Сохрани первый расчёт, и он появится здесь.</p></div>}
    </section>}
    <Link className="state-return" to="/functions/nutrition">Питание и вода<ChevronRight size={17}/></Link>
  </div>;
}
