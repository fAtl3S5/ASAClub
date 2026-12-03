import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { BookMarked, Camera, Check, ChevronDown, ChevronLeft, ChevronRight, Pencil, Plus, RefreshCw, ScanBarcode, Search, Sparkles, Trash2, X } from 'lucide-react';
import { foodApi, type FoodCatalogItem, type FoodDay, type FoodEntry, type FoodItem, type FoodItemInput, type FoodRecipe, type FoodWeek } from '../api/food';
import FunctionToolHeader from '../components/FunctionToolHeader';
import '../health-workspace.css';
import './food-diary.css';

const BarcodeScanner = lazy(() => import('../components/BarcodeScanner'));

const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
const MEAL_TITLE: Record<string, string> = { breakfast: 'Завтрак', lunch: 'Обед', dinner: 'Ужин', snack: 'Перекус' };
const fmt = (n: number, d = 0) => Number(n).toLocaleString('ru-RU', { maximumFractionDigits: d });
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
const shift = (iso: string, days: number) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10); };
const dayLabel = (iso: string, today: string) => {
  if (iso === today) return 'Сегодня';
  if (iso === shift(today, -1)) return 'Вчера';
  return new Date(iso + 'T12:00:00').toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' });
};
const WEEKDAY = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const plural = (n: number, one: string, few: string, many: string) => n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many;

/** Downscales the photo on the device: faster upload, and the server never needs the full-size original. */
async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error('Не удалось прочитать фото')); i.src = url; });
    const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve) => canvas.toBlob(b => resolve(b ?? file), 'image/jpeg', 0.85));
  } finally { URL.revokeObjectURL(url); }
}

function Macro({ label, value, target, tone }: { label: string; value: number; target?: number | null; tone: string }) {
  const pct = target ? Math.min(100, Math.round(value / target * 100)) : 0;
  return <div className={`fd-macro tone-${tone}`}>
    <span className="fd-macro-head"><b>{label}</b><span>{fmt(value)}{target ? ` / ${fmt(target)}` : ''} г</span></span>
    <span className="fd-bar" aria-hidden="true"><i style={{ width: `${target ? pct : Math.min(100, value / 2)}%` }} /></span>
  </div>;
}

function WeekChart({ week, target, selected, onPick }: { week: FoodWeek; target: number | null | undefined; selected: string; onPick: (day: string) => void }) {
  const top = Math.max(target ?? 0, ...week.days.map(d => d.kcal), 1);
  return <section className="fd-week" aria-label="Калории за неделю">
    <header className="fd-week-head">
      <h2>Неделя</h2>
      <span>{week.average ? `в среднем ${fmt(week.average.kcal)} ккал · ${week.logged_days} ${plural(week.logged_days, 'день', 'дня', 'дней')} с записями` : 'записей пока нет'}</span>
    </header>
    <div className="fd-week-bars" role="list">
      {target ? <i className="fd-week-target" style={{ bottom: `${target / top * 100}%` }} aria-hidden="true" /> : null}
      {week.days.map(d => <button type="button" role="listitem" key={d.day} className={`fd-week-bar${d.day === selected ? ' is-on' : ''}${target && d.kcal > target * 1.1 ? ' is-over' : ''}`}
        aria-label={`${d.day}: ${fmt(d.kcal)} ккал`} aria-pressed={d.day === selected} onClick={() => onPick(d.day)}>
        <span className="fd-week-val">{d.kcal > 0 ? fmt(d.kcal) : ''}</span>
        <i style={{ height: `${Math.max(d.kcal > 0 ? 4 : 0, d.kcal / top * 100)}%` }} />
        <small>{WEEKDAY[new Date(d.day + 'T12:00:00').getDay()]}</small>
      </button>)}
    </div>
  </section>;
}

type Sheet = { kind: 'edit'; item: FoodItem } | { kind: 'add'; meal: string; preset?: FoodCatalogItem | null; barcode?: string; tab?: 'food' | 'recipes' } | { kind: 'save'; entry: FoodEntry } | { kind: 'scan'; meal: string } | null;

