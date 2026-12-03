import { Camera, Activity, BatteryCharging, HeartPulse, MapPin, UtensilsCrossed, Droplets, Flame, NotebookPen, Scale, Ruler, Dumbbell, PersonStanding, Timer, LayoutGrid, Binary, ListChecks, TestTubes, Pill, Coffee, CigaretteOff, Brain, ShieldCheck, Clapperboard, Target, ArrowUpFromLine, Film, type LucideIcon } from 'lucide-react';

export type FunctionTool = { id: string; title: string; detail: string; path: string; icon: LucideIcon };
export type FunctionGroup = { id: string; title: string; summary: string; color: string; icon: LucideIcon; tools: FunctionTool[] };
export const functionGroups: FunctionGroup[] = [
  { id: 'state', title: 'Состояние атлета', summary: 'Восстановление, самочувствие, пульс', color: '#ff8296', icon: HeartPulse, tools: [
    { id: 'recovery', title: 'Восстановление', detail: 'Готовность к нагрузке и история замеров', path: '/recovery', icon: BatteryCharging },
    { id: 'daily', title: 'Мониторинг состояния', detail: 'Сон, энергия, усталость и настроение', path: '/health/daily', icon: Activity },
    { id: 'cardio', title: 'Пульс и HRV', detail: 'Пульс и вариабельность сердечного ритма', path: '/health/cardio', icon: HeartPulse },
    { id: 'pain', title: 'Карта боли', detail: 'Область, интенсивность и динамика', path: '/health/pain', icon: MapPin },
  ] },
  { id: 'nutrition', title: 'Питание и вода', summary: 'Рацион, баланс воды и энергия', color: '#55e0bd', icon: UtensilsCrossed, tools: [
    { id: 'food', title: 'Еда по фото', detail: 'Сфотографируй блюдо — КБЖУ посчитаются сами', path: '/food', icon: Camera },
    { id: 'meal', title: 'Дневник КБЖУ', detail: 'Продукты, порции и дневные итоги', path: '/health/meal', icon: UtensilsCrossed },
    { id: 'hydration', title: 'Гидратация', detail: 'Жидкость по приёмам и за день', path: '/health/hydration', icon: Droplets },
    { id: 'energy', title: 'Энергозатраты', detail: 'Mifflin–St Jeor и Katch–McArdle', path: '/health/energy', icon: Flame },
    { id: 'nutrition', title: 'План питания', detail: 'Рацион с учётом твоих параметров', path: '/nutrition', icon: NotebookPen },
  ] },
  { id: 'review', title: 'Разборы', summary: 'Техника по видео: бросок и штанга', color: '#7fb0ff', icon: Clapperboard, tools: [
    { id: 'review_shot', title: 'Разбор броска', detail: 'Скорость кисти, разворот, перенос веса, сопровождение', path: '/reviews?kind=shot', icon: Target },
    { id: 'review_barbell', title: 'Разбор штанги', detail: 'Скорость грифа по повторам, темп, углы, траектория', path: '/reviews?kind=barbell', icon: Dumbbell },
    { id: 'video_diary', title: 'Видео-дневник техники', detail: 'Клипы по месяцам и сравнение «до / после»', path: '/functions/video-diary', icon: Film },
  ] },
  { id: 'body', title: 'Тело и сила', summary: 'Измерения, сила и мобильность', color: '#f1c75b', icon: Dumbbell, tools: [
    { id: 'body', title: 'Вес и шаги', detail: 'Измерения тела и ежедневная активность', path: '/health/body', icon: Scale },
    { id: 'bodyfat', title: 'Процент жира', detail: 'Оценка по формулам RFM и Navy', path: '/bodyfat', icon: Ruler },
    { id: 'strength', title: 'Расчёт 1ПМ', detail: 'Epley и Brzycki по упражнениям', path: '/strength', icon: Dumbbell },
    { id: 'mobility', title: 'Мобильность', detail: 'Тесты с видео и история результатов', path: '/mobility', icon: PersonStanding },
    { id: 'jump', title: 'Прыжковый тест', detail: 'Высота прыжка по времени полёта или вручную', path: '/functions/jump', icon: ArrowUpFromLine },
  ] },
  { id: 'mind', title: 'Реакция и внимание', summary: 'Скорость реакции и память', color: '#9aa8ff', icon: Brain, tools: [
    { id: 'reaction', title: 'Реакция', detail: 'Пять попыток, результат в миллисекундах', path: '/health/cognitive?game=reaction', icon: Timer },
    { id: 'sequence', title: 'Последовательность', detail: 'Запомни и повтори порядок клеток', path: '/health/cognitive?game=sequence', icon: LayoutGrid },
    { id: 'numbers', title: 'Память чисел', detail: 'Запоминай всё более длинные числа', path: '/health/cognitive?game=numbers', icon: Binary },
  ] },
  { id: 'health', title: 'Здоровье и привычки', summary: 'Личные журналы и ежедневные отметки', color: '#63d2ff', icon: ShieldCheck, tools: [
    { id: 'habits', title: 'Привычки', detail: 'Личные отметки и история', path: '/habits', icon: ListChecks },
    { id: 'lab', title: 'Паспорт анализов', detail: 'Результаты, группы и референсы', path: '/health/lab', icon: TestTubes },
    { id: 'supplement', title: 'Органайзер БАДов', detail: 'Список, расписание, план и факт', path: '/health/supplement', icon: Pill },
    { id: 'caffeine', title: 'Кофеин', detail: 'Учёт количества и расходов', path: '/health/caffeine', icon: Coffee },
    { id: 'tobacco', title: 'Табак и никотин', detail: 'Журнал потребления и расходов', path: '/health/tobacco', icon: CigaretteOff },
  ] },
];
export function findFunction(id: string) {
  const group = functionGroups.find(group => group.tools.some(tool => tool.id === id));
  const tool = group?.tools.find(tool => tool.id === id);
  return group && tool ? { group, tool } : null;
}
