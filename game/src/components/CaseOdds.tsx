import { ChevronDown } from 'lucide-react';
import type { CaseRewardOdds } from '../api/client';
import RewardArt from './RewardArt';
import './case-rewards.css';

export default function CaseOdds({ rewards, title = 'Состав и шансы', independent = true }: { rewards: CaseRewardOdds[]; title?: string; independent?: boolean }) {
  const total = rewards.reduce((sum, row) => sum + row.weight, 0);
  return <details className="case-odds">
    <summary>{title}<ChevronDown size={17} aria-hidden="true" /></summary>
    <p>За открытие выпадает один приз.{independent ? ' Шансы категорий не зависят от предыдущих открытий.' : ' Ниже — базовые шансы без бонуса за серию.'}</p>
    <ul>{rewards.map(row => <li key={row.key}>
      <RewardArt prizeKey={row.key} size={32} />
      <span>{row.label}{row.fallback_coins != null && <small>Если все игроки этого уровня уже есть или их нет в каталоге: {row.fallback_coins.toLocaleString('ru-RU')} монет.</small>}</span>
      <b>{(row.chance ?? row.weight / total * 100).toLocaleString('ru-RU', { maximumFractionDigits: 3 })}%</b>
    </li>)}</ul>
    {rewards.some(row => row.rating_min != null) && <p>Новая карта попадает в коллекцию хоккейного менеджера. Внутри указанного диапазона все ещё не полученные игроки имеют равные шансы.</p>}
  </details>;
}