export default function FoodDiary() {
  const [day, setDay] = useState<string>('');
  const [data, setData] = useState<FoodDay | null>(null);
  const [week, setWeek] = useState<FoodWeek | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [recognizing, setRecognizing] = useState<string | null>(null);   // meal being recognised
  const [lookingUp, setLookingUp] = useState(false);
  const [details, setDetails] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const pendingMeal = useRef<string>('lunch');
  const requestId = useRef<string>('');

  const load = useCallback(async (which?: string) => {
    setLoading(true); setError('');
    try {
      const next = await foodApi.day(which || undefined);
      setData(next); setDay(next.day);
      foodApi.week(next.day >= next.today ? undefined : next.day > shift(next.today, -6) ? undefined : next.day).then(setWeek).catch(() => {});
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  function pickPhoto(meal: string) {
    pendingMeal.current = meal; requestId.current = newId();
    setNotice(''); setError('');
    if (data && !data.ai_ready) { setError('Распознавание по фото на сервере пока не подключено. Добавь продукт штрихкодом или вручную — это работает.'); return; }
    if (data && data.remaining <= 0) { setError(`Лимит распознаваний на сегодня исчерпан (${data.daily_limit}). Завтра он обновится, а штрихкод и ручной ввод работают всегда.`); return; }
    fileInput.current?.click();
  }
  async function onFile(file: File | undefined) {
    if (fileInput.current) fileInput.current.value = '';
    if (!file || recognizing) return;
    const meal = pendingMeal.current;
    setRecognizing(meal);
    try {
      const blob = await shrink(file);
      const result = await foodApi.recognize(blob, meal, requestId.current, day || undefined);
      await load(day);
      const n = result.entry.items.length;
      setNotice(`${result.entry.dish ? result.entry.dish + ': ' : ''}распознано ${n} ${plural(n, 'продукт', 'продукта', 'продуктов')}. Проверь граммы и поправь, если нужно.`);
    } catch (e) { setError((e as Error).message); }
    finally { setRecognizing(null); }
  }
  async function onBarcode(meal: string, code: string) {
    setSheet(null); setLookingUp(true); setError(''); setNotice('');
    try {
      const found = await foodApi.barcode(code);
      setSheet({ kind: 'add', meal, preset: found.item, barcode: code });
    } catch (e) {
      setNotice((e as Error).message);
      setSheet({ kind: 'add', meal, preset: null, barcode: code });
    } finally { setLookingUp(false); }
  }
  async function removeItem(item: FoodItem) {
    try { await foodApi.removeItem(item.id); setSheet(null); await load(day); }
    catch (e) { setError((e as Error).message); }
  }
  const closeAnd = async (message?: string) => { setSheet(null); if (message) setNotice(message); await load(day); };

  const totals = data?.totals, target = data?.target;
  const kcalPct = target?.kcal ? Math.min(100, Math.round((totals?.kcal ?? 0) / target.kcal * 100)) : null;
  const isToday = !!data && data.day === data.today;
  const idle = !recognizing && !loading && !lookingUp;

  return <div className="sport-page health-page function-measurement athlete-state-page health-workspace asa-hut hf hf-tool fd-page" data-kind="food">
    <FunctionToolHeader id="food" compact description="Фото, штрихкод или вручную — КБЖУ считаются сами" />
    <input ref={fileInput} type="file" accept="image/*" hidden onChange={e => void onFile(e.target.files?.[0])} />

    <nav className="fd-daynav" aria-label="День">
      <button type="button" className="fd-nav" aria-label="Предыдущий день" disabled={loading || !day} onClick={() => void load(shift(day, -1))}><ChevronLeft size={20} /></button>
      <span className="fd-daylabel">{data ? dayLabel(data.day, data.today) : '…'}</span>
      <button type="button" className="fd-nav" aria-label="Следующий день" disabled={loading || !data || isToday} onClick={() => void load(shift(day, 1))}><ChevronRight size={20} /></button>
    </nav>

    <section className="fd-summary" aria-label="Итоги дня">
      <div className="fd-kcal">
        <svg viewBox="0 0 120 120" className="fd-ring" aria-hidden="true">
          <circle cx="60" cy="60" r="52" />
          <circle cx="60" cy="60" r="52" className="fd-ring-fill" style={{ strokeDasharray: `${(kcalPct ?? (totals?.kcal ? 100 : 0)) * 3.267} 999` }} />
        </svg>
        <div className="fd-kcal-text"><b className="ah-num">{fmt(totals?.kcal ?? 0)}</b><span>ккал{target?.kcal ? ` из ${fmt(target.kcal)}` : ' за день'}</span></div>
      </div>
      <div className="fd-macros">
        <Macro label="Белки" value={totals?.protein_g ?? 0} target={target?.protein_g} tone="p" />
        <Macro label="Жиры" value={totals?.fat_g ?? 0} target={target?.fat_g} tone="f" />
        <Macro label="Углеводы" value={totals?.carbs_g ?? 0} target={target?.carbs_g} tone="c" />
      </div>
      <button type="button" className="fd-details-toggle" aria-expanded={details} onClick={() => setDetails(d => !d)}>Клетчатка, сахар, натрий<ChevronDown size={16} className={details ? 'is-open' : ''} /></button>
      {details && <dl className="fd-details">
        <div><dt>Клетчатка</dt><dd>{fmt(totals?.fiber_g ?? 0)} г<small>норма 25–35 г</small></dd></div>
        <div><dt>Сахар</dt><dd>{fmt(totals?.sugar_g ?? 0)} г<small>лучше до 50 г</small></dd></div>
        <div><dt>Натрий</dt><dd>{fmt(totals?.sodium_mg ?? 0)} мг<small>до 2 300 мг · соль ≈ {fmt((totals?.sodium_mg ?? 0) * 2.5 / 1000, 1)} г</small></dd></div>
      </dl>}
      {!target && <Link className="fd-target-link" to="/nutrition">Рассчитать дневную норму<ChevronRight size={16} /></Link>}
    </section>

    {week && <WeekChart week={week} target={target?.kcal} selected={day} onPick={d => void load(d)} />}

    {data && <p className="fd-ai-note" role="status">
      <Sparkles size={14} aria-hidden="true" />
      {data.ai_ready ? `Распознаваний по фото сегодня: ${data.remaining} из ${data.daily_limit}. Фото не сохраняются, только продукты.` : 'Распознавание по фото сейчас выключено. Штрихкод и ручной ввод работают.'}
    </p>}
    {notice && <p className="fd-notice" role="status"><Check size={16} />{notice}</p>}
    {error && <p className="state-error fd-error" role="alert">{error} <button type="button" className="fd-text-btn" onClick={() => void load(day)}><RefreshCw size={14} />Обновить</button></p>}
    {lookingUp && <div className="fd-recognizing" role="status"><span className="fd-spinner" aria-hidden="true" /><span>Ищем продукт по штрихкоду…</span></div>}

    {MEALS.map(meal => {
      const block = data?.meals.find(m => m.meal === meal);
      const entries = block?.entries ?? [];
      const busy = recognizing === meal;
      return <section key={meal} className="fd-meal" aria-labelledby={`fd-${meal}`}>
        <header className="fd-meal-head">
          <h2 id={`fd-${meal}`}>{MEAL_TITLE[meal]}</h2>
          <span className="fd-meal-total ah-num">{block && block.totals.kcal > 0 ? `${fmt(block.totals.kcal)} ккал` : ''}</span>
        </header>
        {entries.map(entry => <div key={entry.id} className="fd-entry">
          <ul className="fd-items">
            {entry.items.map(item => <li key={item.id}>
              <button type="button" className="fd-item" onClick={() => setSheet({ kind: 'edit', item })} aria-label={`Изменить: ${item.name}`}>
                <span className="fd-item-main">
                  <b>{item.name}{entry.source === 'photo' && !item.edited && item.confidence < 0.6 && <small className="fd-doubt" title="Распознано неуверенно">?</small>}</b>
                  <small>{fmt(item.grams)} г · Б {fmt(item.protein_g)} · Ж {fmt(item.fat_g)} · У {fmt(item.carbs_g)}{item.sugar_g > 0 ? ` · сахар ${fmt(item.sugar_g)}` : ''}</small>
                </span>
                <span className="fd-item-kcal ah-num">{fmt(item.kcal)}<small>ккал</small></span>
                <Pencil size={15} aria-hidden="true" className="fd-item-pen" />
              </button>
            </li>)}
          </ul>
          <div className="fd-entry-foot">
            <small>{entry.source === 'recipe' ? `Блюдо «${entry.dish}»` : entry.source === 'photo' ? (entry.dish || 'По фото') : entry.source === 'barcode' ? 'По штрихкоду' : 'Вручную'}</small>
            {entry.source !== 'recipe' && <button type="button" className="fd-text-btn" onClick={() => setSheet({ kind: 'save', entry })}><BookMarked size={14} />Сохранить как блюдо</button>}
          </div>
        </div>)}
        {entries.length === 0 && !busy && <p className="fd-empty">Пока пусто</p>}
        {busy && <div className="fd-recognizing" role="status"><span className="fd-spinner" aria-hidden="true" /><span>Распознаём еду на фото…</span></div>}
        <div className="fd-meal-actions">
          <button type="button" className="fd-btn primary" disabled={!idle} onClick={() => pickPhoto(meal)}><Camera size={18} />Фото</button>
          <button type="button" className="fd-btn" disabled={!idle} onClick={() => { setNotice(''); setError(''); setSheet({ kind: 'scan', meal }); }}><ScanBarcode size={18} />Штрихкод</button>
          <button type="button" className="fd-btn" disabled={!idle} onClick={() => { setNotice(''); setError(''); setSheet({ kind: 'add', meal }); }}><Plus size={18} />Вручную</button>
        </div>
      </section>;
    })}

    {sheet?.kind === 'scan' && <div className="fd-sheet-wrap" onClick={e => { if (e.target === e.currentTarget) setSheet(null); }}>
      <Suspense fallback={<div className="fd-sheet"><p className="fd-hint">Запускаем камеру…</p></div>}>
        <BarcodeScanner onCode={code => void onBarcode(sheet.meal, code)} onClose={() => setSheet(null)} />
      </Suspense>
    </div>}
    {sheet?.kind === 'edit' && <EditSheet item={sheet.item} onClose={() => setSheet(null)} onDelete={() => void removeItem(sheet.item)} onSaved={() => closeAnd()} />}
    {sheet?.kind === 'add' && <AddSheet meal={sheet.meal} day={day} preset={sheet.preset} barcode={sheet.barcode} initialTab={sheet.tab} onClose={() => setSheet(null)} onSaved={msg => closeAnd(msg)} />}
    {sheet?.kind === 'save' && <SaveDishSheet entry={sheet.entry} onClose={() => setSheet(null)} onSaved={name => closeAnd(`Блюдо «${name}» сохранено. Найдёшь его в «Вручную → Мои блюда».`)} />}

    <Link className="state-return fd-back" to="/functions/nutrition">Питание и вода<ChevronRight size={17} /></Link>
  </div>;
}

function Num({ label, value, onChange, step = '1', max = 20000, required = true }: { label: string; value: string; onChange: (v: string) => void; step?: string; max?: number; required?: boolean }) {
  return <label className="fd-field"><span>{label}</span><input type="number" inputMode="decimal" min={0} max={max} step={step} value={value} onChange={e => onChange(e.target.value)} required={required} /></label>;
}

function EditSheet({ item, onClose, onSaved, onDelete }: { item: FoodItem; onClose: () => void; onSaved: () => Promise<void>; onDelete: () => void }) {
  const [name, setName] = useState(item.name);
  const [grams, setGrams] = useState(String(item.grams));
  const [v, setV] = useState({ kcal: String(item.kcal), protein_g: String(item.protein_g), fat_g: String(item.fat_g), carbs_g: String(item.carbs_g), fiber_g: String(item.fiber_g), sugar_g: String(item.sugar_g), sodium_mg: String(item.sodium_mg) });
  const [meal, setMeal] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const touched = useRef(false);
  const set = (k: keyof typeof v) => (value: string) => { touched.current = true; setV(s => ({ ...s, [k]: value })); };
  // Changing grams rescales from the per-100 values until the athlete types a value directly.
  function changeGrams(value: string) {
    setGrams(value);
    if (touched.current) return;
    const g = Number(value);
    if (!(g > 0)) return;
    const r = (x: number, d = 10) => String(Math.round(x * g / 100 * d) / d);
    setV({ kcal: r(item.kcal_100, 1), protein_g: r(item.protein_100), fat_g: r(item.fat_100), carbs_g: r(item.carbs_100), fiber_g: r(item.fiber_100), sugar_g: r(item.sugar_100), sodium_mg: r(item.sodium_100, 1) });
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !e.currentTarget.reportValidity()) return;
    setBusy(true); setError('');
    try {
      await foodApi.patchItem(item.id, { name: name.trim(), grams: Number(grams), kcal: Number(v.kcal), protein_g: Number(v.protein_g), fat_g: Number(v.fat_g), carbs_g: Number(v.carbs_g),
        fiber_g: Number(v.fiber_g) || 0, sugar_g: Number(v.sugar_g) || 0, sodium_mg: Number(v.sodium_mg) || 0, ...(meal ? { meal } : {}) });
      await onSaved();
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }
  return <div className="fd-sheet-wrap" role="dialog" aria-modal="true" aria-labelledby="fd-edit-title" onClick={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
    <form className="fd-sheet" onSubmit={submit}>
      <header><h3 id="fd-edit-title">Продукт</h3><button type="button" className="fd-icon" aria-label="Закрыть" disabled={busy} onClick={onClose}><X size={18} /></button></header>
      <fieldset disabled={busy}>
        <label className="fd-field fd-field-wide"><span>Название</span><input value={name} onChange={e => setName(e.target.value)} maxLength={120} minLength={2} required /></label>
        <div className="fd-grid">
          <Num label="Граммы" value={grams} onChange={changeGrams} max={5000} />
          <Num label="Ккал" value={v.kcal} onChange={set('kcal')} />
          <Num label="Белки, г" value={v.protein_g} onChange={set('protein_g')} step="0.1" max={2000} />
          <Num label="Жиры, г" value={v.fat_g} onChange={set('fat_g')} step="0.1" max={2000} />
          <Num label="Углеводы, г" value={v.carbs_g} onChange={set('carbs_g')} step="0.1" max={2000} />
          <Num label="Клетчатка, г" value={v.fiber_g} onChange={set('fiber_g')} step="0.1" max={500} required={false} />
          <Num label="Сахар, г" value={v.sugar_g} onChange={set('sugar_g')} step="0.1" max={2000} required={false} />
          <Num label="Натрий, мг" value={v.sodium_mg} onChange={set('sodium_mg')} max={100000} required={false} />
          <label className="fd-field"><span>Приём пищи</span><select value={meal ?? ''} onChange={e => setMeal(e.target.value || null)}><option value="">Не менять</option>{MEALS.map(m => <option key={m} value={m}>{MEAL_TITLE[m]}</option>)}</select></label>
        </div>
        <p className="fd-hint">На 100 г: {fmt(item.kcal_100)} ккал · Б {fmt(item.protein_100, 1)} · Ж {fmt(item.fat_100, 1)} · У {fmt(item.carbs_100, 1)}{item.confidence < 1 ? ` · уверенность распознавания ${Math.round(item.confidence * 100)}%` : ''}</p>
      </fieldset>
      {error && <p className="state-error" role="alert">{error}</p>}
      <footer>
        <button type="button" className="fd-btn danger" disabled={busy} onClick={onDelete}><Trash2 size={17} />Удалить</button>
        <button type="submit" className="fd-btn primary" disabled={busy}><Check size={17} />{busy ? 'Сохраняем…' : 'Сохранить'}</button>
      </footer>
    </form>
  </div>;
}

function AddSheet({ meal, day, preset, barcode, initialTab, onClose, onSaved }: { meal: string; day: string; preset?: FoodCatalogItem | null; barcode?: string; initialTab?: 'food' | 'recipes'; onClose: () => void; onSaved: (message?: string) => Promise<void> }) {
  const [tab, setTab] = useState<'food' | 'recipes'>(initialTab ?? 'food');
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<FoodCatalogItem[]>([]);
  const [picked, setPicked] = useState<FoodCatalogItem | null>(preset ?? null);
  const [name, setName] = useState(preset?.name ?? '');
  const [grams, setGrams] = useState(preset?.serving_grams ? String(Math.round(preset.serving_grams)) : '100');
  const per = (k: keyof FoodCatalogItem) => preset ? String(preset[k] ?? 0) : '';
  const [p100, setP100] = useState({ kcal_100: per('kcal_100'), protein_100: per('protein_100'), fat_100: per('fat_100'), carbs_100: per('carbs_100'), fiber_100: preset ? per('fiber_100') : '', sugar_100: preset ? per('sugar_100') : '', sodium_100: preset ? per('sodium_100') : '' });
  const [more, setMore] = useState(!!preset && (Number(preset.sugar_100) > 0 || Number(preset.sodium_100) > 0));
  const [recipes, setRecipes] = useState<FoodRecipe[] | null>(null);
  const [recipeGrams, setRecipeGrams] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const requestId = useMemo(newId, []);
  const set = (k: keyof typeof p100) => (value: string) => setP100(s => ({ ...s, [k]: value }));
  useEffect(() => {
    if (tab !== 'food') return;
    const t = setTimeout(() => { foodApi.catalog(query).then(r => setFound(r.items)).catch(() => setFound([])); }, 250);
    return () => clearTimeout(t);
  }, [query, tab]);
  useEffect(() => {
    if (tab === 'recipes' && recipes === null) foodApi.recipes().then(r => setRecipes(r.recipes)).catch(e => { setError((e as Error).message); setRecipes([]); });
  }, [tab, recipes]);
  function pick(item: FoodCatalogItem) {
    setPicked(item); setName(item.name);
    setP100({ kcal_100: String(item.kcal_100), protein_100: String(item.protein_100), fat_100: String(item.fat_100), carbs_100: String(item.carbs_100), fiber_100: String(item.fiber_100 ?? 0), sugar_100: String(item.sugar_100 ?? 0), sodium_100: String(item.sodium_100 ?? 0) });
    if (item.serving_grams) setGrams(String(Math.round(item.serving_grams)));
  }
  const g = Number(grams) || 0;
  const preview = { kcal: Number(p100.kcal_100) * g / 100, p: Number(p100.protein_100) * g / 100, f: Number(p100.fat_100) * g / 100, c: Number(p100.carbs_100) * g / 100 };
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !e.currentTarget.reportValidity()) return;
    if (Number(p100.protein_100) + Number(p100.fat_100) + Number(p100.carbs_100) > 101) { setError('Сумма Б+Ж+У на 100 г не может быть больше 100 г'); return; }
    setBusy(true); setError('');
    const item: FoodItemInput = { name: name.trim(), grams: g, kcal_100: Number(p100.kcal_100), protein_100: Number(p100.protein_100), fat_100: Number(p100.fat_100), carbs_100: Number(p100.carbs_100),
      fiber_100: Number(p100.fiber_100) || 0, sugar_100: Number(p100.sugar_100) || 0, sodium_100: Number(p100.sodium_100) || 0, ...(barcode ? { barcode } : {}) };
    try { await foodApi.addEntry({ request_id: requestId, day: day || undefined, meal, items: [item] }); await onSaved(); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }
  async function logRecipe(recipe: FoodRecipe) {
    if (busy) return;
    setBusy(true); setError('');
    const eaten = Number(recipeGrams[recipe.id] ?? recipe.total_grams) || recipe.total_grams;
    try { await foodApi.logRecipe(recipe.id, { request_id: requestId, day: day || undefined, meal, grams: eaten }); await onSaved(`«${recipe.name}» добавлено в ${MEAL_TITLE[meal].toLowerCase()}.`); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }
  async function removeRecipe(recipe: FoodRecipe) {
    try { await foodApi.removeRecipe(recipe.id); setRecipes(r => (r ?? []).filter(x => x.id !== recipe.id)); }
    catch (err) { setError((err as Error).message); }
  }
  return <div className="fd-sheet-wrap" role="dialog" aria-modal="true" aria-labelledby="fd-add-title" onClick={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
    <form className="fd-sheet" onSubmit={submit}>
      <header><h3 id="fd-add-title">{MEAL_TITLE[meal]}: добавить</h3><button type="button" className="fd-icon" aria-label="Закрыть" disabled={busy} onClick={onClose}><X size={18} /></button></header>
      {!barcode && <div className="fd-tabs" role="tablist"><button type="button" role="tab" aria-selected={tab === 'food'} onClick={() => setTab('food')}>Продукт</button><button type="button" role="tab" aria-selected={tab === 'recipes'} onClick={() => setTab('recipes')}>Мои блюда</button></div>}
      {tab === 'recipes' && <div className="fd-recipes" role="tabpanel">
        {recipes === null && <p className="fd-hint">Загружаем блюда…</p>}
        {recipes?.length === 0 && <p className="fd-hint">Сохранённых блюд пока нет. Под любой записью в дневнике есть «Сохранить как блюдо» — так один обед или свой завтрак добавляется потом в одно касание.</p>}
        {recipes?.map(r => <article key={r.id} className="fd-recipe">
          <div className="fd-recipe-head"><b>{r.name}</b><button type="button" className="fd-icon small" aria-label={`Удалить блюдо ${r.name}`} disabled={busy} onClick={() => void removeRecipe(r)}><Trash2 size={14} /></button></div>
          <small>{r.items.map(i => i.name).join(', ')}</small>
          <small>Целиком {fmt(r.total_grams)} г: {fmt(r.totals.kcal)} ккал · Б {fmt(r.totals.protein_g)} · Ж {fmt(r.totals.fat_g)} · У {fmt(r.totals.carbs_g)}</small>
          <div className="fd-recipe-row">
            <label className="fd-field"><span>Съедено, г</span><input type="number" inputMode="decimal" min={1} max={10000} value={recipeGrams[r.id] ?? String(Math.round(r.total_grams))} onChange={e => setRecipeGrams(s => ({ ...s, [r.id]: e.target.value }))} /></label>
            <button type="button" className="fd-btn primary" disabled={busy} onClick={() => void logRecipe(r)}><Plus size={16} />Добавить</button>
          </div>
        </article>)}
      </div>}
      {tab === 'food' && <fieldset disabled={busy} role="tabpanel">
        {barcode && <p className="fd-hint fd-barcode-note"><ScanBarcode size={14} />Штрихкод {barcode}{picked ? `: ${picked.source === 'openfoodfacts' || picked.source === 'barcode' ? 'найден в Open Food Facts' : 'есть в нашей базе'}` : '. Введи значения с этикетки — продукт запомнится с этим кодом.'}</p>}
        {!barcode && <label className="fd-field fd-field-wide fd-search"><Search size={16} aria-hidden="true" /><input placeholder="Найти в нашей базе продуктов" value={query} onChange={e => setQuery(e.target.value)} maxLength={60} /></label>}
        {!barcode && found.length > 0 && !picked && <ul className="fd-found">{found.slice(0, 8).map(item => <li key={item.id}>
          <button type="button" onClick={() => pick(item)}><b>{item.name}{item.brand ? <span className="fd-brand"> · {item.brand}</span> : null}</b><small>{fmt(item.kcal_100)} ккал · Б {fmt(item.protein_100, 1)} · Ж {fmt(item.fat_100, 1)} · У {fmt(item.carbs_100, 1)} на 100 г</small></button>
        </li>)}</ul>}
        <label className="fd-field fd-field-wide"><span>Название</span><input value={name} onChange={e => { setName(e.target.value); if (!barcode) setPicked(null); }} maxLength={120} minLength={2} required placeholder="Например, Рис отварной" /></label>
        <p className="fd-hint">Значения на 100 г, как на этикетке:</p>
        <div className="fd-grid">
          <Num label="Ккал" value={p100.kcal_100} onChange={set('kcal_100')} max={900} />
          <Num label="Белки, г" value={p100.protein_100} onChange={set('protein_100')} step="0.1" max={100} />
          <Num label="Жиры, г" value={p100.fat_100} onChange={set('fat_100')} step="0.1" max={100} />
          <Num label="Углеводы, г" value={p100.carbs_100} onChange={set('carbs_100')} step="0.1" max={100} />
          <Num label="Съедено, г" value={grams} onChange={setGrams} max={5000} />
          {!more && <button type="button" className="fd-more" onClick={() => setMore(true)}>+ клетчатка, сахар, натрий</button>}
          {more && <>
            <Num label="Клетчатка, г" value={p100.fiber_100} onChange={set('fiber_100')} step="0.1" max={100} required={false} />
            <Num label="Сахар, г" value={p100.sugar_100} onChange={set('sugar_100')} step="0.1" max={100} required={false} />
            <Num label="Натрий, мг" value={p100.sodium_100} onChange={set('sodium_100')} max={40000} required={false} />
          </>}
        </div>
        {g > 0 && p100.kcal_100 !== '' && <p className="fd-hint">Порция: <b>{fmt(preview.kcal)} ккал</b> · Б {fmt(preview.p)} · Ж {fmt(preview.f)} · У {fmt(preview.c)}</p>}
      </fieldset>}
      {error && <p className="state-error" role="alert">{error}</p>}
      {tab === 'food' && <footer><button type="submit" className="fd-btn primary wide" disabled={busy}><Check size={17} />{busy ? 'Сохраняем…' : 'Добавить'}</button></footer>}
    </form>
  </div>;
}

function SaveDishSheet({ entry, onClose, onSaved }: { entry: FoodEntry; onClose: () => void; onSaved: (name: string) => Promise<void> }) {
  const [name, setName] = useState(entry.dish ?? entry.items.map(i => i.name).slice(0, 3).join(', ').slice(0, 120));
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const kcal = entry.items.reduce((s, i) => s + i.kcal, 0), grams = entry.items.reduce((s, i) => s + i.grams, 0);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !e.currentTarget.reportValidity()) return;
    setBusy(true); setError('');
    try { await foodApi.addRecipe({ name: name.trim(), from_entry_id: entry.id }); await onSaved(name.trim()); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }
  return <div className="fd-sheet-wrap" role="dialog" aria-modal="true" aria-labelledby="fd-save-title" onClick={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
    <form className="fd-sheet" onSubmit={submit}>
      <header><h3 id="fd-save-title">Сохранить как блюдо</h3><button type="button" className="fd-icon" aria-label="Закрыть" disabled={busy} onClick={onClose}><X size={18} /></button></header>
      <fieldset disabled={busy}>
        <label className="fd-field fd-field-wide"><span>Название блюда</span><input value={name} onChange={e => setName(e.target.value)} maxLength={120} minLength={2} required autoFocus /></label>
        <p className="fd-hint">{entry.items.length} {plural(entry.items.length, 'продукт', 'продукта', 'продуктов')}: {entry.items.map(i => `${i.name} ${fmt(i.grams)} г`).join(', ')}.<br />Целиком {fmt(grams)} г и {fmt(kcal)} ккал. Потом добавишь в любой приём пищи и укажешь, сколько съел.</p>
      </fieldset>
      {error && <p className="state-error" role="alert">{error}</p>}
      <footer><button type="submit" className="fd-btn primary wide" disabled={busy}><BookMarked size={17} />{busy ? 'Сохраняем…' : 'Сохранить блюдо'}</button></footer>
    </form>
  </div>;
}
