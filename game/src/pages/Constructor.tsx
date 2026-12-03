import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import Icon from '../components/Icon';
import { Sparkles } from 'lucide-react';
import { Arrow, Chevron, Glyph, HaiState, Spin } from '../components/HaiKit';
import '../asa-hut-theme.css';
import '../hut-ai.css';

/**
 * Конструктор тренировок: basic / extended / week.
 * Монеты списываются при генерации (бэкенд), при ошибке — не списываются.
 */

interface KV { key: string; label: string; }
interface Tier { key: string; name: string; price: number; desc: string; }
interface Options {
  tiers: Tier[]; goals: KV[]; muscles: KV[]; levels: KV[]; ages: KV[];
  intensities: KV[]; durations: number[]; locations: KV[];
  equipment: KV[]; restrictions: KV[]; pain_levels: KV[];
  next_available_at?: string | null;  // кулдаун генерации (анти-фарм)
}
interface HistoryItem {
  id: number; tier: string; tier_name: string; goal: string;
  duration: number; status: string; created_at: string; workout_text: string;
}

/** Рендер серверного текста тренировки (теги <b>/<i> + переносы строк) */
function WorkoutText({ text }: { text: string }) {
  const html = text
    .replace(/\n/g, '<br/>')
    .replace(/━+/g, '<hr style="border:none;border-top:1px solid var(--border);margin:8px 0"/>');
  return (
    <div className="hai-workout" dangerouslySetInnerHTML={{ __html: html }} />
  );
}

function OptionButtons({ options, value, onPick }: {
  options: KV[]; value: string | null; onPick: (k: string) => void;
}) {
  return (
    <div className="hai-list">
      {options.map((o, i) => (
        <button key={o.key} type="button" className="hai-opt" style={{ '--i': i } as CSSProperties} aria-pressed={value === o.key} onClick={() => onPick(o.key)}>{o.label}</button>
      ))}
    </div>
  );
}

