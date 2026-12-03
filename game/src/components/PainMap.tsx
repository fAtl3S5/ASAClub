const zones = [
  ['head','Голова',120,30],['neck','Шея',120,70],['shoulder','Плечо',76,96],['back','Спина',120,120],
  ['elbow','Локоть',56,142],['wrist','Кисть',42,192],['hip','Бедро',100,215],['knee','Колено',99,267],
  ['ankle','Голеностоп',95,316],['foot','Стопа',84,345],
] as const;
type TargetSide = 'left' | 'right' | 'center';
const sideLabels = { left: 'слева', right: 'справа', center: 'по центру' };

export default function PainMap({ value, onChange, disabled, side = 'center' }: { value: string; onChange: (value: string, side: TargetSide) => void; disabled: boolean; side?: string }) {
  return <figure className="pain-map"><svg viewBox="0 0 240 365" role="group" aria-label="Выбор области боли">
    <g className="pain-silhouette" fill="#172a35" stroke="#5b8494" strokeWidth="1.5" aria-hidden="true"><ellipse cx="120" cy="29" rx="19" ry="24"/><path d="M111 52h18v18c8 8 30 8 36 21l17 54 21 48q5 13-3 14l-10-8-27-48-13-33 4 58q1 19-11 35l6 58-4 50 12 21q4 7-5 9h-23l-9-117-9 117H88q-9-2-5-9l12-21-4-50 6-58q-12-16-11-35l4-58-13 33-27 48-10 8q-8-1-3-14l21-48 17-54c6-13 28-13 36-21Z"/>
      {value === 'back' ? <path d="M120 83v109M96 97l17 19M144 97l-17 19M99 166l14 12M141 166l-14 12" fill="none" opacity=".7" /> : <path d="M94 99q12-8 26-2 14-6 26 2M99 119q10 5 18 1m6 0q8 4 18-1M120 102v78M107 143h26m-24 16h22m-29 31q18 10 36 0" fill="none" opacity=".5" />}
      <path d="M103 222l1 39m33-39-1 39M100 280l5 30m35-30-5 30M77 109l-8 32m94-32 8 32" fill="none" opacity=".5" />
    </g>
    {zones.flatMap(([key, label, x, y]) => {
      const sides: TargetSide[] = x === 120 ? ['center'] : ['right', 'left'];
      return sides.map(targetSide => {
        const selected = value === key && (targetSide === 'center' || side === targetSide || side === 'both');
        const frontX = targetSide === 'left' ? 240 - x : x;
        const cx = value === 'back' ? 240 - frontX : frontX;
        const name = targetSide === 'center' ? label : `${label}, ${sideLabels[targetSide]}`;
        // Both sides stay mounted; the selected side only changes the highlight.
        return <g key={`${key}-${targetSide}`} role="button" tabIndex={disabled ? -1 : 0} aria-label={name} aria-pressed={selected} aria-disabled={disabled} data-region={key} data-side={targetSide}
          onClick={() => { if (!disabled) onChange(key, targetSide); }}
          onKeyDown={e => { if (!disabled && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onChange(key, targetSide); } }} className={selected ? 'selected' : undefined}>
          <title>{name}</title><circle className="pain-hit" cx={cx} cy={y} r={key === 'ankle' || key === 'foot' ? 15 : 19} fill="transparent" stroke="none" />
          <circle className="pain-marker" cx={cx} cy={y} r={selected ? 10 : 6} fill={selected ? '#46c8ff' : '#82b9c9'} stroke="#e0f8ff" strokeWidth="1.5" />
        </g>;
      });
    })}
  </svg><figcaption>{value === 'back' ? 'Вид со спины' : 'Вид спереди'}</figcaption></figure>;
}
