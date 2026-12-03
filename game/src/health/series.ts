import type { HealthRecord } from '../api/health';

export type Series = { label: string; unit: string; points: { day: string; value: number }[] };
export function buildSeries(records: HealthRecord[]): Series[] {
  const groups = new Map<string, { label: string; unit: string; days: Map<string, number> }>();
  for (const record of [...records].sort((a, b) => a.day.localeCompare(b.day) || a.id - b.id)) {
    const d = record.data, r = record.result;
    const suffix = (...keys: string[]) => keys.map(key => d[key]).filter(v => v !== null && v !== '').join(' · ');
    const add = (label: string, unit: string, value: unknown, sum = false) => {
      if (typeof value !== 'number' || !Number.isFinite(value)) return;
      const key = JSON.stringify([label, unit]);
      const group = groups.get(key) ?? { label, unit, days: new Map<string, number>() };
      group.days.set(record.day, sum ? (group.days.get(record.day) ?? 0) + value : value);
      groups.set(key, group);
    };
    switch (d.kind) {
      case 'daily': add('Сон', 'ч', d.sleep_hours); add('Энергия', '/ 10', d.energy); add('Усталость', '/ 10', d.fatigue); add('Настроение', '/ 10', d.mood); break;
      case 'body': add('Вес · ' + suffix('source'), 'кг', d.weight_kg); add('Шаги · ' + suffix('source'), 'шагов', d.steps); break;
      case 'hydration': add('Выпито за день', 'мл', d.amount_ml, true); break;
      case 'cardio': add('Пульс · ' + suffix('source','context'), 'уд/мин', d.pulse); add('HRV · ' + suffix('source','method','context'), 'мс', d.hrv); break;
      case 'lab': add(suffix('name','laboratory'), String(d.unit), d.value); break;
      case 'supplement': add(suffix('name') + ' · принято', String(d.unit), r.taken_amount); add(suffix('name') + ' · план', String(d.unit), r.planned_amount); break;
      case 'caffeine': add('Кофеин за день', 'мг', r.total_mg, true); add('Расход за день', '₽', d.cost, true); break;
      case 'tobacco': add(suffix('name'), String(d.unit), d.quantity, true); add('Расход за день', '₽', d.cost, true); break;
      case 'pain': add(suffix('region','side'), '/ 10', d.intensity); break;
      case 'strength': add(suffix('exercise','method'), 'кг', r.value); break;
      case 'bodyfat': add(suffix('method','sex'), '%', r.value); break;
      case 'energy': add('Базовый обмен · ' + suffix('method'), 'ккал', r.value); add('Суточная оценка · ' + suffix('method'), 'ккал', r.tdee); break;
      case 'meal': add('Энергия за день', 'ккал', r.kcal, true); add('Белок за день', 'г', r.protein_g, true); add('Жиры за день', 'г', r.fat_g, true); add('Углеводы за день', 'г', r.carbs_g, true); break;
      case 'cognitive': add(suffix('game','source'), d.game === 'reaction' ? 'мс' : 'уровень', d.score); break;
    }
  }
  return [...groups.values()].map(group => ({ label: group.label, unit: group.unit, points: [...group.days].map(([day, value]) => ({ day, value })) }));
}