export default function Constructor() {
  const navigate = useNavigate();
  const [opts, setOpts] = useState<Options | null>(null);
  const [error, setError] = useState('');
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<{ session_id: number; text: string } | null>(null);
  const [completed, setCompleted] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [openHistoryId, setOpenHistoryId] = useState<number | null>(null);
  const [histBusy, setHistBusy] = useState<number | null>(null);  // отметка архивной тренировки
  const [marking, setMarking] = useState<string | null>(null);     // какая кнопка отметки ждёт ответа
  const [histStatus, setHistStatus] = useState<string | null>(null); // какая кнопка в архиве ждёт ответа

  // Анкета
  const [tier, setTier] = useState<string | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [form, setForm] = useState<Record<string, any>>({
    goal: null, muscle_group: 'auto', level: null, age_category: 'adult',
    intensity: null, duration: null, location: null,
    equipment: [] as string[], restriction: 'none', restriction_pain: null,
    wellbeing: 3, fatigue: null, after_game: false,
  });

  const loadHistory = () => { api.constructorHistory().then(setHistory).catch(() => {}); };
  const loadOptions = () => { setError(''); api.constructorOptions().then(setOpts).catch(e => setError(e.message)); };

  useEffect(() => {
    loadOptions();
    loadHistory();
  }, []);

  // Направление смены шага: вперёд — карточка въезжает справа, назад — слева.
  const stepDir = useRef<'fwd' | 'back'>('fwd');
  const lastStep = useRef(stepIdx);
  if (lastStep.current !== stepIdx) { stepDir.current = stepIdx > lastStep.current ? 'fwd' : 'back'; lastStep.current = stepIdx; }

  const head = (onBack: () => void) => (
    <header className="ah-head">
      <button type="button" className="ah-back" onClick={onBack} aria-label="Назад" title="Назад"><Arrow dir="left" size={20} /></button>
      <div className="hai-head-copy">
        <span className="ah-kicker">ASA AI · тренировки</span>
        <h1 className="ah-title">Конструктор</h1>
      </div>
    </header>
  );
  if (error && !opts) return <div className="asa-hut hut-ai hai-page">{head(() => navigate('/asa-ai'))}
    <HaiState tone="error" icon={<Icon name="close" size={48} tone="coral" detail="full" />} title="Конструктор не загрузился"
      action={<button type="button" className="ah-btn sm line" onClick={loadOptions}><Arrow dir="right" size={16} />Попробовать снова</button>}>{error}</HaiState></div>;
  if (!opts) return <div className="asa-hut hut-ai hai-page">{head(() => navigate('/asa-ai'))}<HaiState tone="loading">Загружаем конструктор...</HaiState></div>;

  // Кулдаун генерации (анти-фарм): показываем ДО выбора тарифа/заполнения.
  const _cdDate = opts.next_available_at ? new Date(opts.next_available_at) : null;
  const onCooldown = !!_cdDate && _cdDate.getTime() > Date.now();
  const _cdLeft = _cdDate ? Math.max(0, _cdDate.getTime() - Date.now()) : 0;
  const cdH = Math.floor(_cdLeft / 3600000);
  const cdM = Math.floor((_cdLeft % 3600000) / 60000);

  const isExtended = tier === 'extended' || tier === 'week';

  // Последовательность шагов
  type Step = { key: string; title: string; render: () => JSX.Element; canNext?: boolean };
  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));
  const next = () => setStepIdx(i => i + 1);
  const pickAndNext = (k: string) => (v: string) => { set(k, v); setStepIdx(i => i + 1); };

  const steps: Step[] = [
    {
      key: 'goal', title: 'Какая цель тренировки?',
      render: () => <OptionButtons options={opts.goals} value={form.goal} onPick={pickAndNext('goal')} />,
    },
    {
      key: 'muscle', title: 'Акцент на мышцы',
      render: () => <OptionButtons options={opts.muscles} value={form.muscle_group} onPick={pickAndNext('muscle_group')} />,
    },
    {
      key: 'level', title: 'Твой уровень подготовки',
      render: () => <OptionButtons options={opts.levels} value={form.level} onPick={pickAndNext('level')} />,
    },
    ...(isExtended ? [{
      key: 'age', title: 'Возраст',
      render: () => <OptionButtons options={opts.ages} value={form.age_category} onPick={pickAndNext('age_category')} />,
    }] : []),
    {
      key: 'intensity', title: 'Какую нагрузку хочешь?',
      render: () => <OptionButtons options={opts.intensities} value={form.intensity} onPick={pickAndNext('intensity')} />,
    },
    {
      key: 'duration', title: 'Сколько времени есть?',
      render: () => (
        <OptionButtons
          options={opts.durations.map(d => ({ key: String(d), label: `${d} минут` }))}
          value={form.duration ? String(form.duration) : null}
          onPick={(v) => { set('duration', Number(v)); next(); }}
        />
      ),
    },
    {
      key: 'location', title: 'Где тренируешься?',
      render: () => <OptionButtons options={opts.locations} value={form.location} onPick={pickAndNext('location')} />,
    },
    {
      key: 'equipment', title: 'Какой инвентарь есть? (можно несколько)',
      render: () => (
        <>
          <div className="ah-chips">
            {opts.equipment.map(o => {
              const sel = form.equipment.includes(o.key);
              return (
                <button key={o.key} type="button" className="ah-chip" aria-pressed={sel}
                  onClick={() => set('equipment', sel ? form.equipment.filter((e: string) => e !== o.key) : [...form.equipment, o.key])}
                >{sel && <Icon name="tick" size={14} />}{o.label}</button>
              );
            })}
          </div>
          <div className="hai-stack">
            <button type="button" className="ah-btn primary wide" onClick={next}>
              Дальше <Arrow size={18} />
            </button>
          </div>
        </>
      ),
    },
    {
      key: 'restriction', title: 'Есть боли или ограничения?',
      render: () => (
        <OptionButtons options={opts.restrictions} value={form.restriction}
          onPick={(v) => {
            set('restriction', v);
            if (v === 'none') { set('restriction_pain', null); setStepIdx(i => i + 2); }
            else next();
          }} />
      ),
    },
    {
      key: 'pain', title: 'Насколько сильная боль?',
      render: () => <OptionButtons options={opts.pain_levels} value={form.restriction_pain} onPick={pickAndNext('restriction_pain')} />,
    },
    ...(isExtended ? [
      {
        key: 'wellbeing', title: 'Самочувствие сегодня',
        render: () => (
          <div className="hai-panel">
            <div className="hai-dial"><b key={form.wellbeing}>{form.wellbeing}</b><small>/5</small></div>
            <input className="hai-range" type="range" min={1} max={5} value={form.wellbeing} aria-label="Самочувствие от 1 до 5"
              onChange={e => set('wellbeing', Number(e.target.value))} />
            <div className="hai-range-legend">
              <span>Плохо</span><span>Отлично</span>
            </div>
            <div className="hai-stack">
              <button type="button" className="ah-btn primary wide" onClick={next}>Дальше <Arrow size={18} /></button>
            </div>
          </div>
        ),
      },
      {
        key: 'fatigue', title: 'Уровень усталости',
        render: () => (
          <OptionButtons
            options={[
              { key: 'low', label: 'Низкая — полон сил' },
              { key: 'medium', label: 'Средняя' },
              { key: 'high', label: 'Высокая — очень устал' },
            ]}
            value={form.fatigue} onPick={pickAndNext('fatigue')} />
        ),
      },
      {
        key: 'after_game', title: 'Вчера была игра или тяжёлая тренировка?',
        render: () => (
          <OptionButtons
            options={[{ key: 'yes', label: 'Да' }, { key: 'no', label: 'Нет' }]}
            value={form.after_game ? 'yes' : 'no'}
            onPick={(v) => { set('after_game', v === 'yes'); next(); }} />
        ),
      },
    ] : []),
  ];

  async function generate() {
    if (!tier) return;
    setGenerating(true); setError('');
    try {
      const res = await api.constructorGenerate({
        tier,
        goal: form.goal,
        muscle_group: form.muscle_group,
        level: form.level,
        age_category: form.age_category,
        intensity: form.intensity,
        duration: form.duration,
        location: form.location,
        equipment: form.equipment,
        restriction: form.restriction,
        restriction_pain: form.restriction_pain,
        wellbeing: isExtended ? form.wellbeing : undefined,
        fatigue: isExtended ? form.fatigue : undefined,
        after_game: isExtended ? form.after_game : false,
      });
      setResult({ session_id: res.session_id, text: res.workout_text });
      setCompleted(null);
      loadHistory();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setGenerating(false);
    }
  }

  async function _markSession(sessionId: number, status: 'full' | 'partial' | 'skipped'): Promise<string> {
    const res = await api.constructorComplete(sessionId, status);
    loadHistory();
    if (status === 'skipped') return 'Отмечено как пропущенная';
    if (!res.xp_gained) return 'Отмечено (награда даётся раз в 24 ч за свежую тренировку)';
    return `Отлично! +${res.xp_gained} XP и +${res.coins_gained} ₳`;
  }

  async function markComplete(status: 'full' | 'partial' | 'skipped') {
    if (!result || marking) return;
    setMarking(status);
    try { setCompleted(await _markSession(result.session_id, status)); }
    catch (e: any) { setError(e.message); }
    finally { setMarking(null); }
  }

  // Отметить тренировку из архива (истории), если она ещё не отмечена.
  async function markHistory(sessionId: number, status: 'full' | 'partial' | 'skipped') {
    setHistBusy(sessionId); setError('');
    try { await _markSession(sessionId, status); }
    catch (e: any) { setError(e.message); }
    finally { setHistBusy(null); }
  }

  function reset() {
    setTier(null); setStepIdx(0); setResult(null); setCompleted(null); setError('');
    setForm({
      goal: null, muscle_group: 'auto', level: null, age_category: 'adult',
      intensity: null, duration: null, location: null,
      equipment: [], restriction: 'none', restriction_pain: null,
      wellbeing: 3, fatigue: null, after_game: false,
    });
  }

  const STATUS_LABEL: Record<string, string> = {
    generated: 'Новая', completed: 'Выполнена', skipped: 'Пропущена', started: 'Начата',
  };

  const STATUS_TONE: Record<string, string> = { completed: 'done', skipped: 'skip', generated: 'new', started: 'gold' };
  const TIER_ICON: Record<string, string> = { basic: 'strength', extended: 'target', week: 'sequence' };
  const tierInfo = opts.tiers.find(t => t.key === tier);

  // Кнопки отметки: награда — золото, частично — линия, пропуск — тихая; ждущая показывает спиннер.
  const markButtons = (busy: string | null, onMark: (s: 'full' | 'partial' | 'skipped') => void) => (
    <div className="hai-actions">
      <button type="button" className="ah-btn gold grow" disabled={!!busy} data-loading={busy === 'full' || undefined} onClick={() => onMark('full')}>
        {busy === 'full' ? <Spin size={16} /> : <Icon name="tick" size={18} />} Выполнил (+20)
      </button>
      <button type="button" className="ah-btn line" disabled={!!busy} data-loading={busy === 'partial' || undefined} onClick={() => onMark('partial')}>
        {busy === 'partial' && <Spin size={16} />}Частично
      </button>
      <button type="button" className="ah-btn" disabled={!!busy} data-loading={busy === 'skipped' || undefined} onClick={() => onMark('skipped')}>
        {busy === 'skipped' && <Spin size={16} />}Пропустил
      </button>
    </div>
  );

  return (
    <div className="asa-hut hut-ai hai-page">
      {head(() => (tier && !result ? reset() : navigate('/asa-ai')))}

      {error && <p className="ah-error" role="alert" onClick={() => setError('')}><span style={{ flex: 1 }}>{error}</span><Icon name="close" size={16} /></p>}

      {/* Программа от тренера — отдельный режим (ASA Coach) */}
      {!tier && !result && (
        <button type="button" className="hai-row lit ah-rise" onClick={() => navigate('/program')}>
          <Icon name="program" size={40} />
          <span className="hai-row-copy">
            <b>Программа от тренера</b>
            <small>Готовые тренировки по дням с видео и разбором</small>
          </span>
          <Chevron size={18} className="hai-chev" />
        </button>
      )}

      {/* ── Результат ── */}
      {result ? (
        <>
          <div className="hai-panel hai-reveal" style={{ marginTop: 4 }}>
            <div className="hai-panel-head">
              <Icon name="target" size={40} />
              <div><b>Твоя тренировка</b><small>Собрано ASA AI{tierInfo ? ` · ${tierInfo.name}` : ''}{form.duration ? ` · ${form.duration} мин` : ''}</small></div>
            </div>
            <WorkoutText text={result.text} />
          </div>

          <div className="hai-stack">
            <button type="button" className="ah-btn primary wide" style={{ '--i': 0 } as CSSProperties}
              onClick={() => navigate(`/coach/${result.session_id}`)}>
              <Icon name="bolt" size={18} /> Начать · ASA Coach
            </button>
          </div>

          {completed ? (
            <p className="ah-ok" style={{ marginTop: 12 }}><Icon name="check" size={18} />{completed}</p>
          ) : (
            <>
              <div className="hai-h"><h2><Icon name="flag" size={18} /> Как прошла тренировка?</h2></div>
              {markButtons(marking, markComplete)}
            </>
          )}

          <div className="hai-stack">
            <button type="button" className="ah-btn line wide" onClick={reset}>
              <Icon name="plus" size={18} /> Новая тренировка
            </button>
          </div>
        </>
      ) : !tier ? (
        /* ── Выбор тарифа ── */
        <>
          <div className="hai-h"><h2>Собрать тренировку</h2><span>Формат</span></div>
          {onCooldown && (
            <div className="hai-notice" role="status">
              <Icon name="clock" size={36} tone="gold" />
              <span>Новую тренировку можно составить раз в 24 часа.<br /><b>Доступно через {cdH} ч {cdM} мин</b></span>
            </div>
          )}
          <div className="hai-list">
            {opts.tiers.map((t, i) => (
              <button key={t.key} type="button" className="hai-row ah-rise" style={{ '--i': i + 1 } as CSSProperties} disabled={onCooldown}
                onClick={() => { if (onCooldown) return; setTier(t.key); setStepIdx(0); }}>
                <Icon name={TIER_ICON[t.key] ?? 'constructor'} size={36} />
                <span className="hai-row-copy">
                  <b>{t.name}</b>
                  <small>{t.desc}</small>
                </span>
                <span className="hai-price">{t.price} ₳</span>
              </button>
            ))}
          </div>
          <p className="hai-foot">Монеты списываются при создании тренировки</p>

          {/* История */}
          {history.length > 0 && (
            <>
              <div className="hai-h"><h2><Icon name="program" size={18} /> Мои тренировки</h2><span className="hai-count">{history.length}</span></div>
              <div className="hai-list">
                {history.map(h => (
                  <div key={h.id} className="hai-acc" data-open={openHistoryId === h.id}>
                    <button type="button" aria-expanded={openHistoryId === h.id} onClick={() => setOpenHistoryId(openHistoryId === h.id ? null : h.id)}>
                      <span className="hai-tag" data-tone={STATUS_TONE[h.status] ?? 'new'}>{STATUS_LABEL[h.status] ?? 'Новая'}</span>
                      <span className="hai-row-copy">
                        <b style={{ fontSize: 14 }}>{h.goal} · {h.duration} мин</b>
                        <small>{h.tier_name} · {new Date(h.created_at).toLocaleDateString('ru', { day: 'numeric', month: 'short' })}</small>
                      </span>
                      <Chevron dir="down" size={18} />
                    </button>
                    {openHistoryId === h.id && (
                      <div className="hai-acc-body">
                        <WorkoutText text={h.workout_text} />
                        {/* Кнопки вернулись: неотмеченную тренировку из архива можно отметить */}
                        {(h.status === 'generated' || h.status === 'started') &&
                          markButtons(histBusy === h.id ? histStatus : null, st => { setHistStatus(st); void markHistory(h.id, st); })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      ) : (
        /* ── Шаги анкеты ── */
        <>
          <div className="hai-progress">
            <div className="hai-bar"><i style={{ transform: `scaleX(${stepIdx / steps.length})` }} /></div>
            <span>{Math.min(stepIdx + 1, steps.length)}/{steps.length}</span>
          </div>

          {stepIdx < steps.length ? (
            <div key={steps[stepIdx].key} className="hai-step" data-dir={stepDir.current}>
              <h2 className="hai-q">{steps[stepIdx].title}</h2>
              {steps[stepIdx].render()}
              {stepIdx > 0 && (
                <button type="button" className="ah-btn sm hai-back-step"
                  onClick={() => setStepIdx(i => Math.max(0, i - (steps[i - 1]?.key === 'pain' && form.restriction === 'none' ? 2 : 1)))}>
                  <Arrow dir="left" size={16} /> Назад
                </button>
              )}
            </div>
          ) : (
            /* Подтверждение и генерация */
            <div key="confirm" className="hai-panel hai-center hai-step" data-dir="fwd">
              <Icon name={generating ? 'spark' : 'strength'} size={56} className={generating ? 'hai-thinking' : undefined} />
              <h2 className="hai-q" style={{ margin: '12px 0 6px' }}>{generating ? 'ASA AI собирает план' : 'Всё готово!'}</h2>
              <p className="ah-note">
                {tierInfo?.name ?? 'Тренировка'} · стоимость <span className="hai-price inline">{tierInfo?.price} ₳</span>
              </p>
              <p className="ah-note" style={{ marginTop: 6, fontSize: 12, color: 'var(--hut-mute)' }}>Монеты спишутся только после успешной генерации</p>
              <div className="hai-stack">
                <button type="button" className="ah-btn gold wide" data-loading={generating || undefined}
                  disabled={generating} onClick={generate}>
                  {generating ? <Spin size={18} /> : <Glyph icon={Sparkles} size={18} />}{generating ? 'Составляем тренировку...' : 'Составить тренировку'}
                </button>
                <button type="button" className="ah-btn wide" disabled={generating} onClick={reset}>
                  Отмена
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
