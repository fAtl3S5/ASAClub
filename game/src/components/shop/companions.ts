export const COMPANION_ASSETS: Record<string, string> = {
  hockey_robot: '/art/companions/v2/hockey_robot-base.webp',
  polar_bear: '/art/companions/v2/polar_bear-base.webp',
  goalie_penguin: '/art/companions/v2/goalie_penguin-base.webp',
  white_wolf: '/art/companions/v2/white_wolf-base.webp',
  horse: '/art/companions/v2/horse-base.webp',
  snowman: '/art/companions/v2/snowman-base.webp',
  bison: '/art/companions/v2/bison-base.webp',
  mammoth: '/art/companions/v2/mammoth-base.webp',
  snow_leopard: '/art/companions/v2/snow_leopard-base.webp',
  ember: '/art/companions/v2/ember-base.webp',
  dragon: '/art/companions/v2/dragon-base.webp',
  atlant: '/art/companions/v2/atlant-base.webp',
};

export const COMPANION_TRICKS: Record<string, { title: string; description: string }> = {
  hockey_robot: { title: 'Контроль шайбы', description: 'Ведёт шайбу, делает финт клюшкой и приветствует атлета.' },
  polar_bear: { title: 'Сила льда', description: 'Разминает плечи и показывает двойной бицепс.' },
  goalie_penguin: { title: 'Суперсейв', description: 'Следит за шайбой и ловит её в прыжке в сторону.' },
  white_wolf: { title: 'Вой на луну', description: 'Запрокидывает голову и воет, а вокруг расходятся волны.' },
  horse: { title: 'Взвивается на дыбы', description: 'Встаёт на дыбы и бьёт копытами о лёд.' },
  snowman: { title: 'Поклон и пируэт', description: 'Приподнимает шляпу, кланяется и кружится.' },
  bison: { title: 'Таран', description: 'Бьёт копытом, пригибает рога и бросается вперёд.' },
  mammoth: { title: 'Трубный зов', description: 'Поднимает хобот и трубит так, что идут волны.' },
  snow_leopard: { title: 'Прыжок барса', description: 'Приседает, виляет хвостом и прыгает.' },
  ember: { title: 'Вспышка', description: 'Вспыхивает ярким огнём и разбрасывает искры.' },
  dragon: { title: 'Огненное дыхание', description: 'Расправляет крылья и выдыхает струю огня.' },
  atlant: { title: 'Сила титана', description: 'Поднимает сферу над головой, и в неё бьёт молния.' },
};

export function companionAsset(key: string | null | undefined, variant?: string | null) {
  const pet = key && Object.prototype.hasOwnProperty.call(COMPANION_ASSETS, key) ? key : 'hockey_robot';
  if (variant && /^pet_bowl_(titanium|aurora|champion|carbon|porcelain|pulse)$/.test(variant)) return `/art/companions/v2/${variant}.webp`;
  if (variant && /^pet_(skin_(neon|royal|crimson|solar|glacier|graphite)|accessory_(visor|medal|captain|scarf|headset|jetpack))$/.test(variant)) return `/art/companions/v2/${pet}-${variant}.webp`;
  return COMPANION_ASSETS[pet];
}

export const COMPANION_TRAITS: Record<string, string> = {
  hockey_robot: 'Твой напарник в бело-синей броне. Сканирует лёд визором и всегда готов дать пять.',
  polar_bear: 'Спокойная сила. Дышит ровно, принюхивается и гордо показывает мощные лапы.',
  goalie_penguin: 'Твой последний рубеж. Щёлкает ловушкой и встречает шайбу в стойке.',
  white_wolf: 'Северный страж. Чуткие уши, мягкий взмах хвоста и взгляд, который не отпускает.',
  horse: 'Гордый скакун. Мотает гривой, фыркает паром и нетерпеливо бьёт копытом.',
  snowman: 'Добряк из снега. Над ним всегда идёт снежок, шарф развевается, а рука машет в ответ.',
  bison: 'Несокрушимая мощь. Пар из ноздрей, тяжёлая голова и хлёсткий хвост.',
  mammoth: 'Ледниковый великан. Качает хоботом, хлопает ушами и бережёт бивни.',
  snow_leopard: 'Тихий охотник гор. Хвост-маятник, шевелящиеся усы и зрачки, что то расширяются, то сужаются.',
  ember: 'Живой огонёк. Языки пламени пляшут, искры летят вверх, а сам он парит над углями.',
  dragon: 'Хранитель сокровищ. Машет крыльями, пускает дымок из ноздрей и покачивает хвостом.',
  atlant: 'Каменный титан. Светятся глаза, кольцо вращается вокруг сферы, а молнии бегут по ней.',
};
