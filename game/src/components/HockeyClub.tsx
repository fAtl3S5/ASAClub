import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { sfx } from './HockeySound';
import { clubApi, type ClubDirectoryRow, type ClubSettings, type PublicClub } from '../api/hockey';
import { CardFramePreview, displayName, initialsOf, setOwnCardFrame } from './HockeyUi';
import { request } from '../api/client';
import { clubJinglePreview } from './HockeySound';
import { CREST_LABEL, CREST_PATTERNS, CREST_SHAPES, Crest, EMBLEM_LABEL, PATTERN_LABEL, joinCrest, splitCrest } from './HockeyCrest';
import '../hm7-shell.css';
import { ClubViewer } from './HockeyClubViewer';
import LockerDialog from './locker/LockerDialog';
import { ArrowRight, Check, ChevronRight, LoaderCircle, MapPin, Music2, Palette, Play, Shield, SlidersHorizontal, Sparkles, Square, Volume2 } from 'lucide-react';
import { XpGem } from './home/StatIcons';
import '../hockey-club-editor.css';

// The crest (shape, symbol, colours) is drawn by HockeyCrest; uploading a club logo is a later step (it needs moderation).
const COLOR_LABEL: Record<string, string> = {
  red: 'Красный', blue: 'Синий', green: 'Зелёный', gold: 'Золотой', purple: 'Фиолетовый', orange: 'Оранжевый',
  cyan: 'Голубой', white: 'Белый', black: 'Чёрный', navy: 'Тёмно-синий', teal: 'Бирюзовый', maroon: 'Бордовый',
  silver: 'Серебряный', crimson: 'Малиновый', sky: 'Небесный', lime: 'Лайм', pink: 'Розовый', ice: 'Ледяной',
  graphite: 'Графит', bronze: 'Бронзовый', mint: 'Мятный',
};
// Ready pairs of colours: a tap sets both at once. Only colours the server knows are offered.
const SCHEMES: [string, string, string][] = [
  ['Лёд и ночь', 'navy', 'ice'], ['Огонь', 'crimson', 'gold'], ['Тайга', 'green', 'white'], ['Гроза', 'graphite', 'sky'],
  ['Закат', 'orange', 'navy'], ['Аметист', 'purple', 'silver'], ['Мята', 'mint', 'graphite'], ['Бронза', 'black', 'bronze'],
  ['Северное сияние', 'teal', 'lime'], ['Вишня', 'maroon', 'pink'],
];
const errText = (e: unknown) => (e as Error).message || 'Что-то пошло не так. Попробуйте ещё раз.';

export function ClubBadge({ emblem, bg, fg, size = 56, crest }: { emblem: string; bg: string; fg: string; size?: number; crest?: string }) {
  return <span className="hk-badge-crest" aria-hidden="true"><Crest emblem={emblem} crest={crest} color1={bg} color2={fg} size={size} /></span>;
}

// One choice per window; the shared dialog keeps focus and mobile safe areas intact.
type Choice = { id: string; label: string; art: ReactNode };
function ChoiceSheet({ title, choices, value, onPick, onClose }: {
  title: string; choices: Choice[]; value: string; onPick: (id: string) => void; onClose: () => void;
}) {
  return (
    <LockerDialog title={title} subtitle="Выберите вариант — он сразу появится на гербе." onClose={onClose} className="hm-club-choice-window">
        <div className="hm-club-choice-grid">
          {choices.map(c => (
            <button key={c.id} type="button" className="hm-club-choice" aria-pressed={value === c.id}
              onClick={() => { onPick(c.id); onClose(); }}>
              {c.art}
              <span>{c.label}</span>
              {value === c.id && <Check className="hm-club-choice-check" size={13} aria-hidden="true" />}
            </button>
          ))}
        </div>
    </LockerDialog>
  );
}

