import { useState, useEffect, useRef, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, BodyFatResult } from '../api/client';
import FunctionToolHeader from '../components/FunctionToolHeader';
import './body-tools.css';

// Диапазоны % жира по полу: [от, до, название, цвет]
const FAT_RANGES: Record<'male' | 'female', [number, number, string, string][]> = {
  male: [
    [3, 13, 'Спортивный', 'var(--cyan)'], [13, 17, 'Фитнес', 'var(--green)'],
    [17, 25, 'Приемлемый', 'var(--gold)'], [25, 40, 'Высокий', 'var(--red)'],
  ],
  female: [
    [10, 20, 'Спортивный', 'var(--cyan)'], [20, 24, 'Фитнес', 'var(--green)'],
    [24, 31, 'Приемлемый', 'var(--gold)'], [31, 45, 'Высокий', 'var(--red)'],
  ],
};

// Расшифровка каждого исхода: что это значит и что конкретно делать
const FAT_VERDICTS: Record<string, string> = {
  'Спортивный': 'Уровень атлетов соревновательного уровня: рельеф, максимальная скорость и работоспособность. Твоя задача — не «сушиться» дальше, а удерживать: следи за питанием и восстановлением, слишком низкий жир бьёт по гормонам и энергии.',
  'Фитнес': 'Отличная форма: жира достаточно мало для скорости и выносливости, но с запасом энергии для роста мышц. Идеальная зона для хоккеиста — держи текущий баланс питания и тренировок.',
  'Приемлемый': 'Здоровая норма, но для спорта есть резерв: минус 2–4% жира заметно прибавит скорости и выносливости. Конкретно: убери сладкие напитки и перекусы, добавь 1–2 кардио-сессии в неделю, белок в каждом приёме пищи.',
  'Высокий': 'Лишний жир тормозит на льду и нагружает суставы. План на 8–12 недель: дефицит ~300–500 ккал/день, 10 000 шагов ежедневно, 2–3 силовые тренировки в неделю, замер раз в 2 недели — цель минус 0.5% в неделю.',
};

/** Шкала-диаграмма: где твой % на фоне категорий (с маркером). */
function FatGauge({ sex, value }: { sex: 'male' | 'female'; value: number }) {
  const ranges = FAT_RANGES[sex];
  const min = ranges[0][0], max = ranges[ranges.length - 1][1];
  const pos = Math.max(0, Math.min(100, (value - min) / (max - min) * 100));
  return (
    <div className="body-fat-gauge" style={{ margin: '14px 0 4px' }}>
      <div style={{ position: 'relative', height: 14, borderRadius: 8, overflow: 'hidden', display: 'flex' }}>
        {ranges.map(([a, b, , color], i) => (
          <div key={i} style={{ width: `${(b - a) / (max - min) * 100}%`, background: color, opacity: 0.75 }} />
        ))}
        <div style={{ position: 'absolute', left: `${pos}%`, top: -1, bottom: -1, width: 3,
          background: '#fff', borderRadius: 2, boxShadow: '0 0 6px rgba(0,0,0,0.8)', transform: 'translateX(-50%)' }} />
      </div>
      <div className="body-fat-legend">
        {ranges.map(([a, b, label], i) => (
          <div key={i} style={{ color: 'var(--text2)' }}>
            {label}<br />{a}–{b}%
          </div>
        ))}
      </div>
    </div>
  );
}

/** Мини-график динамики (последние замеры, по возрастанию даты). */
function FatSpark({ points }: { points: { date: string; body_fat: number }[] }) {
  if (points.length < 2) return null;
  const data = [...points].reverse();
  const vals = data.map(p => p.body_fat);
  const mn = Math.min(...vals), mx = Math.max(...vals), rng = mx - mn || 1;
  const W = 280, H = 60;
  const xy = (i: number, v: number) => [
    8 + (i / (data.length - 1)) * (W - 16), H - 10 - ((v - mn) / rng) * (H - 20)];
  const delta = +(vals[vals.length - 1] - vals[0]).toFixed(1);
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '10px 12px', marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
        <span style={{ fontWeight: 700 }}> Динамика жира</span>
        <span style={{ fontWeight: 800, color: delta <= 0 ? 'var(--green)' : 'var(--red)' }}>
          {delta > 0 ? '+' : ''}{delta}% с первого замера
        </span>
      </div>
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ display: 'block' }}>
        <polyline points={data.map((p, i) => xy(i, p.body_fat).join(',')).join(' ')}
          fill="none" stroke="var(--cyan)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {data.map((p, i) => {
          const [x, y] = xy(i, p.body_fat);
          return <circle key={i} cx={x} cy={y} r={i === data.length - 1 ? 3.5 : 2} fill={i === data.length - 1 ? 'var(--gold)' : 'var(--cyan)'} />;
        })}
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text2)' }}>
        <span>{new Date(data[0].date).toLocaleDateString('ru', { day: 'numeric', month: 'short' })} · {vals[0]}%</span>
        <span>{new Date(data[data.length - 1].date).toLocaleDateString('ru', { day: 'numeric', month: 'short' })} · {vals[vals.length - 1]}%</span>
      </div>
    </div>
  );
}

