// «Экипировка»: the kit designer's controls. The player preview sits above them in the page viewport.
// Every piece has its template (with a painted thumbnail), its colours from the palette and a finish; the jersey
// adds the crest placement, the number, its font, the captain's letter and the name on the back. Premium options can
// be tried on (the page shows the kit with the option, nothing is spent); the kit saves once they are bought.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Gem, ShoppingBag } from 'lucide-react';
import LockerDialog from './LockerDialog';
import type { ReactNode } from 'react';
import type { LockerClub, LockerKitOption } from '../../api/client';
import {
  COLOR_FIELD_LABEL, KIT_PIECES, PIECE_LABEL, paintThumb, type Finish, type KitContext, type KitDesign, type KitPiece, type KitRules, type PieceDesign,
} from './kitTemplates';
import './kit-options.css';

export type ColorField = 'primary' | 'secondary' | 'accent';
type Panel = 'pattern' | 'colours' | 'finish' | 'lettering';
const PANELS: { id: Panel; name: string }[] = [{ id: 'pattern', name: 'Рисунок' }, { id: 'colours', name: 'Цвета' }, { id: 'finish', name: 'Материал' }, { id: 'lettering', name: 'Надписи' }];
const FINISH_ABOUT: Record<Finish, string> = {
  standard: 'Ткань и классические детали', matte: 'Мягкая поверхность без бликов', chrome: 'Холодный металлический блеск', gold_trim: 'Золотые швы и окантовка',
};

/** The kit with one premium option tried on: a template on its own piece; a finish or a colour on the piece picked. */
export function kitWithOption(d: KitDesign, o: LockerKitOption, piece: KitPiece, field: ColorField): KitDesign {
  if (o.kind === 'template' && o.piece) { const p = o.piece as KitPiece; return { ...d, [p]: { ...d[p], template: o.ref } }; }
  if (o.kind === 'finish') return { ...d, [piece]: { ...d[piece], finish: o.ref as Finish } };
  if (o.kind === 'color') return { ...d, [piece]: { ...d[piece], [field]: o.ref } };
  return d;
}

type Props = {
  draft: KitDesign;
  onChange: (next: KitDesign) => void;
  rules: KitRules;
  options: LockerKitOption[];
  club: LockerClub;
  ctx: KitContext;
  busy: boolean;
  dirty: boolean;
  piece: KitPiece;
  onPiece: (p: KitPiece) => void;
  colorField: ColorField;
  onColorField: (f: ColorField) => void;
  /** the option being tried on right now, marked in the list */
  tryingId: string | null;
  onTry: (optionId: string) => void;
  onOpen: (optionId: string) => void;
  onBuyOption: (optionId: string) => void;
  onSave: () => void;
  onReset: () => void;
  feedback?: ReactNode;
  editing: boolean;
  onEditing: (open: boolean) => void;
  coins: number;
  crystals: number;
  onShowBack: (back: boolean) => void;
};

const price = (o: LockerKitOption) => (o.crystals > 0 ? `${o.crystals} крист.` : `${o.price.toLocaleString('ru-RU')} ₳`);
const BuyLabel = ({ option }: { option?: LockerKitOption }) => <small className="lk-option-cost">
  {option?.crystals ? <Gem size={11} aria-hidden="true" /> : <ShoppingBag size={11} aria-hidden="true" />}
  Купить{option ? ` за ${price(option)}` : ''}
</small>;

function Thumb({ piece, design, ctx, label }: { piece: KitPiece; design: KitDesign; ctx: KitContext; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (ref.current) paintThumb(ref.current, piece, design, ctx); }, [piece, design, ctx]);
  return <canvas ref={ref} width={224} height={224} className="lk-thumb" aria-hidden="true" title={label} />;
}