// ---- «Вид клуба»: things for crystals that change how the club looks and sounds. No strength. ----
type LookItem = { id: string; kind: 'fx' | 'frame' | 'jingle'; name: string; about: string; price: number; code: string; owned: boolean; equipped: boolean };
type LooksState = { balance: number; kinds: { id: string; title: string }[]; worn: Record<string, string>; items: LookItem[] };
const looksApi = {
  get: () => request<LooksState>('/api/hockey/club/looks'),
  buy: (id: string) => request<LooksState>(`/api/hockey/club/looks/${id}/buy`, { method: 'POST' }),
  wear: (id: string, on: boolean) => request<LooksState>(`/api/hockey/club/looks/${id}/wear`, { method: 'POST', body: JSON.stringify({ on }) }),
};
const KIND_NOTE: Record<string, string> = {
  fx: 'Герб оживает везде, где его видят соперники.', frame: 'Рамка видна вам и тем, кто открывает ваш клуб.', jingle: 'Играет после гола вашего клуба на домашней арене.',
};
const crystalWord = (value: number) => {
  const last = Math.abs(value) % 100;
  return last >= 11 && last <= 14 ? 'кристаллов' : last % 10 === 1 ? 'кристалл' : last % 10 >= 2 && last % 10 <= 4 ? 'кристалла' : 'кристаллов';
};
const crystalAmount = (value: number) => `${value.toLocaleString('ru-RU')} ${crystalWord(value)}`;
function CrystalPrice({ amount, compact = false }: { amount: number; compact?: boolean }) {
  return <span className="hm-club-crystal-price"><XpGem size={compact ? 22 : 25} className="hm-club-crystal" /><span>{compact ? amount.toLocaleString('ru-RU') : crystalAmount(amount)}</span></span>;
}

