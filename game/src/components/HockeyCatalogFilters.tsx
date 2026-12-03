import { useState } from 'react';
import type { CardTier, PlayerQuery, PlayerSort } from '../api/hockey';
import { money, SortPicker } from './HockeyUi';

// Catalogue filters, the way a marketplace has them: a sort menu always in view, the rest in a panel.
export type CatalogFilters = {
  sort: string;                       // "<field>:<asc|desc>"
  tier?: CardTier;
  league?: string;
  minOvr?: number; maxOvr?: number;
  minPrice?: number; maxPrice?: number;
  notOwned: boolean;
};
export const EMPTY_FILTERS: CatalogFilters = { sort: 'ovr:desc', notOwned: false };

const SORTS: [string, string][] = [
  ['ovr:desc', 'Рейтинг: сначала высокий'], ['ovr:asc', 'Рейтинг: сначала низкий'],
  ['price:asc', 'Цена: сначала дешёвые'], ['price:desc', 'Цена: сначала дорогие'],
  ['speed:desc', 'Скорость'], ['skating:desc', 'Катание'], ['shot_power:desc', 'Сила броска'],
  ['shot_accuracy:desc', 'Точность броска'], ['passing:desc', 'Пас'], ['defense:desc', 'Защита'],
  ['age:asc', 'Сначала молодые'], ['name:asc', 'По имени'],
];
const TIERS: [CardTier | undefined, string][] = [[undefined, 'Все'], ['bronze', 'Бронза'], ['silver', 'Серебро'], ['gold', 'Золото'], ['elite', 'Элита']];
const LEAGUES: [string | undefined, string][] = [[undefined, 'Все'], ['NHL', 'НХЛ'], ['KHL', 'КХЛ']];

export function activeFilterCount(f: CatalogFilters): number {
  return [f.tier, f.league, f.minOvr, f.maxOvr, f.minPrice, f.maxPrice].filter(v => v != null).length + (f.notOwned ? 1 : 0);
}

export function filtersToQuery(f: CatalogFilters): PlayerQuery {
  const [sort, order] = f.sort.split(':') as [PlayerSort, 'asc' | 'desc'];
  return {
    sort, order, tier: f.tier, league: f.league, notOwned: f.notOwned || undefined,
    minOvr: f.minOvr, maxOvr: f.maxOvr, minPrice: f.minPrice, maxPrice: f.maxPrice,
  };
}

const numberOrNothing = (raw: string) => (raw.trim() === '' || Number.isNaN(Number(raw)) ? undefined : Math.max(0, Math.round(Number(raw))));

export function CatalogFilterBar({ value, total, onChange }: {
  value: CatalogFilters; total: number; onChange: (next: CatalogFilters) => void;
}) {
  const [open, setOpen] = useState(false);
  const count = activeFilterCount(value);
  const set = (patch: Partial<CatalogFilters>) => onChange({ ...value, ...patch });

  return (
    <>
      <div className="hut-catalog-bar">
        <SortPicker id="hk-catalog-sort" label="Сортировка" value={value.sort} options={SORTS} onChange={sort => set({ sort })} />
        <button type="button" className="hk-btn line hut-filter-btn" aria-expanded={open} aria-controls="hk-catalog-filters" onClick={() => setOpen(o => !o)}>
          Фильтры{count > 0 && <span className="hut-badge" aria-label={`активно: ${count}`}>{count}</span>}
        </button>
      </div>

      {open && (
        <div id="hk-catalog-filters" className="hut-filters" role="group" aria-label="Фильтры каталога">
          <fieldset>
            <legend>Редкость</legend>
            <div className="hk-choices wrap">
              {TIERS.map(([key, label]) => (
                <button key={label} type="button" className="hk-choice" aria-pressed={value.tier === key} onClick={() => set({ tier: key })}>{label}</button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Лига</legend>
            <div className="hk-choices wrap">
              {LEAGUES.map(([key, label]) => (
                <button key={label} type="button" className="hk-choice" aria-pressed={value.league === key} onClick={() => set({ league: key })}>{label}</button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Рейтинг</legend>
            <div className="hut-range">
              <input className="hk-search" type="number" inputMode="numeric" min={0} max={99} placeholder="от 0" aria-label="Рейтинг от"
                value={value.minOvr ?? ''} onChange={e => set({ minOvr: numberOrNothing(e.target.value) })} />
              <input className="hk-search" type="number" inputMode="numeric" min={0} max={99} placeholder="до 99" aria-label="Рейтинг до"
                value={value.maxOvr ?? ''} onChange={e => set({ maxOvr: numberOrNothing(e.target.value) })} />
            </div>
          </fieldset>
          <fieldset>
            <legend>Цена, ₳</legend>
            <div className="hut-range">
              <input className="hk-search" type="number" inputMode="numeric" min={0} placeholder="от 100" aria-label="Цена от"
                value={value.minPrice ?? ''} onChange={e => set({ minPrice: numberOrNothing(e.target.value) })} />
              <input className="hk-search" type="number" inputMode="numeric" min={0} placeholder={`до ${money(11750)}`} aria-label="Цена до"
                value={value.maxPrice ?? ''} onChange={e => set({ maxPrice: numberOrNothing(e.target.value) })} />
            </div>
          </fieldset>
          <label className="hut-check">
            <input type="checkbox" checked={value.notOwned} onChange={e => set({ notOwned: e.target.checked })} />
            Только тех, кого у меня нет
          </label>
          <div className="hut-filters-foot">
            <button type="button" className="hk-btn line" disabled={count === 0} onClick={() => onChange({ ...EMPTY_FILTERS, sort: value.sort })}>Сбросить</button>
            <button type="button" className="hk-btn primary" onClick={() => setOpen(false)}>Показать {money(total)}</button>
          </div>
        </div>
      )}
    </>
  );
}