export default function BodyFat() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const returnTo = state?.returnTo === '/routine' ? '/routine' : '/functions/body';
  const [sex, setSex] = useState<'male' | 'female'>('male');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [waist, setWaist] = useState('');
  const [neck, setNeck] = useState('');
  const [hip, setHip] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<BodyFatResult | null>(null);
  const [history, setHistory] = useState<{date:string;body_fat:number;category:string}[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const [historyRetry, setHistoryRetry] = useState(0);
  const lock = useRef(false);

  useEffect(() => {
    let alive = true;
    setHistoryLoading(true); setHistoryError('');
    api.bodyfatHistory().then(rows => { if (alive) setHistory(rows); })
      .catch(e => { if (alive) setHistoryError(e.message); })
      .finally(() => { if (alive) setHistoryLoading(false); });
    return () => { alive = false; };
  }, [historyRetry]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || result || !event.currentTarget.reportValidity()) return;
    lock.current = true;
    setLoading(true);
    setError('');
    try {
      const res = await api.saveBodyFat({
        sex,
        height_cm: Number(height),
        weight_kg: Number(weight),
        waist_cm: Number(waist),
        neck_cm: Number(neck),
        hip_cm: sex === 'female' ? Number(hip) : undefined,
      });
      setResult(res);
      setHistoryRetry(value => value + 1);
      window.dispatchEvent(new Event('asa:player-changed'));
    } catch (e: any) {
      setError(e.message);
    } finally {
      lock.current = false;
      setLoading(false);
    }
  }

  function fmtDate(iso: string) {
    const d = new Date(iso);
    return `${d.getDate().toString().padStart(2,'0')}.${(d.getMonth()+1).toString().padStart(2,'0')}`;
  }

  // Color by category returned from backend (sex-aware)
  const fatColor = result
    ? result.category === 'Спортивный' ? 'var(--cyan)'
    : result.category === 'Фитнес' ? 'var(--green)'
    : result.category === 'Приемлемый' ? 'var(--gold)'
    : 'var(--red)'
    : 'var(--cyan)';

  return (
    <div className="sport-page health-page function-measurement athlete-state-page body-tool-page asa-hut hf hf-tool" data-kind="bodyfat">
      <FunctionToolHeader id="bodyfat" compact backTo={returnTo}/>

      {!result ? (
        <div className="body-tool-content">
          <form className="body-tool-form" onSubmit={submit} onChange={() => setError('')}>
          {error && <div className="state-error" role="alert">{error}</div>}
          <fieldset disabled={loading}>

          <div className="measure-group">
            <span className="measure-label" id="bodyfat-sex-label">Пол</span>
            <div className="body-tool-segments" role="group" aria-labelledby="bodyfat-sex-label">
              {(['male', 'female'] as const).map(s => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={sex === s}
                  onClick={() => { setSex(s); setError(''); }}
                  style={{
                    flex: 1, padding: '10px 0', border: 'none', borderRadius: 10, cursor: 'pointer',
                    fontWeight: 700, fontSize: 14,
                    background: sex === s ? 'var(--cyan)' : 'var(--surface)',
                    color: sex === s ? '#000' : 'var(--text)',
                  }}
                >
                  {s === 'male' ? 'Мужчина' : 'Женщина'}
                </button>
              ))}
            </div>
          </div>

          <div className="body-tool-fields">
            <div>
              <label className="measure-label" htmlFor="bodyfat-height">Рост (см)</label>
              <input id="bodyfat-height" name="height_cm" className="input-field" type="number" min="0.1" step="any" inputMode="decimal" required placeholder="180" value={height} onChange={e => setHeight(e.target.value)} />
            </div>
            <div>
              <label className="measure-label" htmlFor="bodyfat-weight">Вес (кг)</label>
              <input id="bodyfat-weight" name="weight_kg" className="input-field" type="number" min="0.1" step="any" inputMode="decimal" required placeholder="80" value={weight} onChange={e => setWeight(e.target.value)} />
            </div>
            <div>
              <label className="measure-label" htmlFor="bodyfat-waist">Обхват талии (см)</label>
              <input id="bodyfat-waist" name="waist_cm" className="input-field" type="number" min="0.1" step="any" inputMode="decimal" required placeholder="85" value={waist} onChange={e => setWaist(e.target.value)} />
            </div>
            <div>
              <label className="measure-label" htmlFor="bodyfat-neck">Обхват шеи (см)</label>
              <input id="bodyfat-neck" name="neck_cm" className="input-field" type="number" min="0.1" step="any" inputMode="decimal" required placeholder="38" value={neck} onChange={e => setNeck(e.target.value)} />
            </div>

          {sex === 'female' && (
            <div>
              <label className="measure-label" htmlFor="bodyfat-hip">Обхват бёдер (см)</label>
              <input id="bodyfat-hip" name="hip_cm" className="input-field" type="number" min="0.1" step="any" inputMode="decimal" required placeholder="95" value={hip} onChange={e => setHip(e.target.value)} />
            </div>
          )}
          </div>

          <div style={{ color: 'var(--text2)', fontSize: 11, marginBottom: 16, lineHeight: 1.5 }}>
            * Измеряй сантиметровой лентой утром натощак, стоя расслабленно, лента плотно, но без вдавливания. Талия — на уровне пупка; шея — под гортанью (кадыком), лента слегка под наклоном; бёдра — по самой широкой точке ягодиц. Замеряй каждую точку 1–2 раза для точности.
          </div>

          </fieldset>
          <button
            type="submit"
            className="btn btn-cyan"
            style={{ width: '100%' }}
            disabled={loading}
          >
            {loading ? 'Считаем...' : 'Рассчитать'}
          </button>
          </form>

          {historyLoading ? <p role="status">Загружаем историю...</p> : historyError ? <div className="state-error" role="alert"><p>{historyError}</p><button type="button" className="health-outline" onClick={() => setHistoryRetry(value => value + 1)}>Повторить загрузку истории</button></div> : !history.length && <p className="body-tool-empty">Пока нет расчётов</p>}
          {history.length > 0 && (
            <div style={{ marginTop: 20 }}>
              <div className="section-title">История</div>
              <div style={{ background: 'var(--surface)', borderRadius: 14, padding: '4px 14px' }}>
                {history.slice(0, 5).map((h, i) => (
                  <div className="body-fat-history-row" key={i} style={{ padding: '10px 0', borderBottom: i < Math.min(history.length, 5) - 1 ? '1px solid var(--border)' : 'none' }}>
                    <span style={{ fontSize: 13, color: 'var(--text2)' }}>{fmtDate(h.date)}</span>
                    <span style={{ fontSize: 12, color: 'var(--text2)' }}>{h.category}</span>
                    <span style={{ fontWeight: 700, color: 'var(--cyan)' }}>{h.body_fat}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="body-tool-content">
          <h2 className="body-tool-saved" role="status">Расчёт сохранён</h2>
          <div style={{
            background: 'var(--surface)', borderRadius: 20, padding: '24px',
            textAlign: 'center', marginBottom: 16, border: '1px solid var(--border)',
          }}>
            <div style={{ fontSize: 56, fontWeight: 900, color: fatColor, lineHeight: 1 }}>
              {result.body_fat_percent}%
            </div>
            <div style={{ fontSize: 14, color: 'var(--text2)', marginBottom: 8 }}>процент жира</div>
            <div style={{ fontWeight: 700, fontSize: 17 }}>{result.category}</div>

            {/* Шкала: где ты на фоне категорий (с учётом пола) */}
            <FatGauge sex={sex} value={result.body_fat_percent} />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
              <div style={{ background: 'var(--surface2)', borderRadius: 12, padding: '12px' }}>
                <div style={{ fontSize: 11, color: 'var(--text2)' }}>Жировая масса</div>
                <div style={{ fontWeight: 700, fontSize: 18 }}>{result.fat_mass_kg} кг</div>
              </div>
              <div style={{ background: 'var(--surface2)', borderRadius: 12, padding: '12px' }}>
                <div style={{ fontSize: 11, color: 'var(--text2)' }}>Сухая масса</div>
                <div style={{ fontWeight: 700, fontSize: 18 }}>{result.lean_mass_kg} кг</div>
              </div>
            </div>
          </div>

          {/* Что это значит и что делать — конкретика по твоей категории */}
          <div style={{ background: 'rgba(0,200,240,0.07)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px 14px', marginBottom: 16, fontSize: 13, lineHeight: 1.55 }}>
            <div style={{ fontWeight: 800, marginBottom: 6 }}> Что это значит для тебя</div>
            {FAT_VERDICTS[result.category] || 'Отслеживай динамику: важен не разовый замер, а тренд из нескольких.'}
          </div>

          {/* Динамика по замерам */}
          <FatSpark points={history} />

          <div style={{ background: 'var(--surface)', borderRadius: 14, padding: '12px 14px', marginBottom: 16 }}>
            <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8, color: 'var(--text2)' }}>Методы расчёта</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span style={{ color: 'var(--text2)', fontSize: 13 }}>RFM</span>
              <span style={{ fontWeight: 600 }}>{result.rfm}%</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text2)', fontSize: 13 }}>Navy Method</span>
              <span style={{ fontWeight: 600 }}>{result.navy}%</span>
            </div>
          </div>

          <button className="btn btn-cyan" style={{ width: '100%', marginBottom: 10 }}
            onClick={() => setResult(null)}>
            Новый расчёт
          </button>
          <button className="btn btn-ghost" style={{ width: '100%' }} onClick={() => navigate(returnTo)}>
            {returnTo === '/routine' ? 'Вернуться к рутине' : 'Тело и сила'}
          </button>
        </div>
      )}
    </div>
  );
}
