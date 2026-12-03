import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { api, type PlayerStats as Stats, type StatsMetric } from '../api/client';
import Icon from '../components/Icon';
import { CoinA, Flame, XpBolt } from '../components/home/StatIcons';
import SportHeader from '../components/SportHeader';
import '../player-stats.css';

const METRICS: { key: StatsMetric; title: string; icon: string; unit: string }[] = [
  { key: 'xp', title: 'Опыт', icon: 'xp', unit: 'XP' },
  { key: 'coins', title: 'Монеты', icon: 'coin', unit: '₳' },
  { key: 'streak', title: 'Стрик', icon: 'fire', unit: 'дн.' },
];
const ALL_TIME_DAYS = 0;
const num = (value: number) => Math.round(value).toLocaleString('ru-RU');
const signed = (value: number) => (value > 0 ? '+' : value < 0 ? '−' : '') + num(Math.abs(value));
const day = (iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => new Date(iso + 'T12:00:00').toLocaleDateString('ru-RU', opts);
const clean = (value: string) => value.replace(/<[^>]+>/g, '').replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();
const plural = (n: number, forms: [string, string, string]) => {
  const a = Math.abs(n) % 100, b = a % 10;
  return forms[a > 10 && a < 20 ? 2 : b === 1 ? 0 : b >= 2 && b <= 4 ? 1 : 2];
};

const METRIC_ICON = { xp: XpBolt, coins: CoinA, streak: Flame } as const;
/** Counts up to `value` once the report is on screen (instant under reduced motion). */
function useCountUp(value: number) {
  const reduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [shown, setShown] = useState(reduced ? value : 0);
  const from = useRef(reduced ? value : 0);
  useEffect(() => {
    if (reduced) { setShown(value); return; }
    const start = performance.now(), base = from.current, span = Math.min(1100, 450 + Math.abs(value - base) * 0.3);
    let frame = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / span);
      from.current = Math.round(base + (value - base) * (1 - (1 - p) ** 3));
      setShown(from.current);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);
  return shown;
}

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: Stats };

export default function PlayerStats() {
  const { metric = 'xp' } = useParams();
  const navigate = useNavigate();
  const days = ALL_TIME_DAYS;
  const [state, setState] = useState<State>({ status: 'loading' });
  const [retry, setRetry] = useState(0);
  const valid = METRICS.some(item => item.key === metric);

  useEffect(() => {
    if (!valid) return;
    let alive = true;
    setState({ status: 'loading' });
    api.playerStats(metric as StatsMetric, days)
      .then(data => { if (alive) setState({ status: 'ready', data }); })
      .catch((error: Error) => { if (alive) setState({ status: 'error', message: error.message || 'Не удалось загрузить статистику' }); });
    return () => { alive = false; };
  }, [metric, days, retry, valid]);

  if (!valid) return <Navigate to="/stats/xp" replace />;
  const info = METRICS.find(item => item.key === metric)!;

  return <div className={'sport-page ps asa-hut hut-home ps-' + metric}>
    <SportHeader />
    <header className="ps-head">
      <button type="button" className="ps-back" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/home'))} aria-label="Назад"><Icon name="arrow" size={20} /></button>
      <h1>Статистика</h1>
    </header>
    <nav className="ps-tabs" aria-label="Показатель" style={{ '--i': METRICS.findIndex(item => item.key === metric) } as CSSProperties}>
      <i className="ps-tab-ind" aria-hidden="true" />
      {METRICS.map(item => { const TabIcon = METRIC_ICON[item.key]; return <Link key={item.key} to={'/stats/' + item.key} replace aria-current={item.key === metric ? 'page' : undefined} className={'ps-tab tone-' + item.key}>
        <TabIcon size={24} />{item.title}
      </Link>; })}
    </nav>
    {state.status === 'loading' && <p className="ps-state" role="status">Загружаем статистику…</p>}
    {state.status === 'error' && <div className="ps-state" role="alert"><p>{state.message}</p><button type="button" className="ps-retry" onClick={() => setRetry(value => value + 1)}>Повторить</button></div>}
    {state.status === 'ready' && <Report key={metric} data={state.data} unit={info.unit} />}
  </div>;
}