/** The ids of premium options the draft uses but the club does not own yet. */
export function missingOptions(d: KitDesign, rules: KitRules, owned: Set<string>): string[] {
  const out = new Set<string>();
  for (const piece of rules.pieces) {
    const pd = d[piece.id];
    const tpl = piece.templates.find(t => t.id === pd.template);
    if (tpl?.option && !owned.has(tpl.option)) out.add(tpl.option);
    const fin = rules.finishes.find(f => f.id === pd.finish);
    if (fin?.option && !owned.has(fin.option)) out.add(fin.option);
    for (const field of piece.colors) {
      const col = rules.palette.find(c => c.id === pd[field]);
      if (col?.option && !owned.has(col.option)) out.add(col.option);
    }
  }
  return [...out];
}

/** The club's colours on every piece, keeping the templates; accents in black (or white on a black club). */
export function clubColours(d: KitDesign, club: LockerClub): KitDesign {
  const c1 = club.color1, c2 = club.color2;
  const accent = c1 !== 'black' && c2 !== 'black' ? 'black' : c1 !== 'white' && c2 !== 'white' ? 'white' : 'gold';
  const set = (p: PieceDesign, primary: string, secondary: string, acc: string): PieceDesign => ({
    ...p, primary, ...(p.secondary !== undefined ? { secondary } : {}), ...(p.accent !== undefined ? { accent: acc } : {}), finish: 'standard',
  });
  return {
    ...d,
    jersey: set(d.jersey, c1, c2, accent),
    pants: set(d.pants, accent === 'gold' ? c1 : accent, c2, c1),
    socks: set(d.socks, c1, c2, accent),
    helmet: set(d.helmet, c1, c2, accent),
    gloves: set(d.gloves, c1, c2, accent),
    skates: set(d.skates, 'black', c2, c1),
    stick: set(d.stick, 'black', c2, c1),
  };
}

