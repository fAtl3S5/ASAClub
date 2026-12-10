export const FOUNDING_OFFER = 'season_offer';

export const INTERVIEW_GEAR = [
  { id: 'cap', label: 'Кепка', badge: 'Свои цвета', reaction: 'Кепка наша? Усатый такую носит, пока она сама с головы не упадёт.' },
  { id: 'notes', label: 'Блокнот, ручка и карандаш', badge: 'Свой план', reaction: 'И карандаш взял. Хорошо. Я тут зимой половину решений ластиком отменяю.' },
  { id: 'skates', label: 'Коньки', badge: 'Готов на лёд', reaction: 'На собеседование с коньками? Обычно у меня тут спрашивают, где парковка.' },
] as const;
export type InterviewGear = typeof INTERVIEW_GEAR[number]['id'];

export const MANAGER_STYLES = {
  analyst: { title: 'Стратег', reaction: 'Ты бы сначала разобрался, почему не работает. Нам такого человека не хватало.' },
  coach: { title: 'Командник', reaction: 'Ты всё время возвращаешься к ребятам. Хорошо. Только не обещай им того, чего нет в кассе.' },
  bold: { title: 'Рисковый', reaction: 'Ты решения не откладываешь. У нас это пригодится. И иногда будет очень мешать.' },
  balanced: { title: 'Универсал', reaction: 'Три вопроса — три разных подхода. Ладно. Посмотрим, что выберешь, когда времени на раздумья не будет.' },
} as const;
export type ManagerStyle = keyof typeof MANAGER_STYLES;
export type InterviewAnswer = Exclude<ManagerStyle, 'balanced'>;

export function managerStyle(answers: readonly InterviewAnswer[]): ManagerStyle {
  return answers.find(a => answers.filter(b => b === a).length >= 2) ?? 'balanced';
}

export function isInterviewAnswer(value: unknown): value is InterviewAnswer {
  return value === 'analyst' || value === 'coach' || value === 'bold';
}