function Report({ data, unit }: { data: Stats; unit: string }) {
  const { metric, summary, streak, balance } = data;
  const value = metric === 'xp' ? balance.xp : metric === 'coins' ? balance.coins : balance.streak;
  const label = metric === 'xp' ? 'Всего опыта' : metric === 'coins' ? 'Баланс монет' : 'Текущий стрик';
  const kpis: [string, string, string?][] = metric === 'xp' ? [
    ['Заработано', '+' + num(summary.earned) + ' XP'],
    ['В среднем в день', num(summary.average) + ' XP'],
    ['Лучший день', summary.best_day ? '+' + num(summary.best_day.earned) : '—', summary.best_day ? day(summary.best_day.date) : undefined],
    ['Активных дней', String(summary.active_days), 'за всё время'],
  ] : metric === 'coins' ? [
    ['Получено', '+' + num(summary.earned) + ' ₳'],
    ['Потрачено', summary.spent ? '−' + num(summary.spent) + ' ₳' : '0 ₳'],
    ['Итог периода', signed(summary.net) + ' ₳'],
    ['Лучший день', summary.best_day ? '+' + num(summary.best_day.earned) : '—', summary.best_day ? day(summary.best_day.date) : undefined],
  ] : [
    ['Текущая серия', streak.current + ' ' + plural(streak.current, ['день', 'дня', 'дней'])],
    ['Лучшая серия', streak.best_active_run + ' ' + plural(streak.best_active_run, ['день', 'дня', 'дней']), 'за всё время'],
    ['Активных дней', String(summary.active_days), 'за всё время'],
    ['Заморозка', streak.freeze_active ? 'Активна' : 'Нет'],
  ];
  const Hero = METRIC_ICON[metric as 'xp' | 'coins' | 'streak'];
  const shown = useCountUp(value);
  const empty = metric === 'streak' ? summary.active_days === 0 : summary.earned === 0 && summary.spent === 0;

  return <>
    <section className="ps-hero" aria-label={label}>
      <span className="ps-hero-art" aria-hidden="true"><Hero size={92} lit={value > 0 || metric !== 'streak'} /></span>
      <small>{label}</small>
      <strong aria-label={num(value) + ' ' + unit}>{num(shown)}<span>{unit}</span></strong>
    </section>
    <section className="ps-kpis" aria-label="Итоги периода">
      {kpis.map(([title, main, note], i) => <div key={title} className="ps-kpi" style={{ '--d': i } as CSSProperties}><small>{title}</small><b>{main}</b>{note && <span>{note}</span>}</div>)}
    </section>
    <section className="ps-card" aria-labelledby="ps-chart-title">
      <h2 id="ps-chart-title">{metric === 'streak' ? 'Дни активности' : metric === 'coins' ? 'Монеты по дням' : 'Опыт по дням'}</h2>
      {metric === 'streak' ? <Calendar data={data} /> : <Bars data={data} unit={unit} />}
      {empty && <p className="ps-note">За этот период нет записей. Выполняй рутину и тренировки — здесь появится твой график.</p>}
    </section>
    {metric !== 'streak' && data.sources.length > 0 && <section className="ps-card" aria-labelledby="ps-src-title">
      <h2 id="ps-src-title">Откуда {metric === 'xp' ? 'опыт' : 'монеты'}</h2>
      <ul className="ps-sources">{data.sources.map(source => {
        const share = summary.earned ? source.value / summary.earned * 100 : 0;
        return <li key={source.name} style={{ '--d': data.sources.indexOf(source) } as CSSProperties}><span className="ps-src-top"><b>{clean(source.name)}</b><span>+{num(source.value)} · {Math.round(share)}%</span></span><span className="ps-src-bar"><i style={{ width: Math.max(2, share) + '%' }} /></span></li>;
      })}</ul>
    </section>}
    {metric !== 'streak' && <section className="ps-card" aria-labelledby="ps-recent-title">
      <h2 id="ps-recent-title">Последние операции</h2>
      {data.recent.length ? <ul className="ps-recent">{data.recent.map(item => {
        const amount = metric === 'xp' ? item.xp : item.coins;
        return <li key={item.id} style={{ '--d': data.recent.indexOf(item) } as CSSProperties}><span className="ps-recent-copy"><b>{clean(item.reason) || 'Операция'}</b><small>{new Date(item.created_at).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></span><strong className={amount < 0 ? 'is-minus' : ''}>{signed(amount)} {unit}</strong></li>;
      })}</ul> : <p className="ps-note">Пока нет операций за этот период.</p>}
    </section>}
  </>;
}

function Bars({ data, unit }: { data: Stats; unit: string }) {
  const series = data.series;
  const [selected, setSelected] = useState(series.length - 1);
  useEffect(() => setSelected(series.length - 1), [series.length, data.metric]);
  const coins = data.metric === 'coins';
  const top = Math.max(1, ...series.map(item => item.earned));
  const bottom = coins ? Math.max(0, ...series.map(item => item.spent)) : 0;
  const width = 600, height = 190, gap = series.length > 60 ? 1 : 3;
  const zero = bottom ? height * top / (top + bottom) : height;
  const scale = zero / top;
  const bar = width / series.length;
  const current = series[Math.min(selected, series.length - 1)];
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); setSelected(value => Math.max(0, value - 1)); }
    if (event.key === 'ArrowRight') { event.preventDefault(); setSelected(value => Math.min(series.length - 1, value + 1)); }
  };
  return <div className="ps-bars">
    {current && <div className="ps-readout"><span>{day(current.date, { weekday: 'short', day: 'numeric', month: 'long' })}</span>
      <b>+{num(current.earned)} {unit}</b>{coins && current.spent > 0 && <b className="is-minus">−{num(current.spent)} {unit}</b>}</div>}
    <svg viewBox={`0 0 ${width} ${height}`} role="img" tabIndex={0} onKeyDown={onKey} preserveAspectRatio="none"
      aria-label={`${data.metric === 'xp' ? 'Опыт' : 'Монеты'} по дням. Выбран ${current ? day(current.date) : ''}: +${current ? num(current.earned) : 0}. Стрелки влево и вправо — выбор дня.`}>
      <line x1="0" x2={width} y1={zero} y2={zero} className="ps-axis" />
      {series.map((item, i) => {
        const x = i * bar + gap / 2, w = Math.max(1, bar - gap);
        const h = item.earned * scale, s = item.spent * scale;
        return <g key={item.date} onClick={() => setSelected(i)} className={i === selected ? 'is-selected' : ''} style={{ '--b': Math.min(i, 40) } as CSSProperties}>
          <rect x={i * bar} y={0} width={bar} height={height} fill="transparent" />
          {item.earned > 0 && <rect x={x} y={zero - h} width={w} height={h} rx={Math.min(3, w / 2)} className="ps-bar-up" />}
          {s > 0 && <rect x={x} y={zero} width={w} height={s} rx={Math.min(3, w / 2)} className="ps-bar-down" />}
        </g>;
      })}
    </svg>
    <div className="ps-xlabels"><span>{day(series[0].date)}</span><span>{day(series[Math.floor(series.length / 2)].date)}</span><span>{day(series[series.length - 1].date)}</span></div>
  </div>;
}

