// The rooms inside each building of the town: the first is the room a building has always opened on, the others are
// reached by the tabs shown while inside (RoomTabs) and passed to the scene as `subRoom`. Keyed by the interior key:
// a core building's spot (arena, sponsor, training, bar) or a town building's room kind (see ROOM_KINDS).
// The arena's first room, «Чаша», is the bowl; its other rooms are the VIP box, the press zone and the tunnel under
// the stands. The house has no tabs (it has its own builder page).

export type SubRoom = { id: string; name: string; sub: string };

export const SUB_ROOMS: Record<string, SubRoom[]> = {
  arena: [
    { id: 'bowl', name: 'Чаша', sub: '' },
    { id: 'vip', name: 'VIP-ложа', sub: 'гости с бокалами у стекла, официант с подносом, матч на экране' },
    { id: 'press', name: 'Пресс-зона', sub: 'тренер на пресс-конференции, вспышки камер, журналисты за ноутбуками' },
    { id: 'tunnel', name: 'Подтрибунка', sub: 'команда выходит на лёд, тренер хлопает по плечам, Zamboni в гараже' },
  ],
  sponsor: [
    { id: 'hall', name: 'Офис', sub: '' },
    { id: 'office', name: 'Кабинет директора', sub: 'директор подписывает контракт, агент ждёт в кресле' },
    { id: 'meeting', name: 'Переговорная', sub: 'спонсоры смотрят презентацию, кофе на столе' },
  ],
  training: [
    { id: 'gym', name: 'Тренажёрный зал', sub: '' },
    { id: 'video', name: 'Видеозал', sub: 'тренер разбирает матч, стрелки на экране' },
    { id: 'medical', name: 'Медкабинет', sub: 'врач слушает пульс, массаж после тренировки' },
  ],
  bar: [
    { id: 'hall', name: 'Зал', sub: '' },
    { id: 'kitchen', name: 'Кухня', sub: 'повар у плиты, пар над кастрюлями, официант забирает заказ' },
    { id: 'terrace', name: 'Терраса', sub: 'болельщики под гирляндами, мангал дымит' },
  ],
  cafe: [
    { id: 'hall', name: 'Зал', sub: '' },
    { id: 'kitchen', name: 'Кухня', sub: 'кондитер достаёт пироги из печи, тесто на столе' },
  ],
  hotel: [
    { id: 'lobby', name: 'Лобби', sub: '' },
    { id: 'room', name: 'Номер', sub: 'игрок отдыхает перед матчем, шторы колышутся' },
    { id: 'restaurant', name: 'Ресторан', sub: 'шведский стол, команда завтракает' },
  ],
  med: [
    { id: 'ward', name: 'Процедурная', sub: '' },
    { id: 'scan', name: 'МРТ', sub: 'стол въезжает в томограф, врач смотрит снимки' },
    { id: 'rehab', name: 'Реабилитация', sub: 'брусья, мячи и резинки: возвращение после травмы' },
  ],
  gym: [
    { id: 'floor', name: 'Зал', sub: '' },
    { id: 'cardio', name: 'Кардио', sub: 'беговые дорожки и велосипеды, пульс на экране' },
    { id: 'lockers', name: 'Раздевалка', sub: 'шкафчики, полотенца и душ после тренировки' },
  ],
  rink: [
    { id: 'ice', name: 'Лёд', sub: '' },
    { id: 'stands', name: 'Трибуна', sub: 'родители болеют с флажками, попкорн и горячий чай' },
    { id: 'skates', name: 'Прокат', sub: 'выдача коньков, заточка с искрами' },
  ],
  pool: [
    { id: 'pool', name: 'Бассейн', sub: '' },
    { id: 'sauna', name: 'Сауна', sub: 'пар над камнями, веники и купель' },
    { id: 'spa', name: 'СПА', sub: 'массаж, джакузи с пузырьками, свечи' },
  ],
};

/** The room of a building the tabs point at: a known id, or the first room. */
export function subRoomOf(key: string | null | undefined, id: string | null | undefined): SubRoom | null {
  const list = key ? SUB_ROOMS[key] : undefined;
  if (!list) return null;
  return list.find(r => r.id === id) ?? list[0];
}

/** The caption of a room past the first (the first keeps the building's own caption): its name and what goes on. */
export function subRoomCaption(key: string | null | undefined, id: string | null | undefined): { title: string; sub: string } | null {
  const list = key ? SUB_ROOMS[key] : undefined;
  const r = list?.find(x => x.id === id);
  if (!list || !r || r === list[0]) return null;
  return { title: r.name, sub: r.sub };
}
