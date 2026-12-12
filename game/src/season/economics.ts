import type { State } from './league';
import { coaches, sponsors, wage } from './career';

// Match settlement records the breakdown once, then league.ts posts the net.
export function estimate(s: State, win: boolean) {
  const c = s.career!,
    partner = sponsors[c.partner];
  const gate = Math.round(1.4 * s.stats.fans + s.stats.rink) + c.facilities[2] * 28;
  const bonus = (c.division === 'КХЛ' ? 95 : 55) + (win ? 70 : 0) + (s.skills.includes('money') ? 35 : 0);
  const deal = partner.base + (win ? partner.win : 0);
  const expense = 125 + wage(s) + coaches[c.coach].cost;
  return { gate, bonus, deal, expense, net: gate + bonus + deal - expense };
}
export function careerRevenue(s: State, win: boolean) {
  const c = s.career!,
    e = estimate(s, win);
  const finalBonus =
    s.week === 15 && s.history[14].us > s.history[14].them && s.table.findIndex((t) => t.id === 0) < 4
      ? sponsors[c.partner].goal
      : 0;
  c.income += e.gate + e.bonus + e.deal + finalBonus;
  c.outlay += e.expense;
  c.costs.unshift(
    'Игра ' +
      (s.week + 1) +
      ' · касса ' +
      e.gate +
      ' · партнёр ' +
      (e.deal + finalBonus) +
      ' · лига ' +
      e.bonus +
      ' · расходы −' +
      e.expense +
      ' тыс. ₽',
  );
  c.costs = c.costs.slice(0, 48);
  return e.net + finalBonus;
}