function Calendar({ data }: { data: Stats }) {
  // One month at a time, arrows and a swipe between months; days before the first record stay blank.
  const byDate = new Map(data.series.map(item => [item.date, item]));
  const today = new Date(data.today + 'T12:00:00');
  const firstRecord = new Date(data.series[0].date + 'T12:00:00');
  const [shift, setShift] = useState(0);   // months back from today
  const [dir, setDir] = useState<'next' | 'prev' | null>(null);
  const month = new Date(today.getFullYear(), today.getMonth() - shift, 1, 12);
  const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 0, 12);
  const canBack = new Date(month.getFullYear(), month.getMonth(), 1) > new Date(firstRecord.getFullYear(), firstRecord.getMonth(), 1);
  const canForward = shift > 0;
  const lead = (month.getDay() + 6) % 7;
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const cells: ({ date: string; active: boolean; future: boolean; before: boolean } | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= monthEnd.getDate(); d++) {
    const date = new Date(month.getFullYear(), month.getMonth(), d, 12);
    const key = iso(date);
    cells.push({ date: key, active: !!byDate.get(key)?.active, future: date > today, before: date < firstRecord });
  }
  const activeInMonth = cells.filter(c => c?.active).length;
  const go = (step: number) => { if ((step > 0 && !canBack) || (step < 0 && !canForward)) return; setDir(step > 0 ? 'prev' : 'next'); setShift(v => v + step); };
  const touch = useRef<number | null>(null);
  return <div className="ps-calendar" onTouchStart={e => { touch.current = e.touches[0].clientX; }} onTouchEnd={e => { if (touch.current == null) return; const dx = e.changedTouches[0].clientX - touch.current; touch.current = null; if (dx > 50) go(1); else if (dx < -50) go(-1); }}>
    <div className="ps-cal-head">
      <button type="button" className="ps-cal-nav" onClick={() => go(1)} disabled={!canBack} aria-label="Предыдущий месяц"><Icon name="chevron" size={18} style={{ transform: 'rotate(180deg)' }} /></button>
      <div className="ps-cal-title" key={shift + (dir ?? '')} data-dir={dir ?? undefined}><b>{month.toLocaleDateString('ru-RU', { month: 'long' })}</b><small>{month.getFullYear()} · {activeInMonth} {plural(activeInMonth, ['активный день', 'активных дня', 'активных дней'])}</small></div>
      <button type="button" className="ps-cal-nav" onClick={() => go(-1)} disabled={!canForward} aria-label="Следующий месяц"><Icon name="chevron" size={18} /></button>
    </div>
    <div className="ps-weekdays" aria-hidden="true">{['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(name => <span key={name}>{name}</span>)}</div>
    <ol className="ps-days ps-days-month" key={'m' + shift} data-dir={dir ?? undefined}>{cells.map((item, i) => item
      ? <li key={item.date} style={{ '--c': Math.min(i, 42) } as CSSProperties} className={(item.active ? 'is-active' : '') + (item.date === data.today ? ' is-today' : '') + (item.future || item.before ? ' is-off' : '')} title={day(item.date) + (item.active ? ': был активен' : item.future ? '' : ': нет активности')}>
          <span>{new Date(item.date + 'T12:00:00').getDate()}</span>
        </li>
      : <li key={'empty' + i} className="is-blank" aria-hidden="true" />)}</ol>
    <div className="ps-legend"><span><i className="is-active" />Есть активность</span><span><i />Нет активности</span></div>
  </div>;
}