export default function KitDesigner({
  draft, onChange, rules, options, club, ctx, busy, dirty, piece, onPiece, colorField, onColorField, tryingId, onTry, onOpen,
  onSave, onReset, onShowBack, feedback, coins, crystals, editing, onEditing: setEditing,
}: Props) {
  const owned = useMemo(() => new Set(options.filter(o => o.owned).map(o => o.id)), [options]);
  const optionById = useMemo(() => new Map(options.map(o => [o.id, o])), [options]);
  const missing = missingOptions(draft, rules, owned);
  const rule = rules.pieces.find(p => p.id === piece)!;
  const pd = draft[piece];
  const [panel, setPanel] = useState<Panel>('pattern');
  const [numberInput, setNumberInput] = useState(String(draft.number));
  useEffect(() => { setNumberInput(String(draft.number)); }, [draft.number]);
  const selectedOptionId = panel === 'pattern' ? rule.templates.find(t => t.id === pd.template)?.option
    : panel === 'finish' ? rules.finishes.find(f => f.id === pd.finish)?.option
    : panel === 'colours' ? rules.palette.find(c => c.id === pd[colorField])?.option : null;
  const selectedOption = selectedOptionId && !owned.has(selectedOptionId) ? optionById.get(selectedOptionId) : undefined;
  const openPiece = (next: KitPiece) => { onPiece(next); setPanel('pattern'); setEditing(true); };
  const tryOption = (id: string) => { setEditing(false); onTry(id); };
  const setPiece_ = (patch: Partial<PieceDesign>) => onChange({ ...draft, [piece]: { ...pd, ...patch } });
  useEffect(() => { if (!rule.colors.includes(colorField)) onColorField('primary'); }, [piece]); // eslint-disable-line react-hooks/exhaustive-deps
  const peekBack = () => onShowBack(true);

  // a locked option: «Примерить» (the kit shows it, nothing is spent) next to its price (the buy)
  const BuyChip = ({ id, named = false }: { id: string | null; named?: boolean }) => {
    if (!id || owned.has(id)) return null;
    const o = optionById.get(id);
    if (!o) return null;
    return (
      <span className="lk-buy-pair">
        <button type="button" className={`lk-buy-chip lk-buy-try${tryingId === id ? ' on' : ''}`} disabled={busy} onClick={() => tryOption(id)} aria-label={`Примерить «${o.name}»`}>
          Примерить
        </button>
        <button type="button" className="lk-buy-chip" disabled={busy} onClick={() => onOpen(id)} aria-label={`Купить «${o.name}» за ${price(o)}`}>
          {named ? `${o.name} · купить за ${price(o)}` : `Купить за ${price(o)}`}
        </button>
      </span>
    );
  };

  return (
    <div className="lk-kit">
      <div className="lk-kit-scroll">
        <div className="lk-piece-heading"><strong>Экипировка</strong><span>Выберите, что изменить</span></div>
        <div className="lk-pieces" role="group" aria-label="Элементы формы">
          {KIT_PIECES.map(p => (
            <button key={p} type="button" aria-haspopup="dialog" aria-label={`Настроить: ${PIECE_LABEL[p]}`} data-current={piece === p} className="lk-piece" onClick={() => openPiece(p)}>
              <Thumb piece={p} design={draft} ctx={ctx} label={PIECE_LABEL[p]} />
              <span>{PIECE_LABEL[p]}</span><ChevronRight size={12} aria-hidden="true" />
            </button>
          ))}
        </div>
        {missing.length > 0 && (
          <div className="lk-note lk-note-warn" role="status">
            <span>Для сохранения нужно купить выбранные опции:</span>
            <span className="lk-missing">{missing.map(id => <BuyChip key={id} id={id} named />)}</span>
          </div>
        )}
      </div>
      <div className="lk-kit-actions">
        <button type="button" className="lk-btn lk-btn-ghost" onClick={onReset} disabled={busy} aria-label="Сбросить форму к цветам клуба">Цвета клуба</button>
        <button type="button" className="lk-btn lk-btn-primary" onClick={onSave} disabled={busy || !dirty || missing.length > 0}
          aria-label={missing.length ? 'Сохранить: сначала купите выбранные премиум-опции' : 'Сохранить форму'}>
          {busy ? 'Сохраняем…' : dirty ? 'Сохранить' : 'Сохранено'}
        </button>
        <p className="lk-save-hint">{tryingId ? 'Примерка не меняет сохранённую форму.' : dirty ? 'Есть несохранённые изменения' : 'Форма сохранена для вашей команды'}</p>
      </div>

      {editing && <LockerDialog title={PIECE_LABEL[piece]} subtitle="Настройте элемент формы" label={`Настройка: ${PIECE_LABEL[piece]}`}
        className="lk-illustrated lk-kit-window lk-options-window" onClose={() => setEditing(false)}
        footer={<>{selectedOption && <div className="lk-selected-option"><span>{selectedOption.name}</span><BuyChip id={selectedOption.id} /></div>}
          <button type="button" className="lk-btn lk-btn-ghost" onClick={() => setEditing(false)}>На игроке</button>
          <button type="button" className="lk-btn lk-btn-primary" disabled={busy || !dirty || missing.length > 0} onClick={onSave}
            aria-label="Сохранить изменения формы">{busy ? 'Сохраняем…' : dirty ? 'Сохранить' : 'Сохранено'}</button></>}>
        <div className="lk-custom-summary"><Thumb piece={piece} design={draft} ctx={ctx} label={PIECE_LABEL[piece]} />
          <div><strong>{rule.templates.find(t => t.id === pd.template)?.name}</strong><span>{rules.palette.find(c => c.id === pd.primary)?.name} · {rules.finishes.find(f => f.id === pd.finish)?.name}</span>
          <small>«На игроке» — посмотреть результат в 3D</small></div></div>
        {feedback}
        {missing.length > 0 && <p className="lk-note lk-note-warn" role="status">Выбраны платные опции. Для сохранения купите их или выберите бесплатные.</p>}
        <div className="lk-custom-tabs" role="tablist" aria-label="Настройки элемента">
          {PANELS.filter(p => p.id !== 'lettering' || piece === 'jersey').map(p => <button type="button" key={p.id} role="tab" aria-selected={panel === p.id}
            id={`kit-tab-${p.id}`} aria-controls="kit-custom-panel" onClick={() => { setPanel(p.id); if (p.id === 'lettering') peekBack(); }}>{p.name}</button>)}
        </div>
        <fieldset className="lk-custom-fields" disabled={busy} role="tabpanel" id="kit-custom-panel" aria-labelledby={`kit-tab-${panel}`}>
      {panel === 'pattern' && <section className="lk-group" aria-label="Шаблон">
        <h3>{piece === 'helmet' ? 'Шлем и защита лица' : 'Выберите рисунок'} <span className="lk-option-count">{rule.templates.length}</span></h3>
        <p className="lk-option-help">{piece === 'helmet' ? 'Сетка закрывает лицо целиком. Визор оставляет его открытым.' : 'Рисунок использует ваши цвета и виден на игроке.'} Платные варианты можно примерить перед покупкой.</p>
        <div className="lk-templates">
          {rule.templates.map(t => {
            const locked = !!t.option && !owned.has(t.option);
            const option = t.option ? optionById.get(t.option) : undefined;
            const preview = { ...draft, [piece]: { ...pd, template: t.id } } as KitDesign;
            return (
              <div key={t.id} className={`lk-template${pd.template === t.id ? ' on' : ''}`}>
                <button type="button" aria-pressed={pd.template === t.id} aria-haspopup={locked ? 'dialog' : undefined} aria-label={`Шаблон «${t.name}»${locked ? `, купить за ${option ? price(option) : 'кристаллы'}` : ''}`} onClick={() => locked && t.option ? onOpen(t.option) : setPiece_({ template: t.id })}>
                  <Thumb piece={piece} design={preview} ctx={ctx} label={t.name} />
                  <span className="lk-template-name">{t.name}</span>
                  {locked ? <BuyLabel option={option} /> : <small className="lk-template-access">{pd.template === t.id ? <><Check size={12} aria-hidden="true" />Выбрано</> : t.option ? 'Куплено' : 'Бесплатно'}</small>}
                </button>
              </div>
            );
          })}
        </div>
      </section>}

      {panel === 'colours' && <section className="lk-group" aria-label="Цвета">
        <h3>Палитра <span className="lk-option-count">{rules.palette.length}</span></h3>
        <p className="lk-option-help">Выберите участок формы, затем цвет. Купленный цвет доступен для всей экипировки.</p>
        <div className="lk-seg" role="radiogroup" aria-label="Какой цвет меняем">
          {rule.colors.map(f => (
            <button key={f} type="button" role="radio" aria-checked={colorField === f} onClick={() => onColorField(f)}>
              <i className="lk-dot" style={{ background: ctx.hex[pd[f] ?? ''] ?? '#888' }} aria-hidden="true" />{COLOR_FIELD_LABEL[f]}
            </button>
          ))}
        </div>
        <div className="lk-swatches" role="radiogroup" aria-label={`Цвет: ${COLOR_FIELD_LABEL[colorField]}`}>
          {rules.palette.map(c => {
            const locked = !!c.option && !owned.has(c.option);
            const option = c.option ? optionById.get(c.option) : undefined;
            return (
              <button key={c.id} type="button" role="radio" aria-haspopup={locked ? 'dialog' : undefined} aria-checked={pd[colorField] === c.id} aria-label={`${c.name}${locked && option ? `, купить за ${price(option)}` : ''}`} title={c.name}
                className={`lk-swatch${c.premium ? ' premium' : ''}`} onClick={() => locked && c.option ? onOpen(c.option) : setPiece_({ [colorField]: c.id })}>
                <i className="lk-swatch-colour" style={{ background: c.hex }} aria-hidden="true">{pd[colorField] === c.id ? <Check size={16} /> : null}</i>
                <span>{c.id === 'silver' ? 'Серебро' : c.name}</span>
                {locked ? <BuyLabel option={option} /> : <small className="lk-color-access">{c.option ? 'Куплено' : 'Бесплатно'}</small>}
              </button>
            );
          })}
        </div>
      </section>}

      {panel === 'finish' && <section className="lk-group" aria-label="Покрытие">
        <h3>Материал и покрытие</h3>
        <p className="lk-option-help">Материал покупается один раз и подходит всем элементам формы.</p>
        <div className="lk-finish-cards" role="radiogroup" aria-label="Покрытие">
          {rules.finishes.map(f => {
            const locked = !!f.option && !owned.has(f.option);
            const option = f.option ? optionById.get(f.option) : undefined;
            return (
              <button key={f.id} type="button" role="radio" aria-haspopup={locked ? 'dialog' : undefined} aria-checked={pd.finish === f.id} onClick={() => locked && f.option ? onOpen(f.option) : setPiece_({ finish: f.id })} aria-label={`${f.name}${locked && option ? `, купить за ${price(option)}` : ''}`}>
                <i className={`lk-finish-sample is-${f.id}`} aria-hidden="true">{pd.finish === f.id && <Check size={20} />}</i>
                <span><b>{f.name}</b><small>{FINISH_ABOUT[f.id]}</small>{locked ? <BuyLabel option={option} /> : <small className="lk-template-access">{pd.finish === f.id ? 'Выбрано' : f.option ? 'Куплено' : 'Бесплатно'}</small>}</span>
              </button>
            );
          })}
        </div>
        <p className="lk-option-wallet">Ваш баланс: {coins.toLocaleString('ru-RU')} ₳ · {crystals} крист.</p>
      </section>}

      {panel === 'lettering' && piece === 'jersey' && (
        <>
          <section className="lk-group" aria-label="Герб">
            <h3>Герб клуба «{club.name}»</h3>
            <div className="lk-seg" role="radiogroup" aria-label="Где герб">
              {([['chest', 'На груди'], ['shoulder', 'На плече'], ['none', 'Без герба']] as const).map(([id, name]) => (
                <button key={id} type="button" role="radio" aria-checked={draft.jersey.logo === id} onClick={() => onChange({ ...draft, jersey: { ...draft.jersey, logo: id } })}>{name}</button>
              ))}
            </div>
          </section>
          <section className="lk-group" aria-label="Номер и фамилия">
            <h3>Номер и фамилия</h3>
            <div className="lk-number">
              <button type="button" className="lk-step" aria-label="Номер меньше" onClick={() => { peekBack(); onChange({ ...draft, number: Math.max(rules.number[0], draft.number - 1) }); }}>−</button>
              <label className="lk-number-field">
                <span className="sr-only">Номер на свитере</span>
                <input inputMode="numeric" pattern="[0-9]*" enterKeyHint="done" autoComplete="off" value={numberInput} aria-label="Номер на свитере" onFocus={peekBack}
                  onBlur={() => setNumberInput(String(draft.number))}
                  onChange={e => { const value = e.target.value.replace(/\D/g, '').slice(0, 2); setNumberInput(value); const n = Number(value);
                    if (value && n >= rules.number[0] && n <= rules.number[1]) onChange({ ...draft, number: n }); }} />
              </label>
              <button type="button" className="lk-step" aria-label="Номер больше" onClick={() => { peekBack(); onChange({ ...draft, number: Math.min(rules.number[1], draft.number + 1) }); }}>+</button>
              <div className="lk-seg" role="radiogroup" aria-label="Шрифт номера">
                {rules.fonts.map(f => (
                  <button key={f.id} type="button" role="radio" aria-checked={draft.number_font === f.id} className={`lk-font-${f.id}`} onClick={() => { peekBack(); onChange({ ...draft, number_font: f.id }); }}>{f.name}</button>
                ))}
              </div>
            </div>
            <label className="lk-toggle">
              <input type="checkbox" checked={draft.name_on_back} onChange={e => { peekBack(); onChange({ ...draft, name_on_back: e.target.checked }); }} />
              <span>Фамилия на спине</span>
            </label>
            <div className="lk-seg" role="radiogroup" aria-label="Нашивка капитана">
              {([['none', 'Без нашивки'], ['C', 'Капитан «C»'], ['A', 'Ассистент «A»']] as const).map(([id, name]) => (
                <button key={id} type="button" role="radio" aria-checked={draft.captain === id} onClick={() => onChange({ ...draft, captain: id })}>{name}</button>
              ))}
            </div>
          </section>
        </>
      )}

        </fieldset>
      </LockerDialog>}
    </div>
  );
}