export function ClubLooksBlock({ club, onChanged }: { club: ClubSettings; onChanged?: () => void }) {
  const [data, setData] = useState<LooksState | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState<LookItem | null>(null);
  const [retry, setRetry] = useState(0);
  const [listening, setListening] = useState<{ id: string; phase: 'loading' | 'playing' } | null>(null);
  const [soundError, setSoundError] = useState<{ id: string; message: string } | null>(null);
  const [soundStatus, setSoundStatus] = useState('');
  const previewSequence = useRef(0);
  const previewItem = useRef('');
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopPreview = useCallback((message = '') => {
    previewSequence.current += 1;
    previewItem.current = '';
    if (previewTimer.current) clearTimeout(previewTimer.current);
    previewTimer.current = null;
    clubJinglePreview.stop();
    setListening(null);
    setSoundStatus(message);
  }, []);
  useEffect(() => {
    clubJinglePreview.preload();
    const onHidden = () => { if (document.hidden) stopPreview(); };
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      previewSequence.current += 1;
      if (previewTimer.current) clearTimeout(previewTimer.current);
      clubJinglePreview.stop();
    };
  }, [stopPreview]);
  useEffect(() => {
    let active = true;
    setError('');
    looksApi.get().then(next => { if (active) setData(next); })
      .catch(e => { if (active) setError(errText(e)); });
    return () => { active = false; };
  }, [retry]);
  const listen = async (item: LookItem) => {
    if (previewItem.current === item.id) { stopPreview('Прослушивание остановлено.'); return; }
    stopPreview();
    const sequence = previewSequence.current;
    previewItem.current = item.id;
    setSoundError(null);
    setListening({ id: item.id, phase: 'loading' });
    setSoundStatus(`Подготавливаем звук: ${item.name}.`);
    try {
      const result = await clubJinglePreview.play(item.code);
      if (sequence !== previewSequence.current) return;
      if (!result.ok) {
        previewItem.current = '';
        setListening(null);
        setSoundStatus('');
        if (!result.cancelled) setSoundError({ id: item.id, message: result.error || 'Не удалось включить звук. Нажмите «Слушать» ещё раз.' });
        return;
      }
      setListening({ id: item.id, phase: 'playing' });
      setSoundStatus(`Играет: ${item.name}.`);
      previewTimer.current = setTimeout(() => {
        if (sequence === previewSequence.current) stopPreview('Прослушивание завершено.');
      }, result.durationMs ?? 5000);
    } catch (e) {
      if (sequence !== previewSequence.current) return;
      stopPreview();
      setSoundError({ id: item.id, message: errText(e) });
    }
  };
  if (!data) return <div className="hm-club-looks-status">
    {error ? <><p className="hm-club-error" role="alert">{error}</p>
      <button type="button" className="hm-club-secondary" onClick={() => setRetry(n => n + 1)}>Повторить загрузку</button></>
      : <p className="hm-club-note" role="status">Загружаем оформление клуба…</p>}
  </div>;
  const act = async (fn: () => Promise<LooksState>, id: string) => {
    if (busy) return;
    stopPreview();
    setBusy(id); setError('');
    try {
      const next = await fn();
      setData(next); setConfirm(null);
      setOwnCardFrame(next.worn.frame || '');
      window.dispatchEvent(new Event('asa:crystals-changed'));
      sfx.ui('reward'); onChanged?.();
    } catch (e) { setError(errText(e)); }
    finally { setBusy(''); }
  };
  const [shape, pattern] = splitCrest(club.crest);
  const preview = (it: LookItem, size = 40) => {
    if (it.kind === 'fx') return <Crest emblem={club.emblem} crest={`${shape}:${pattern}:${it.code}`} color1={club.color1_hex} color2={club.color2_hex} size={size} />;
    if (it.kind === 'frame') return <CardFramePreview code={it.code} size={size} />;
    return <span className="hm7-look-note" aria-hidden="true"><Music2 size={27} strokeWidth={1.7} /></span>;
  };
  const listenButton = (item: LookItem) => {
    const active = listening?.id === item.id;
    const loading = active && listening.phase === 'loading';
    return <button type="button" className={`hm-club-look-listen${active ? ' is-playing' : ''}`}
      aria-label={`${active ? 'Остановить' : 'Слушать'}: ${item.name}`} aria-pressed={active} aria-busy={loading} disabled={!!busy}
      onClick={() => void listen(item)}>
      {loading ? <LoaderCircle size={17} className="hm-club-sound-loading" aria-hidden="true" /> : active ? <Square size={15} fill="currentColor" aria-hidden="true" /> : <Play size={16} fill="currentColor" aria-hidden="true" />}
      <span>{loading ? 'Подготовка…' : active ? 'Остановить' : 'Слушать'}</span>
    </button>;
  };
  const openPurchase = (item: LookItem) => {
    stopPreview();
    setSoundError(null);
    setError('');
    setConfirm(item);
  };
  const closePurchase = () => { if (!busy) { stopPreview(); setConfirm(null); } };
  return (
    <section className="hm-club-appearance" aria-label="Оформление клуба">
      <header className="hm-club-wallet">
        <div className="hm-club-wallet-main"><XpGem size={48} className="hm-club-crystal" /><div><span>Кристаллы</span><strong className="hk-num">{data.balance.toLocaleString('ru-RU')}</strong></div><small>Ваш баланс</small></div>
        <p>Валюта для оформления клуба. Кристаллы можно получить за итоги сезона в Лиге и за достижения.</p>
      </header>
      <p className="hm-club-appearance-note">Каждое оформление покупается один раз. На силу команды не влияет.</p>
      {error && !confirm && <p className="hm-club-error" role="alert">{error}</p>}
      <span className="sr-only" role="status" aria-live="polite">{soundStatus}</span>
      {data.kinds.map(k => (
        <div key={k.id} className="hm-club-look-kind">
          <h4>{k.title}<small>{KIND_NOTE[k.id]}</small></h4>
          {k.id === 'jingle' && <p className="hm-club-sound-help"><Volume2 size={16} aria-hidden="true" /><span>Можно послушать до покупки. Прослушивание не меняет настройки звука игры.</span></p>}
          <ul>
            {data.items.filter(it => it.kind === k.id).map(it => (
              <li key={it.id} className={`hm-club-look-card${it.kind === 'jingle' ? ' has-sound' : ''}${it.equipped ? ' is-equipped' : ''}`}
                data-look-kind={it.kind} data-look-code={it.code}>
                <div className="hm-club-look-art" aria-hidden="true">{preview(it)}</div>
                <div className="hm-club-look-copy"><b>{it.name}</b><p>{it.about}</p>
                  {it.owned && <small className="hm-club-look-owned"><Check size={12} aria-hidden="true" />{it.equipped ? 'Используется' : 'Уже куплено'}</small>}
                </div>
                <div className={`hm-club-look-actions${it.kind === 'jingle' ? ' has-sound' : ''}`}>
                  {it.kind === 'jingle' && listenButton(it)}
                  {it.owned
                    ? <button type="button" className="hm-club-look-equip" disabled={!!busy} aria-pressed={it.equipped}
                        onClick={() => void act(() => looksApi.wear(it.id, !it.equipped), it.id)}>{busy === it.id ? 'Сохраняем…' : it.equipped ? 'Отключить' : 'Выбрать'}</button>
                    : <button type="button" className="hm-club-look-buy" disabled={!!busy} aria-haspopup="dialog"
                        aria-label={`Купить «${it.name}» за ${crystalAmount(it.price)}`} onClick={() => openPurchase(it)}>
                        <span>Купить</span><CrystalPrice amount={it.price} compact />
                      </button>}
                </div>
                {soundError?.id === it.id && !confirm && <p className="hm-club-look-error" role="alert">{soundError.message}</p>}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {confirm && (
        <LockerDialog title={confirm.name} subtitle="Оформление клуба · Покупка навсегда" onClose={closePurchase} className="hm-club-purchase-window"
          footer={<>
            {error && <p className="hm-club-error" role="alert">{error}</p>}
            {data.balance < confirm.price
              ? <p className="hm-club-purchase-missing">Не хватает {crystalAmount(confirm.price - data.balance)}. Их можно получить за итоги сезона в Лиге и за достижения.</p>
              : <button type="button" className="hm-club-purchase-confirm" disabled={!!busy}
                  aria-label={busy ? 'Покупаем…' : `Купить «${confirm.name}» за ${crystalAmount(confirm.price)}`}
                  onClick={() => void act(() => looksApi.buy(confirm.id), confirm.id)}>
                  {busy ? 'Покупаем…' : <><span>Купить</span><CrystalPrice amount={confirm.price} compact /></>}
                </button>}
            <button type="button" className="hm-club-purchase-cancel" disabled={!!busy} onClick={closePurchase}>Вернуться к оформлению</button>
          </>}>
            <div className="hm-club-purchase-art" data-look-kind={confirm.kind} data-look-code={confirm.code}>{preview(confirm, 96)}</div>
            <p className="hm-club-purchase-about">{confirm.about}. {KIND_NOTE[confirm.kind]}</p>
            {confirm.kind === 'jingle' && <div className="hm-club-purchase-listen">{listenButton(confirm)}
              <small>Прослушайте перед покупкой.</small>
              {soundError?.id === confirm.id && <p className="hm-club-look-error" role="alert">{soundError.message}</p>}
            </div>}
            <dl className="hm-club-purchase-receipt">
              <div><dt>Стоимость</dt><dd><CrystalPrice amount={confirm.price} /></dd></div>
              <div><dt>Ваш баланс</dt><dd><CrystalPrice amount={data.balance} /></dd></div>
              {data.balance >= confirm.price && <div><dt>После покупки</dt><dd><CrystalPrice amount={data.balance - confirm.price} /></dd></div>}
            </dl>
        </LockerDialog>
      )}
    </section>
  );
}

// ---- Team identity, shared by first launch and the settings page. ----
type ClubEditorProps = {
  initialClub?: ClubSettings;
  onCreated?: (club: ClubSettings) => void;
  onSaved?: (name: string) => void;
  onDone?: () => void;
};
type EditorStep = 'identity' | 'emblem' | 'colours';
const EDITOR_STEPS: { id: EditorStep; title: string; icon: typeof Shield }[] = [
  { id: 'identity', title: 'Команда', icon: SlidersHorizontal },
  { id: 'emblem', title: 'Эмблема', icon: Shield },
  { id: 'colours', title: 'Цвета', icon: Palette },
];

export function ClubEditor({ initialClub, onCreated, onSaved, onDone }: ClubEditorProps) {
  const [search, setSearch] = useSearchParams();
  const [club, setClub] = useState<ClubSettings | null>(initialClub ?? null);
  const [name, setName] = useState(initialClub?.name ?? '');
  const [city, setCity] = useState(initialClub?.city ?? '');
  const [emblem, setEmblem] = useState(initialClub?.emblem ?? 'shield');
  const [crest, setCrest] = useState(splitCrest(initialClub?.crest)[0]);
  const [pattern, setPattern] = useState(splitCrest(initialClub?.crest)[1]);
  const [color1, setColor1] = useState(initialClub?.color1 ?? 'red');
  const [color2, setColor2] = useState(initialClub?.color2 ?? 'white');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(!initialClub);
  const [retry, setRetry] = useState(0);
  const [step, setStep] = useState<EditorStep>('identity');
  const [sheet, setSheet] = useState<'crest' | 'pattern' | 'emblem' | 'color1' | 'color2' | null>(null);
  const saving = useRef(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const editor = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (initialClub) return;
    let active = true;
    setLoading(true); setError('');
    clubApi.get().then(c => {
      if (!active) return;
      setClub(c); setName(c.name); setCity(c.city); setEmblem(c.emblem);
      const [sh, pt] = splitCrest(c.crest); setCrest(sh); setPattern(pt);
      setColor1(c.color1); setColor2(c.color2);
    }).catch(e => { if (active) setError(errText(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [initialClub, retry]);

  if (!club) return <section className="hm-club-editor" aria-label="Настройки команды" aria-busy={loading}>
    {loading ? <p className="hm-club-note" role="status">Загружаем команду…</p> : <>
      <p className="hm-club-error" role="alert">{error || 'Не удалось загрузить команду.'}</p>
      <button className="hm-club-primary" type="button" onClick={() => setRetry(n => n + 1)}>Повторить</button>
    </>}
  </section>;

  const colors = club.colors;
  const creating = !club.created;
  const showLooks = !creating && search.get('clubSection') === 'looks';
  const normalizedName = name.trim().replace(/\s+/g, ' ');
  const validName = normalizedName.length >= 3 && normalizedName.length <= 30;
  const sameColours = color1 === color2;
  const initials = initialsOf(normalizedName || 'Команда');
  const currentStep = EDITOR_STEPS.findIndex(s => s.id === step);
  const focusPanel = () => requestAnimationFrame(() => { title.current?.focus({ preventScroll: true }); editor.current?.scrollIntoView({ block: 'start', behavior: 'auto' }); });
  const selectStep = (next: EditorStep) => {
    if (saving.current) return;
    setStep(next); setError(''); setMsg('');
    if (showLooks) setSearch(prev => { const params = new URLSearchParams(prev); params.delete('clubSection'); return params; });
    focusPanel();
  };
  const selectLooks = () => {
    if (saving.current || showLooks) return;
    setSearch(prev => { const params = new URLSearchParams(prev); params.set('clubSection', 'looks'); return params; });
    focusPanel();
  };
  const nextStep = () => {
    if (!validName) { setError('Название команды: от 3 до 30 символов.'); nameInput.current?.focus(); return; }
    selectStep(EDITOR_STEPS[currentStep + 1].id);
  };
  const save = async () => {
    if (saving.current) return;
    if (!validName) { setStep('identity'); setError('Название команды: от 3 до 30 символов.'); requestAnimationFrame(() => nameInput.current?.focus()); return; }
    if (sameColours) { setStep('colours'); setError('Выберите два разных цвета команды.'); return; }
    saving.current = true; setBusy(true); setError(''); setMsg('');
    try {
      const saved = await clubApi.save({ name: normalizedName, city: city.trim(), emblem, crest: joinCrest(crest, pattern), color1, color2 });
      const next = { ...club, ...saved, created: true };
      setClub(next); setName(saved.name); setCity(saved.city);
      sfx.ui('build');
      setMsg(creating ? 'Команда создана. Добро пожаловать в хоккейный менеджер!' : 'Изменения сохранены.');
      // Only a successful server save can open the manager. Pass the complete state, without a second GET.
      if (creating) onCreated?.(next);
      onSaved?.(saved.name);
    } catch (e) { setError(errText(e)); }
    finally { saving.current = false; setBusy(false); }
  };
  const crestOf = (e: string, c: string, size: number, pt = pattern) => <Crest emblem={e} crest={joinCrest(c, pt)} color1={colors[color1]} color2={colors[color2]} size={size} />;
  const shapes = club.crests ?? CREST_SHAPES;
  const patterns = (club as { patterns?: string[] }).patterns ?? CREST_PATTERNS;
  const schemes = SCHEMES.filter(([, a, b]) => colors[a] && colors[b]);
  const swatch = (c: string) => <span className="hm-club-swatch" style={{ background: colors[c] }} aria-hidden="true" />;
  const colourChoices = Object.keys(colors).map(c => ({ id: c, label: COLOR_LABEL[c] ?? c, art: swatch(c) }));
  const pick = (setValue: (value: string) => void) => (value: string) => { setValue(value); setError(''); setMsg(''); };
  const row = (key: NonNullable<typeof sheet>, label: string, art: ReactNode, value: string) => (
    <button type="button" className="hm-club-setting" onClick={() => setSheet(key)} aria-haspopup="dialog" aria-label={`${label}: ${value}. Изменить`}>
      <span className="hm-club-setting-art">{art}</span>
      <span><small>{label}</small><b>{value}</b></span>
      <ChevronRight size={18} aria-hidden="true" />
    </button>
  );

  return (
    <section ref={editor} className={`hm-club-editor${creating ? ' is-creating' : ''}`} aria-label={creating ? 'Создание команды' : 'Настройки команды'}>
      <header className="hm-club-heading">
        <span className="hm-club-kicker">{creating ? 'Твоя история начинается здесь' : 'Твой клуб · Твой стиль'}</span>
        <h2>{creating ? 'Создай свою команду' : 'Настройки команды'}</h2>
        <p>{creating ? 'Придумай название и выбери цвета. После создания откроется весь менеджер.' : 'Название, город и герб команды, которые видят твои соперники.'}</p>
      </header>

      <div className="hm-club-preview" style={{ '--club-c1': colors[color1], '--club-c2': colors[color2] } as CSSProperties}>
        <span className="hm-club-preview-crest"><Crest emblem={emblem} crest={joinCrest(crest, pattern)} color1={colors[color1]} color2={colors[color2]} size={88} initials={initials} title={`Эмблема команды: ${EMBLEM_LABEL[emblem] ?? emblem}`} /></span>
        <span className="hm-club-preview-copy"><small>Хоккейный клуб</small><strong>{normalizedName || 'Твоя команда'}</strong><span><MapPin size={12} aria-hidden="true" />{city.trim() || 'Твой город'}</span></span>
        <span className="hm-club-preview-stripes" aria-hidden="true" />
      </div>

      <nav className={`hm-club-steps${creating ? '' : ' has-appearance'}`} aria-label={creating ? 'Шаги создания команды' : 'Настройки клуба'}>
        {EDITOR_STEPS.map((item, index) => <button key={item.id} type="button" aria-current={!showLooks && step === item.id ? 'step' : undefined}
          disabled={busy || (creating && index > currentStep)} onClick={() => selectStep(item.id)}>
          <item.icon size={17} aria-hidden="true" /><span>{item.title}</span>{creating && index < currentStep && <Check size={12} aria-hidden="true" />}
        </button>)}
        {!creating && <button type="button" aria-current={showLooks ? 'step' : undefined} disabled={busy} onClick={selectLooks}>
          <Sparkles size={17} aria-hidden="true" /><span>Оформление</span>
        </button>}
      </nav>

      {showLooks ? <section className="hm-club-looks-panel" aria-label="Эффекты герба и оформление клуба">
        <h3 ref={title} tabIndex={-1}>Оформление клуба</h3>
        <ClubLooksBlock club={initialClub ?? club} onChanged={() => onSaved?.(club.name)} />
      </section> : <form className="hm-club-form" onSubmit={event => { event.preventDefault(); if (creating && step !== 'colours') nextStep(); else void save(); }}>
        <fieldset disabled={busy}>
          <h3 ref={title} tabIndex={-1}>{step === 'identity' ? 'Как называется твоя команда?' : step === 'emblem' ? 'Создай узнаваемую эмблему' : 'Выбери цвета команды'}</h3>
          {step === 'identity' && <div className="hm-club-fields">
            <label htmlFor="hk-club-name">Название команды<span>От 3 до 30 символов</span></label>
            <input ref={nameInput} id="hk-club-name" value={name} maxLength={30} autoComplete="off" placeholder="Например, Северные волки" enterKeyHint="next"
              aria-invalid={!!error && !validName} onChange={e => { setName(e.target.value); setError(''); setMsg(''); }} />
            <label htmlFor="hk-club-city">Город<span>Необязательно</span></label>
            <input id="hk-club-city" value={city} maxLength={40} autoComplete="address-level2" placeholder="Откуда твоя команда?" enterKeyHint={creating ? 'next' : 'done'} onChange={e => { setCity(e.target.value); setMsg(''); }} />
            <p className="hm-club-note">{creating ? 'Всё можно будет изменить в разделе «Настройки команды».' : 'Название и город обновятся в профиле клуба и таблицах соревнований.'}</p>
          </div>}
          {step === 'emblem' && <div className="hm-club-settings">
            {row('emblem', 'Эмблема', crestOf(emblem, crest, 38), EMBLEM_LABEL[emblem] ?? emblem)}
            {row('crest', 'Форма герба', crestOf(emblem, crest, 38), CREST_LABEL[crest] ?? crest)}
            {row('pattern', 'Узор', crestOf(emblem, crest, 38), PATTERN_LABEL[pattern] ?? pattern)}
            <p className="hm-club-note">Твой логотип будет виден рядом с названием команды.</p>
          </div>}
          {step === 'colours' && <div className="hm-club-settings">
            {row('color1', 'Основной цвет', swatch(color1), COLOR_LABEL[color1] ?? color1)}
            {row('color2', 'Дополнительный цвет', swatch(color2), COLOR_LABEL[color2] ?? color2)}
            <div className="hm-club-schemes" role="group" aria-label="Готовые сочетания цветов">
              <h4>Готовые сочетания</h4><div>{schemes.map(([label, a, b]) => <button key={label} type="button" aria-pressed={color1 === a && color2 === b} aria-label={`Сочетание «${label}»`}
                onClick={() => { setColor1(a); setColor2(b); setError(''); setMsg(''); }}>
                <span aria-hidden="true" style={{ background: `linear-gradient(135deg, ${colors[a]} 0 50%, ${colors[b]} 50% 100%)` }} /><small>{label}</small>
              </button>)}</div>
            </div>
            {sameColours && <p className="hm-club-error">Основной и дополнительный цвета должны отличаться.</p>}
          </div>}
        </fieldset>
        <footer className="hm-club-actions">
          {error && <p className="hm-club-error" role="alert">{error}</p>}
          {msg && <p className="hm-club-success" role="status"><Check size={16} aria-hidden="true" />{msg}</p>}
          <div>
            {creating && currentStep > 0 && <button type="button" className="hm-club-secondary" disabled={busy} onClick={() => selectStep(EDITOR_STEPS[currentStep - 1].id)}>Назад</button>}
            <button type="submit" className="hm-club-primary" disabled={busy || (step === 'colours' && sameColours)}>
              {busy ? 'Сохраняем…' : creating && step !== 'colours' ? 'Продолжить' : creating ? 'Создать команду' : 'Сохранить изменения'}
              {!busy && <ArrowRight size={18} aria-hidden="true" />}
            </button>
          </div>
          {!creating && onDone && <button type="button" className="hm-club-return" disabled={busy} onClick={onDone}>Вернуться к команде</button>}
        </footer>
      </form>}

      {sheet === 'crest' && <ChoiceSheet title="Форма герба" value={crest} onPick={pick(setCrest)} onClose={() => setSheet(null)} choices={shapes.map(c => ({ id: c, label: CREST_LABEL[c] ?? c, art: crestOf(emblem, c, 58) }))} />}
      {sheet === 'pattern' && <ChoiceSheet title="Узор" value={pattern} onPick={pick(setPattern)} onClose={() => setSheet(null)} choices={patterns.map(pt => ({ id: pt, label: PATTERN_LABEL[pt] ?? pt, art: crestOf(emblem, crest, 58, pt) }))} />}
      {sheet === 'emblem' && <ChoiceSheet title="Эмблема" value={emblem} onPick={pick(setEmblem)} onClose={() => setSheet(null)} choices={club.emblems.map(e => ({ id: e, label: EMBLEM_LABEL[e] ?? e, art: crestOf(e, crest, 58) }))} />}
      {sheet === 'color1' && <ChoiceSheet title="Основной цвет" value={color1} onPick={pick(setColor1)} onClose={() => setSheet(null)} choices={colourChoices} />}
      {sheet === 'color2' && <ChoiceSheet title="Дополнительный цвет" value={color2} onPick={pick(setColor2)} onClose={() => setSheet(null)} choices={colourChoices} />}
    </section>
  );
}

// Kept for existing callers outside the manager.
export const ClubBlock = ClubEditor;

// ---- other clubs: leaderboard by titles, then seasons; a club opens into its public card (no coins) ----
export function ClubDirectoryBlock() {
  const [rows, setRows] = useState<ClubDirectoryRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [more, setMore] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const [error, setError] = useState('');

  const loadPage = (offset: number) => {
    setMore(true); setError('');
    clubApi.directory(offset, 50)
      .then(r => { setTotal(r.total); setRows(prev => (offset === 0 ? r.items : [...(prev ?? []), ...r.items])); })
      .catch(e => setError(errText(e)))
      .finally(() => setMore(false));
  };
  useEffect(() => { loadPage(0); }, []);

  return (
    <section className="hk-section" aria-label="Клубы игроков">
      <h2 className="hk-h2">Клубы игроков</h2>
      <p className="hk-meta">Откройте клуб, чтобы увидеть его состав, коллекцию и арену.</p>
      {error && <p className="hk-error" role="alert">{error}</p>}
      {!rows && !error && <p className="hk-meta">Загружаем клубы…</p>}
      {rows && rows.length === 0 && <p className="hk-empty">Пока нет клубов. Назовите свой в разделе «Клуб».</p>}
      {rows && rows.length > 0 && (
        <ol className="hut-clubs">
          {rows.map((row, i) => (
            <li key={row.user_id}>
              <button type="button" className={`hut-club-row${row.is_me ? ' me' : ''}`} onClick={() => setViewing(row.user_id)}
                aria-label={`Открыть клуб ${row.name}`}>
                <span className="hk-num hut-club-rank">{i + 1}</span>
                <ClubBadge emblem={row.emblem} crest={row.crest} bg={row.color1_hex} fg={row.color2_hex} size={36} />
                <span className="hut-club-name">
                  <strong><span className="hut-club-nm">{row.name}</span>{row.is_me && <span className="hut-me-tag">Вы</span>}</strong>
                  <span className="hk-meta">{row.city || 'Город не указан'}</span>
                </span>
                <span className="hut-club-titles"><b className="hk-num">{row.titles}</b><small>{row.titles === 1 ? 'титул' : 'титулов'}</small></span>
                <span className="hut-chevron" aria-hidden="true">›</span>
              </button>
            </li>
          ))}
        </ol>
      )}
      {rows && rows.length < total && (
        <button className="hk-btn line wide" style={{ marginTop: 10 }} disabled={more} onClick={() => loadPage(rows.length)}>
          Показать ещё ({total - rows.length})
        </button>
      )}
      {viewing !== null && <ClubViewer userId={viewing} onClose={() => setViewing(null)} />}
    </section>
  );
}
