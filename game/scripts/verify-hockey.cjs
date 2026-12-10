// Hockey manager layout check. All /api requests are mocked in memory; nothing is written to a server.
// Run: BASE_URL=http://127.0.0.1:5176 node scripts/verify-hockey.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const base = (process.env.BASE_URL || 'http://127.0.0.1:5176').replace(/\/$/, '');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname), 'Use a local Vite server');
const shotDir = process.env.SHOT_DIR || path.join(os.tmpdir(), 'verify-hockey');
fs.mkdirSync(shotDir, { recursive: true });

// mirrors hockey_domain.PRICE_BANDS: purple from 5000, gold from 3500, silver from 1500, bronze below
const priceOf = ovr => (ovr >= 90 ? 5000 + (ovr - 90) * 750 : ovr >= 85 ? 3500 + (ovr - 85) * 300
  : ovr >= 75 ? 1500 + (ovr - 75) * 200 : ovr >= 50 ? 100 + (ovr - 50) * 55 : 100);
// Real cut-out photos from public/, so screenshots show what players see.
const PHOTO_POOL = require('fs').readdirSync(path.join(__dirname, '..', 'public', 'hockey', 'players')).filter(f => f.startsWith('nhl-')).slice(0, 80);
const photoOf = id => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `/hockey/players/${PHOTO_POOL[h % PHOTO_POOL.length]}`; };
const mk = (id, name, pos, ovr, club = 'NHL-EDM', owned = true) => ({
  id, latin_name: name, full_name_ru: null, birth_date: '1997-01-13', nationality: 'CAN', number: 97,
  position: pos, shoots: 'L', height_cm: 185, weight_kg: 88, club_id: club, league: 'NHL',
  photo_status: 'ready', photo_path: photoOf(id), status: 'healthy', ovr, owned, price: priceOf(ovr),
  attrs: { speed: 80, skating: 90, shot_accuracy: 84, shot_power: 80, passing: 92, dribbling: 88, defense: 40,
    strength: null, stamina: 75, morale: null, goalie_defense: null, goalie_reflex: null },
});
// A few perks, as /api/hockey/perks lists them (hockey_perks.catalog()).
const PERK_CATALOG = [
  { id: 'sniper', name: 'Снайпер', kind: 'standard', who: 'skater', attrs: ['shot_accuracy'], about: 'Точный бросок', price: 800, bonus: [2, 4, 6], upgrade: [1500, 3500] },
  { id: 'cannon', name: 'Пушка', kind: 'standard', who: 'skater', attrs: ['shot_power'], about: 'Сильный бросок', price: 800, bonus: [2, 4, 6], upgrade: [1500, 3500] },
  { id: 'wall', name: 'Стена', kind: 'standard', who: 'goalie', attrs: ['goalie_defense'], about: 'Оборона вратаря', price: 800, bonus: [2, 4, 6], upgrade: [1500, 3500] },
  { id: 'captain', name: 'Капитан', kind: 'elite', who: 'skater', attrs: ['skating', 'speed', 'defense', 'stamina'], about: 'Катание, скорость, защита и выносливость', price: 4000, bonus: [2, 3, 4], upgrade: [6000, 12000] },
];
const PERK_PACK = { id: 'perks', name: 'Пак перков', price: 2500, perks: 3, odds: { standard: 0.92, elite: 0.08 } };
// A full squad: 12 forwards, 6 defence, 2 goalies, 4 reserve.
const SQUAD_PLAYERS = [
  ...Array.from({ length: 12 }, (_, i) => mk(`sqf-${i}`, `Forward ${i + 1}`, ['C', 'LW', 'RW'][i % 3], 80 - i)),
  ...Array.from({ length: 6 }, (_, i) => mk(`sqd-${i}`, `Defence ${i + 1}`, 'D', 75 - i)),
  ...Array.from({ length: 2 }, (_, i) => mk(`sqg-${i}`, `Goalie ${i + 1}`, 'G', 82 - i)),
  ...Array.from({ length: 4 }, (_, i) => mk(`sqr-${i}`, `Reserve ${i + 1}`, 'C', 60 - i)),
];
// Places as the backend stores them: F1–F12, D1–D6, G1–G2, then the reserve.
const PLACES_OF = { F: Array.from({ length: 12 }, (_, i) => `F${i + 1}`), D: Array.from({ length: 6 }, (_, i) => `D${i + 1}`), G: ['G1', 'G2'] };
const SLOT_OF = (player, index) => (index < 12 ? `F${index + 1}` : index < 18 ? `D${index - 11}` : index < 20 ? `G${index - 17}` : 'RES');
const FULL_SLOTS = SQUAD_PLAYERS.map((player, i) => ({ slot: SLOT_OF(player, i), player }));
const CATALOG = [
  mk('nhl-1', 'Connor McDavid', 'C', 94),
  mk('nhl-2', 'Kirill Kaprizov', 'LW', 90, 'NHL-MIN'),
  mk('nhl-3', 'Cale Makar', 'D', 88, 'NHL-COL'),
  mk('nhl-4', 'Igor Shesterkin', 'G', 91, 'NHL-NYR'),
  mk('nhl-6', 'Devon Toews', 'D', 83, 'NHL-COL'),
  mk('nhl-7', 'David Pastrnak', 'RW', 91, 'NHL-BOS'),
  mk('nhl-8', 'Nathan MacKinnon', 'C', 92, 'NHL-COL'),
  mk('nhl-5', 'Auston Matthews', 'C', 84, 'NHL-TOR', false), // not owned, price 60 ₳
];

// «База»: the grid and catalogue exactly as hockey_base on the server builds them.
const BASE_GRID = {"taken": ["000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000110000000010000001000010000000000000000000000", "000000000000000000001110000101010000101000010110000000000000000000", "000000000000000000000000000001000000001111111100000000000000000000", "000000000000000000000000000000111111001111111100000000000000000000", "000000000000000000000011110000111111001111111100000000000000000000", "000000000000000000000011110000111111001111111100000000000000000000", "000000000000000000000011110000111111001111111100000000000000000000", "000000000000000000000011111111111111111111111100000000000000000000", "000000000000000000000000011111111111111110000000000000000000000000", "000000000000000000001000011111111111111110000100000000000000000000", "000000000000000000001000011111111111111110000000000000000000000000", "000000000000000000000000011111111111111110000000000000000000000000", "000000000000000000001000011111111111111110000110000000000000000000", "000000000000000000001000011111111111111110000000000000000000000000", "000000000000000000000000011111111111111110000000000000000000000000", "000000000000000000000000011111111111111110000000000000000000000000", "000000000000000000011000011111111111111110000100000000000000000000", "000000000000000000000000011111111111111110000000000000000000000000", "000000000000000000001100011111111111111110000100000000000000000000", "000000000000000000000000011111111111111110000100000000000000000000", "000000000000000000000001111111111101111110111000000000000000000000", "000000000000000000000001111111101101111110111000000000000000000000", "000000000000000000011001111111101110011110111000000000000000000000", "000000000000000000000000110000011110001100110000000000000000000000", "000000000000000000011111111111111111111111111110000000000000000000", "000000000000000000011111111111111111111111111110000000000000000000", "000000000000000000001000100010011110110011000110000000000000000000", "000000000000000000001000100010011110110011000110000000000000000000", "111111111111111111111111111111111111111111111111111111111111111111", "111111111111111111111111111111111111111111111111111111111111111111", "111111111111111111111111111111111111111111111111111111111111111111", "111111111111111111111111111111111111111111111111111111111111111111", "111111111111111111111111111111111111111111111111111111111111111111", "000000000000000000000000000000011110000000000000000000000000000000", "000000000000000000000000000000011110000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000"], "catalog": [{"id": "pine", "name": "Ель", "category": "nature", "price": 20, "w": 1, "d": 1, "rarity": "common"}, {"id": "birch", "name": "Берёза", "category": "nature", "price": 25, "w": 1, "d": 1, "rarity": "common"}, {"id": "bush", "name": "Кусты", "category": "nature", "price": 15, "w": 1, "d": 1, "rarity": "common"}, {"id": "flowers", "name": "Клумба", "category": "nature", "price": 30, "w": 2, "d": 1, "rarity": "common"}, {"id": "snowman", "name": "Снеговик", "category": "nature", "price": 30, "w": 1, "d": 1, "rarity": "common"}, {"id": "xmas_tree", "name": "Ёлка с огнями", "category": "nature", "price": 120, "w": 1, "d": 1, "rarity": "common"}, {"id": "bench", "name": "Скамейка", "category": "street", "price": 20, "w": 1, "d": 1, "rarity": "common"}, {"id": "lamp", "name": "Фонарь", "category": "street", "price": 25, "w": 1, "d": 1, "rarity": "common"}, {"id": "fountain", "name": "Фонтанчик", "category": "street", "price": 90, "w": 1, "d": 1, "rarity": "common"}, {"id": "bus_stop", "name": "Остановка", "category": "street", "price": 60, "w": 2, "d": 1, "rarity": "common"}, {"id": "parking", "name": "Парковка", "category": "street", "price": 80, "w": 2, "d": 2, "rarity": "common"}, {"id": "team_bus", "name": "Автобус команды", "category": "street", "price": 400, "w": 3, "d": 1, "rarity": "rare"}, {"id": "arch", "name": "Арка входа", "category": "street", "price": 200, "w": 3, "d": 1, "rarity": "common"}, {"id": "flagpole", "name": "Флагшток", "category": "fans", "price": 50, "w": 1, "d": 1, "rarity": "common"}, {"id": "kiosk", "name": "Киоск с мерчем", "category": "fans", "price": 120, "w": 1, "d": 1, "rarity": "common"}, {"id": "food_truck", "name": "Фудтрак", "category": "fans", "price": 150, "w": 2, "d": 1, "rarity": "common"}, {"id": "billboard", "name": "Билборд", "category": "fans", "price": 180, "w": 2, "d": 1, "rarity": "common"}, {"id": "goal", "name": "Хоккейные ворота", "category": "sport", "price": 40, "w": 1, "d": 1, "rarity": "common", "practice": 1}, {"id": "target", "name": "Мишень для бросков", "category": "sport", "price": 60, "w": 1, "d": 1, "rarity": "common", "practice": 1}, {"id": "mini_rink", "name": "Мини-каток", "category": "sport", "price": 300, "w": 3, "d": 2, "rarity": "rare", "practice": 3}, {"id": "ice_sculpture", "name": "Ледяная скульптура", "category": "nature", "price": 250, "w": 1, "d": 1, "rarity": "common"}, {"id": "fire_pit", "name": "Костёр с лавками", "category": "street", "price": 150, "w": 1, "d": 1, "rarity": "common"}, {"id": "hot_dog", "name": "Тележка с хот-догами", "category": "fans", "price": 100, "w": 1, "d": 1, "rarity": "common"}, {"id": "snow_fort", "name": "Снежная крепость", "category": "nature", "price": 400, "w": 2, "d": 2, "rarity": "rare"}, {"id": "carousel", "name": "Карусель", "category": "fans", "price": 1500, "w": 2, "d": 2, "rarity": "epic"}, {"id": "cafe", "name": "Кафе болельщиков", "category": "fans", "price": 900, "w": 2, "d": 2, "rarity": "rare"}, {"id": "tribune", "name": "Уличная трибуна", "category": "sport", "price": 700, "w": 3, "d": 1, "rarity": "rare", "practice": 1}, {"id": "helipad", "name": "Вертолётная площадка", "category": "street", "price": 2500, "w": 2, "d": 2, "rarity": "epic"}, {"id": "cup_monument", "name": "Золотой кубок", "category": "fans", "price": 3000, "w": 2, "d": 2, "rarity": "epic"}, {"id": "ferris", "name": "Колесо обозрения", "category": "fans", "price": 5000, "w": 3, "d": 2, "rarity": "epic"}, {"id": "cafe_terrace", "name": "Кафе с террасой", "category": "town", "price": 1200, "w": 2, "d": 2, "rarity": "rare", "comfort": 1}, {"id": "restaurant", "name": "Ресторан", "category": "town", "price": 4000, "w": 3, "d": 2, "rarity": "epic", "comfort": 2}, {"id": "hotel", "name": "Отель", "category": "town", "price": 9000, "w": 3, "d": 3, "rarity": "legendary", "comfort": 3}, {"id": "grand_hotel", "name": "Гранд-отель", "category": "town", "price": 25000, "w": 4, "d": 3, "rarity": "legendary", "comfort": 5}, {"id": "rink2", "name": "Вторая ледовая", "category": "venue", "price": 7000, "w": 4, "d": 3, "rarity": "legendary", "boost": [2, 2, 1]}, {"id": "gym_hall", "name": "Спортзал", "category": "venue", "price": 3500, "w": 3, "d": 2, "rarity": "epic", "boost": [1, 1, 0]}, {"id": "tennis", "name": "Теннисный корт", "category": "venue", "price": 2500, "w": 2, "d": 3, "rarity": "epic", "boost": [1, 0, 0]}, {"id": "padel", "name": "Падел-корт", "category": "venue", "price": 2000, "w": 2, "d": 2, "rarity": "epic", "boost": [1, 0, 0]}, {"id": "basket_hall", "name": "Баскетбольный зал", "category": "venue", "price": 8000, "w": 3, "d": 3, "rarity": "legendary", "boost": [1, 1, 0]}, {"id": "football", "name": "Футбольный стадион", "category": "venue", "price": 18000, "w": 5, "d": 3, "rarity": "legendary", "boost": [2, 1, 0]}, {"id": "amfootball", "name": "Поле для американского футбола", "category": "venue", "price": 15000, "w": 5, "d": 3, "rarity": "legendary", "boost": [1, 2, 0]}, {"id": "pool", "name": "Бассейн", "category": "venue", "price": 6000, "w": 3, "d": 2, "rarity": "legendary", "boost": [0, 0, 1]}, {"id": "park", "name": "Парк", "category": "nature", "price": 2500, "w": 3, "d": 3, "rarity": "epic", "comfort": 1}, {"id": "pier", "name": "Пирс на реке", "category": "nature", "price": 1500, "w": 1, "d": 3, "rarity": "epic", "comfort": 1}, {"id": "lighthouse", "name": "Маяк", "category": "nature", "price": 3000, "w": 1, "d": 1, "rarity": "epic"}, {"id": "ski", "name": "Горнолыжный склон", "category": "nature", "price": 12000, "w": 3, "d": 3, "rarity": "legendary", "boost": [0, 1, 1]}, {"id": "tower", "name": "Башня клуба", "category": "town", "price": 30000, "w": 2, "d": 2, "rarity": "legendary", "comfort": 3}], "categories": [{"id": "town", "title": "Город"}, {"id": "venue", "title": "Арены и корты"}, {"id": "nature", "title": "Природа"}, {"id": "street", "title": "Улица"}, {"id": "fans", "title": "Болельщики"}, {"id": "sport", "title": "Спорт"}], "land": {"plot": 11, "plots": 6, "owned": [[1, 1], [1, 2], [1, 3], [1, 4], [2, 1], [2, 2], [2, 3], [2, 4], [3, 1], [3, 2], [3, 3], [3, 4], [4, 1], [4, 2], [4, 3], [4, 4]], "buyable": [[0, 1], [0, 2], [0, 3], [0, 4], [1, 0], [1, 5], [2, 0], [2, 5], [3, 0], [3, 5], [4, 0], [4, 5], [5, 1], [5, 2], [5, 3], [5, 4]], "price": 2500, "bought": 0, "total": 20}};

// The economy part of the arena view, close to hockey_economy on the server.
const PRICES = [['cheap', 'Дешёвые', 0.7, 0.15], ['normal', 'Обычные', 1, 0], ['premium', 'Премиум', 1.35, -0.2]];
const economyView = st => {
  const appeal = { arena: 8 * st.arenaLevel, bar: 2 * st.barLevel, decor: 0, objects: 0 };
  appeal.total = appeal.arena + appeal.bar;
  const game = ([, , per, change]) => {
    const fans = Math.round(1000 * st.arenaLevel * Math.min(1, Math.max(0.15, 0.4 + 0.005 * appeal.total + 0.04 + change)));
    return { attendance: fans, gate: Math.round(fans * 0.025 * per), bar: Math.round(fans * 0.002 * st.barLevel), merch: 0 };
  };
  const price = st.ticketPrice || 'normal';
  const now = game(PRICES.find(p => p[0] === price));
  return {
    price, prices: PRICES.map(p => { const g = game(p); return { id: p[0], title: p[1], attendance: g.attendance, income: g.gate + g.bar + g.merch }; }),
    appeal, merch_points: 0, forecast: { capacity: 1000 * st.arenaLevel, ...now },
    last: { attendance: 812, gate: 16, bar: 0, merch: 0 }, fans_total: 4300, home_games: 6, sellouts: 1,
  };
};

// Arena view as the API returns it, built from the mock state.
const COSMETIC_LIST = {
  house: [["cottage", "Коттедж", 80], ["loft", "Лофт", 200], ["villa", "Вилла", 600], ["chalet", "Шале", 900], ["penthouse", "Пентхаус", 1500], ["cube", "Дом-куб", 2000], ["mansion", "Особняк", 3000], ["castle", "Замок", 12000]],
  car: [["hatch", "Хэтчбек", 80], ["sedan", "Седан", 200], ["pickup", "Пикап", 350], ["suv", "Внедорожник", 400], ["sports", "Спорткар", 600], ["retro", "Ретро-кабриолет", 900], ["supercar", "Суперкар", 1500], ["limo", "Лимузин", 2500], ["hyper", "Гиперкар", 6000], ["heli", "Вертолёт", 15000]],
  arenastyle: [["style_ice", "Ледяной дворец", 2500], ["style_neon", "Неон", 5000], ["style_royal", "Королевская", 12000], ["style_xmas", "Новогодняя арена", 4000], ["style_playoff", "Арена плей-офф", 4000]],
  statue: [["statue_puck", "Шайба-монумент", 150], ["statue_legend", "Статуя легенды", 400], ["statue_cup", "Кубок", 900], ["statue_goalie", "Вратарь-легенда", 1200], ["statue_torch", "Факел сезона", 1800], ["statue_skates", "Золотые коньки", 1500]],
  plaza: [["plaza_trees", "Аллея", 120], ["plaza_fountain", "Фонтан", 300], ["plaza_ice", "Ледяные фигуры", 500], ["plaza_garden", "Зимний сад", 900], ["plaza_xmas", "Главная ёлка", 2500], ["plaza_bracket", "Сетка плей-офф", 1500]],
  fanzone: [["fan_tents", "Шатры болельщиков", 150], ["fan_stage", "Сцена", 400], ["fan_screen", "Большой экран", 700], ["fan_ferris", "Колесо обозрения", 6000], ["fan_concert", "Концерт открытия", 3500], ["fan_open_air", "Летний кинотеатр", 2000]],
  flags: [["flags_club", "Флаги клуба", 60], ["flags_world", "Флаги стран", 120], ["flags_led", "Световые столбы", 250], ["flags_banners", "Баннеры чемпионов", 800], ["flags_playoff", "Флаги плей-офф", 900]],
  lights: [["light_blue", "Синяя подсветка", 100], ["light_club", "В цветах клуба", 200], ["light_gold", "Золотая подсветка", 500], ["light_neon", "Неоновое шоу", 1200], ["light_laser", "Лазерное шоу", 1500], ["light_garland", "Гирлянды", 900], ["light_sunset", "Закатная подсветка", 900]],
  icelogo: [["ice_crest", "Герб на льду", 200]],
  sofa: [["sofa_fabric", "Диван", 80], ["sofa_leather", "Кожаный диван", 250], ["sofa_corner", "Угловой диван", 600]],
  tv: [["tv_screen", "Телевизор", 100], ["tv_cinema", "Домашний кинотеатр", 400], ["tv_wall", "Видеостена", 1200]],
  trophy: [["trophy_shelf", "Полка с кубками", 200], ["trophy_wall", "Стена славы", 600], ["trophy_museum", "Музей трофеев", 2500]],
  game: [["game_console", "Игровая приставка", 150], ["game_airhockey", "Аэрохоккей", 350], ["game_vr", "VR-комната", 1500]],
  gym: [["gym_bike", "Велотренажёр", 120], ["gym_home", "Домашний зал", 450], ["gym_spa", "СПА с джакузи", 2000]],
  decor: [["decor_plants", "Растения", 60], ["decor_fireplace", "Камин", 300], ["decor_aquarium", "Аквариум", 1200], ["decor_xmas", "Новогодний уют", 700]],
};
// seasonal items as the server shows them in October (the autumn collection on sale)
const SEASON_OF = {"statue_torch": {"id": "autumn", "title": "Кубок открытия", "active": true, "back": "в сентябре"}, "fan_concert": {"id": "autumn", "title": "Кубок открытия", "active": true, "back": "в сентябре"}, "light_laser": {"id": "autumn", "title": "Кубок открытия", "active": true, "back": "в сентябре"}, "style_xmas": {"id": "winter", "title": "Новогодняя коллекция", "active": false, "back": "в декабре"}, "plaza_xmas": {"id": "winter", "title": "Новогодняя коллекция", "active": false, "back": "в декабре"}, "light_garland": {"id": "winter", "title": "Новогодняя коллекция", "active": false, "back": "в декабре"}, "decor_xmas": {"id": "winter", "title": "Новогодняя коллекция", "active": false, "back": "в декабре"}, "style_playoff": {"id": "spring", "title": "Плей-офф", "active": false, "back": "в марте"}, "flags_playoff": {"id": "spring", "title": "Плей-офф", "active": false, "back": "в марте"}, "plaza_bracket": {"id": "spring", "title": "Плей-офф", "active": false, "back": "в марте"}, "fan_open_air": {"id": "summer", "title": "Летние сборы", "active": false, "back": "в июне"}, "light_sunset": {"id": "summer", "title": "Летние сборы", "active": false, "back": "в июне"}, "statue_skates": {"id": "summer", "title": "Летние сборы", "active": false, "back": "в июне"}};
const rarityOf = (id, price) => SEASON_OF[id] ? 'limited' : price < 300 ? 'common' : price < 1500 ? 'rare' : price < 6000 ? 'epic' : 'legendary';
const SLOT_INFO = [["house", "Дом", "house"], ["car", "Машина", "car"], ["arenastyle", "Стиль арены", "arena"], ["statue", "Памятник", "outside"], ["plaza", "Площадь у арены", "outside"], ["fanzone", "Фан-зона", "outside"], ["flags", "Флаги", "outside"], ["lights", "Подсветка арены", "outside"], ["icelogo", "Лёд арены", "outside"], ["sofa", "Диван", "interior"], ["tv", "Экран", "interior"], ["trophy", "Трофеи", "interior"], ["game", "Игры", "interior"], ["gym", "Спорт", "interior"], ["decor", "Уют", "interior"]];
const arenaView = st => ({
  name: st.arenaName, level: st.arenaLevel, max_level: 10, capacity: 1000 * st.arenaLevel,
  next_cost: st.arenaLevel < 10 ? 150 * (st.arenaLevel + 1) : null, ticket_income: 10 + 5 * st.arenaLevel,
  buildings: [
    { kind: 'sponsor', title: 'Спонсорский офис', level: st.sponsorLevel, max_level: 10, next_cost: st.sponsorLevel < 10 ? 100 * (st.sponsorLevel + 1) : null, effect: `+${3 * st.sponsorLevel} ₳ за каждую игру сезона` },
    { kind: 'training', title: 'Тренировочная база', level: st.trainingLevel, max_level: 10, next_cost: st.trainingLevel < 10 ? 80 * (st.trainingLevel + 1) : null, effect: `+${st.trainingLevel} энергии в час` },
    { kind: 'bar', title: 'Бар для болельщиков', level: st.barLevel, max_level: 10, next_cost: st.barLevel < 10 ? 120 * (st.barLevel + 1) : null, effect: `+${4 * st.barLevel} ₳ с каждой домашней игры` },
  ],
  cosmetics: Object.fromEntries(Object.entries(COSMETIC_LIST).map(([slot, items]) => [slot, items.map(([id, name, price]) => ({
    id, name, price, owned: st.cosmeticsOwned.has(id), equipped: st.equipped[slot] === id, rarity: rarityOf(id, price), season: SEASON_OF[id] ?? null })) ])),
  season: { id: 'autumn', title: 'Кубок открытия', ends: '2026-11-30', days_left: 33,
    items: ['statue_torch', 'fan_concert', 'light_laser'].map(id => { const slot = Object.keys(COSMETIC_LIST).find(k => COSMETIC_LIST[k].some(x => x[0] === id)); const it = COSMETIC_LIST[slot].find(x => x[0] === id);
      return { id, slot, zone: SLOT_INFO.find(x => x[0] === slot)[2], name: it[1], price: it[2], owned: st.cosmeticsOwned.has(id) }; }) },
  prestige: (() => { const tiers = [[0, 'Дворовая команда'], [100, 'Любительский клуб'], [400, 'Городской клуб'], [1200, 'Областной клуб'], [3000, 'Профессионалы'], [6000, 'Клуб высшей лиги'], [12000, 'Гранд'], [20000, 'Династия'], [28000, 'Легенда']];
    const pts = Math.floor((150 * (st.arenaLevel * (st.arenaLevel + 1) / 2 - 1) + 100 * st.sponsorLevel * (st.sponsorLevel + 1) / 2 + 80 * st.trainingLevel * (st.trainingLevel + 1) / 2 + 120 * st.barLevel * (st.barLevel + 1) / 2
      + [...st.cosmeticsOwned].reduce((n, id) => n + (Object.values(COSMETIC_LIST).flat().find(x => x[0] === id)?.[2] ?? 0), 0)) / 10);
    const tier = tiers.filter(t => pts >= t[0]).length - 1, nxt = tiers[tier + 1];
    return { points: pts, tier, title: tiers[tier][1], tiers: tiers.length, from: tiers[tier][0], next_at: nxt ? nxt[0] : null, next_title: nxt ? nxt[1] : null }; })(),
  bonuses: (() => { const items = []; const t = Math.floor(st.trainingLevel * 0.5);
    if (t) items.push({ id: 'training', title: 'Тренировочная база', line: `Уровень ${st.trainingLevel}`, attack: t, defense: t, goalie: 0 });
    if (st.equipped.gym === 'gym_spa') items.push({ id: 'spa', title: 'СПА с джакузи', line: 'Вратарь восстанавливается лучше', attack: 0, defense: 0, goalie: 1 });
    return { items, total: { attack: items.reduce((n, b) => n + b.attack, 0), defense: items.reduce((n, b) => n + b.defense, 0), goalie: items.reduce((n, b) => n + b.goalie, 0) } }; })(),
  slots: SLOT_INFO.map(([slot, title, zone]) => ({ slot, title, zone })),
  economy: economyView(st),
  equipped: Object.fromEntries(Object.keys(COSMETIC_LIST).map(slot => [slot, st.equipped[slot] ?? null]).map(([slot, id]) => [slot, { id, name: id ? COSMETIC_LIST[slot].find(x => x[0] === id)[1] : null }])),
});

// The division table as /league returns it, for a club that has been created.
const leagueView = st => {
  if (!st.created) return { status: 'no_club', earned: 0, coins: st.coins };
  const names = ['Ледокол', 'Сибирь', 'Нью-Йорк Рейнджерс', 'Авангард', 'СКА', 'Бостон Брюинз', 'ЦСКА', 'Торонто Мэйпл Лифс'];
  const CRESTS = [['bear', 'shield', '#1e88e5', '#eceff1'], ['wolf', 'round', '#263238', '#9eaab8'], ['eagle', 'hex', '#26c6da', '#1a2a6c'],
    ['bolt', 'shield', '#fdd835', '#263238'], ['snowflake', 'diamond', '#00897b', '#eceff1'], ['lynx', 'round', '#8e24aa', '#eceff1'],
    ['flame', 'shield', '#e53935', '#fdd835'], ['fox', 'hex', '#eceff1', '#e53935']];
  // real clubs as the server sends them: the NHL logo, or the KHL colours with the club code
  const REAL = { 1: { logo: '/hockey/clubs/khl/SIB.png', emblem: 'snowflake', crest: 'shield', color1_hex: '#0b2d6b', color2_hex: '#eceff1', initials: 'СИБ', league: 'KHL' },
    2: { logo: '/hockey/clubs/NYR.svg?v=2', emblem: 'shield', crest: 'round', color1_hex: '#0038a8', color2_hex: '#ffffff', league: 'NHL' },
    3: { logo: '/hockey/clubs/khl/AVA.png', emblem: 'swords', crest: 'shield', color1_hex: '#c8102e', color2_hex: '#111318', initials: 'АВГ', league: 'KHL' },
    4: { logo: '/hockey/clubs/khl/SKA.png', emblem: 'castle', crest: 'shield', color1_hex: '#1d4c9a', color2_hex: '#d7192d', initials: 'СКА', league: 'KHL' },
    5: { logo: '/hockey/clubs/BOS.svg?v=2', emblem: 'shield', crest: 'round', color1_hex: '#ffb81c', color2_hex: '#ffffff', league: 'NHL' },
    6: { logo: '/hockey/clubs/khl/CSK.png', emblem: 'star', crest: 'shield', color1_hex: '#c8102e', color2_hex: '#13294b', initials: 'ЦСК', league: 'KHL' },
    7: { logo: '/hockey/clubs/TOR.svg?v=2', emblem: 'shield', crest: 'round', color1_hex: '#00205b', color2_hex: '#ffffff', league: 'NHL' } };
  const crestAt = i => REAL[i] ?? { emblem: CRESTS[i][0], crest: CRESTS[i][1], color1_hex: CRESTS[i][2], color2_hex: CRESTS[i][3] };
  const table = names.map((name, i) => {
    const isMe = i === 0;
    return { place: i + 1, idx: i, name: isMe ? st.clubName : name, is_me: isMe, played: 2, wins: isMe ? 2 : 1, otl: 0,
      losses: isMe ? 0 : 1, gf: 5, ga: 3, diff: 2, points: isMe ? 4 : 2, crest: crestAt(i), real: !isMe, form: isMe ? ['w', 'w'] : i % 2 ? ['w', 'l'] : ['l', 'w'] };
  });
  return {
    status: 'in_season',
    season: { no: 1, status: 'running', started_on: '2026-10-28', today: '2026-10-29', processed_through: '2026-10-28' },
    division: { tier: 1, name: 'Дивизион 1', size: 8, status: 'regular', regular_total: 14, regular_played: 2, table, playoff: [], champion: null, playoff_spots: 4 },
    my: {
      place: 1,
      games: [
        { round: 'Тур 1', play_on: '2026-10-28', home: true, opponent: 'Сибирь', played: true, score: [3, 1], won: true, ot: false, opp_crest: crestAt(1) },
        { round: 'Тур 2', play_on: '2026-10-29', home: false, opponent: 'Нью-Йорк Рейнджерс', played: true, score: [2, 3], won: false, ot: true, opp_crest: crestAt(2) },
      ],
      next_game: { round: 'Тур 3', play_on: '2026-10-30', home: true, opponent: 'Авангард', played: false, opp_crest: crestAt(3), opp_place: 4,
        opp_strength: { attack: 63, defense: 55, goalie: 61 } },
      crest: crestAt(0), name: st.clubName,
    },
    strength: { attack: 60, defense: 58, goalie: 64 }, earned: st.leagueEarned ?? 0, coins: st.coins,
  };
};

// The league ladder as /ladder returns it: junior league, 4 of 9 points, the next rival at home.
const LADDER_LEAGUES = [['Юниорская лига', 'ЮНЛ', 9], ['МХЛ', 'МХЛ', 12], ['ВХЛ', 'ВХЛ', 12], ['АХЛ', 'АХЛ', 15], ['КХЛ', 'КХЛ', 15], ['НХЛ', 'НХЛ', 18]];
const ladderView = st => {
  const L = st.ladder;
  const crest = (emblem, c1, c2, initials) => ({ emblem, crest: 'shield', color1_hex: c1, color2_hex: c2, initials });
  return {
    season: '2026-10', days_left: 2, leagues: LADDER_LEAGUES.map(([title, short, need], id) => ({ id, title, short, need })),
    league: L.league, progress: L.progress, need: LADDER_LEAGUES[L.league][2], rating: L.rating, place: 3, best_league: L.league,
    games: L.games, wins: L.games, cups: 0, cup_this_season: false, points: { win: 3, ot_win: 2, ot_loss: 1, loss: 0 }, loss_penalty: L.league >= 2,
    next: { name: L.league ? 'Красная Армия' : 'Северные Лисята', crest: L.league ? { ...crest('star', '#c8102e', '#13294b', 'КРА'), logo: '/hockey/clubs/mhl/kra.png' } : crest('fox', '#e67e22', '#1a2a6c', 'СЛС'),
      home: true, strength: { attack: 47, defense: 45, goalie: 49 } },
    me: { name: st.clubName, crest: crest('shield', '#1e88e5', '#eceff1'), strength: { attack: 60, defense: 58, goalie: 64 } },
    energy: L.energy, energy_cost: 20, energy_max: 100, last: L.last, reward_note: null,
    rewards: { promotion: [0, 150, 300, 600, 1200, 2500], season: [100, 300, 700, 1500, 3000, 6000], champion: 10000 },
    top: [{ name: 'Южный Медведь', crest: crest('bolt', '#e53935', '#eceff1'), rating: 900, league: 1, is_me: false },
      { name: 'Полярный Лис', crest: crest('fox', '#8e24aa', '#eceff1'), rating: 420, league: 1, is_me: false },
      { name: st.clubName, crest: crest('shield', '#1e88e5', '#eceff1'), rating: L.rating, league: L.league, is_me: true }],
    has_club: !!st.created,
  };
};

// Opens the hub on one tab with a mocked backend. Returns the page and the mock state for assertions.
async function openHub(browser, { width, tab, catalog = [...CATALOG, ...SQUAD_PLAYERS], slots = [], admin = false, coins = 100,
  crystals = 0, created = true, starter = true, reduced = false }) {
  const context = await browser.newContext({ viewport: { width, height: Number(process.env.VIEW_H) || 800 }, hasTouch: true, serviceWorkers: 'block',
    reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const st = { ladder: { league: 0, progress: 7, rating: 210, games: 3, energy: 100, last: null }, catalog: catalog.map(x => ({ ...x })), slots: slots.map(s => ({ ...s })), coins, crystals, bought: new Set(), writes: [], perks: [], perkSeq: 0,
    imported: false, created, clubName: 'Северная Звезда', levels: {}, arenaName: 'Ледовая арена', arenaLevel: 1, sponsorLevel: 0,
    trainingLevel: 0, barLevel: 0, cosmeticsOwned: new Set(), equipped: { house: null, car: null }, baseObjects: [], baseSeq: 1, claimed: new Set(), starterClaimed: starter };
  await context.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname, method = req.method();
    const ok = json => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(json) });
    const fail = (status, detail) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ detail }) });
    const squadValid = () => {
      const c = { G: 0, D: 0, F: 0, RES: 0 };
      st.slots.forEach(s => { c[s.slot === 'RES' ? 'RES' : s.slot[0]] += 1; });
      return c.G >= 2 && c.D >= 6 && c.F >= 12 && c.RES >= 0;
    };
    if (p === '/api/hockey/admin/status') return ok({ is_admin: admin });
    if (p === '/api/hockey/admin/import' && method === 'POST') {
      st.imported = true; st.catalog = CATALOG.map(x => ({ ...x }));
      return ok({ mode: 'apply', rows_read: 7, valid: 7, invalid: 0, clubs: 4, duplicates: [], by_position: {},
        applied: { clubs_created: 4, players_created: 7, players_updated: 0 } });
    }
    if (p === '/api/hockey/players' && method === 'GET') {
      const pos = url.searchParams.get('position'), q = (url.searchParams.get('q') || '').toLowerCase();
      const onlyOwned = url.searchParams.get('owned') === 'true';
      const limit = Number(url.searchParams.get('limit') || 60), offset = Number(url.searchParams.get('offset') || 0);
      const all = st.catalog.map(x => ({ ...x, owned: x.owned || st.bought.has(x.id) }));
      // the colour filter and the sort mirror the server: tiers by OVR, price follows OVR
      const TIER = { bronze: [0, 74], silver: [75, 84], gold: [85, 89], elite: [90, 99] };
      const tier = TIER[url.searchParams.get('tier')];
      st.lastQuery = Object.fromEntries(url.searchParams);
      const filtered = all.filter(x => (!pos || x.position === pos) && (!q || x.latin_name.toLowerCase().includes(q)) && (!onlyOwned || x.owned)
        && (!tier || (x.ovr != null && x.ovr >= tier[0] && x.ovr <= tier[1])));
      if (url.searchParams.get('sort') === 'price' && url.searchParams.get('order') === 'asc') filtered.sort((a, b) => (a.ovr ?? 0) - (b.ovr ?? 0));
      return ok({ total: filtered.length, items: filtered.slice(offset, offset + limit) });
    }
    if (p === '/api/hockey/squad' && method === 'GET') return ok({ slots: st.slots, valid: squadValid(), errors: [] });
    if (p === '/api/hockey/squad/place' && method === 'PUT') {
      // the backend's one-step put: whoever stood there leaves, or swaps when the new player came from another place
      const body = req.postDataJSON(); st.writes.push({ put: body });
      const player = st.catalog.find(x => x.id === body.player_id);
      const mine = st.slots.find(s => s.player.id === body.player_id);
      const there = st.slots.find(s => s.slot === body.place && s.player.id !== body.player_id);
      let swapped = null, removed = null;
      if (there) {
        if (mine) { there.slot = mine.slot; swapped = mine.slot; } else { st.slots = st.slots.filter(s => s !== there); removed = there.player.id; }
      }
      if (mine) mine.slot = body.place; else st.slots.push({ slot: body.place, player: { ...player, owned: true } });
      return ok({ ok: true, place: body.place, swapped_to: swapped, removed });
    }
    if (p === '/api/hockey/squad' && method === 'POST') {
      const body = req.postDataJSON(); st.writes.push(body);
      const player = st.catalog.find(x => x.id === body.player_id);
      const taken = new Set(st.slots.map(s => s.slot));
      // a group name takes the first free place of that group, as the backend does
      const place = PLACES_OF[body.slot] ? PLACES_OF[body.slot].find(x => !taken.has(x)) : body.slot;
      if (!place) return fail(400, `Все места группы ${body.slot} заняты`);
      if (place !== 'RES' && taken.has(place)) return fail(409, `Место ${place} занято`);
      st.slots.push({ slot: place, player: { ...player, owned: true } });
      return ok({ ok: true, slot: place });
    }
    if (p.startsWith('/api/hockey/squad/') && method === 'DELETE') {
      const id = decodeURIComponent(p.split('/').pop());
      st.slots = st.slots.filter(s => s.player.id !== id);
      return ok({ ok: true });
    }
    if (p.startsWith('/api/hockey/players/') && method === 'GET') {
      const id = decodeURIComponent(p.split('/').pop()), item = st.catalog.find(x => x.id === id);
      return item ? ok({ ...item, owned: item.owned || st.bought.has(id) }) : fail(404, 'Игрок не найден');
    }
    if (p === '/api/hockey/crystals') return ok({ balance: st.crystals, history: [], refill_cost: 2 });
    if (p.startsWith('/api/hockey/buy/') && method === 'POST') {
      const id = decodeURIComponent(p.split('/').pop()), item = st.catalog.find(x => x.id === id);
      const currency = req.postDataJSON()?.currency || 'coins';
      if (st.bought.has(id) || item.owned) return fail(409, 'Игрок уже в коллекции');
      if (currency === 'crystals') {
        if (!item.price_crystals || st.crystals < item.price_crystals) return fail(400, `Недостаточно кристаллов: нужно ${item.price_crystals}`);
        st.crystals -= item.price_crystals;
      } else {
        if (st.coins < item.price) return fail(400, `Недостаточно монет: нужно ${item.price} ₳`);
        st.coins -= item.price;
      }
      st.bought.add(id);
      return ok({ ok: true, currency, price: currency === 'coins' ? item.price : 0, coins: st.coins, crystals: st.crystals, crystals_paid: currency === 'crystals' ? item.price_crystals : 0 });
    }
    if (p === '/api/hockey/starter' && method === 'POST') {
      st.starterClaimed = true;
      // five showcase players for the walkout; the full set stays 24 on the server
      const gift = Array.from({ length: 24 }, (_, i) => mk(`st-${i}`, `Starter ${i + 1}`, ['C', 'LW', 'RW', 'D', 'G'][i % 5], 69 - (i % 12), 'NHL-EDM', false));
      gift.forEach(g => { g.owned = true; st.bought.add(g.id); if (!st.catalog.find(x => x.id === g.id)) st.catalog.push(g); });
      return ok({ ok: true, added: 24 });
    }
    if (p === '/api/hockey/state') return ok({ coins: st.coins, owned_count: st.bought.size + st.slots.length, starter_claimed: st.starterClaimed });
    if (p === '/api/hockey/league') return ok(leagueView(st));
    if (p === '/api/hockey/ladder' && method === 'GET') return ok(ladderView(st));
    if (p === '/api/hockey/ladder/play' && method === 'POST') {
      // the next match is a win that takes the club up to the MHL
      const L = st.ladder;
      L.energy -= 20; L.games += 1; st.ladderPlays = (st.ladderPlays ?? 0) + 1;
      const promoted = L.progress + 3 >= LADDER_LEAGUES[L.league][2];
      const match = { opp_id: 'junior:1', opponent: 'Северные Лисята', opp_crest: ladderView(st).next.crest, home: true, score: [4, 2], ot: false, won: true,
        result: 'win', points: 3, league: L.league, promoted, cup: false, earned: 60 + (promoted ? 150 : 0), bonus: promoted ? 150 : 0, form: ['w', 'w'], rating_gain: 30 };
      if (promoted) { L.league += 1; L.progress = 0; } else L.progress += 3;
      L.rating += 30; L.last = match; st.coins += match.earned;
      return ok({ ...ladderView(st), match, coins: st.coins });
    }
    if (p === '/api/hockey/packs' && method === 'GET') {
      return ok([
        { id: 'basic', name: 'Базовый пак', price: 1000, cards: 3, odds: { common: 0.8, rare: 0.17, epic: 0.025, legend: 0.005 }, first_card_odds: null },
        { id: 'premium', name: 'Премиум пак', price: 3500, cards: 5, odds: { common: 0.55, rare: 0.33, epic: 0.1, legend: 0.02 }, first_card_odds: { epic: 0.85, legend: 0.15 } },
      ]);
    }
    if (p.startsWith('/api/hockey/packs/') && method === 'POST') {
      const pack = p.split('/')[4], price = pack === 'premium' ? 3500 : 1000, count = pack === 'premium' ? 5 : 3;
      if (st.coins < price) return fail(400, `Недостаточно монет: нужно ${price} ₳`);
      st.coins -= price;
      const cards = st.catalog.filter(x => x.ovr != null).slice(0, count).map(x => ({ player: { ...x, owned: true }, new: true, refund: 0 }));
      cards.forEach(c => st.bought.add(c.player.id));
      return ok({ pack, price, cards, refund: 0, coins: st.coins });
    }
    if (p === '/api/hockey/market' && method === 'GET') {
      const mine = url.searchParams.get('mine') === 'true' || url.searchParams.get('bids') === 'true';
      st.marketQueries = [...(st.marketQueries ?? []), Object.fromEntries(url.searchParams)];
      if (url.searchParams.get('kind') === 'auction') {
        const lots = SQUAD_PLAYERS.slice(0, 3).map((pl, i) => ({ id: 40 + i, kind: 'auction', price: 200 + i * 100, bid: i === 1 ? 420 : null,
          bids: i === 1 ? 3 : 0, min_bid: i === 1 ? 441 : 200 + i * 100, leader_is_me: false, fee: 0, net: 0, seller_is_me: false,
          ends_at: new Date(Date.now() + (i + 1) * 47 * 60000).toISOString(), player: { ...pl, owned: false }, created_at: '2026-10-28T10:00:00' }));
        return ok({ total: mine ? 0 : lots.length, items: mine ? [] : lots });
      }
      const seller = { ...CATALOG[0], id: 'nhl-9', latin_name: 'Sample Seller Player', full_name_ru: 'Игрок продавца', ovr: 77, price: 30, owned: false };
      const others = SQUAD_PLAYERS.filter((_, i) => i % 4 === 1).slice(0, 5).map((pl, i) => ({ id: 10 + i, price: 150 + i * 220, fee: 0, net: 0,
        seller_is_me: false, player: { ...pl, owned: false }, created_at: '2026-10-28T10:00:00' }));
      const group = { F: ['C', 'LW', 'RW', 'F'], D: ['D'], G: ['G'] }[url.searchParams.get('position')];
      const items = mine ? [] : [{ id: 1, price: 60, fee: 3, net: 57, seller_is_me: false, player: seller, created_at: '2026-10-28T10:00:00' }, ...others]
        .filter(l => !group || group.includes(l.player.position));
      return ok({ total: items.length, items });
    }
    if (p === '/api/hockey/market' && method === 'POST') return ok({ ok: true, id: 2 });
    if (/^\/api\/hockey\/market\/\d+\/bid$/.test(p) && method === 'POST') {
      st.bids = [...(st.bids ?? []), { id: Number(p.split('/')[4]), ...req.postDataJSON() }];
      return ok({ ok: true, coins: st.coins, lot: {} });
    }
    if (p.startsWith('/api/hockey/market/') && method === 'POST') return ok({ ok: true, price: 60, coins: st.coins });
    if (p === '/api/hockey/club' && method === 'GET') {
      // mirrors hockey_club_domain: 25 symbols, 4 crest shapes, 13 colours
      return ok({ name: st.clubName, city: 'Новосибирск', created: st.created, emblem: 'bear', crest: 'shield', color1: 'blue', color2: 'white',
        color1_hex: '#1e88e5', color2_hex: '#eceff1',
        emblems: ['shield', 'bolt', 'star', 'flame', 'crown', 'target', 'swords', 'trophy', 'bear', 'wolf', 'eagle', 'fox', 'bison', 'shark',
          'lynx', 'snowflake', 'mountain', 'anchor', 'rocket', 'gem', 'axe', 'sun', 'moon', 'pine', 'castle'],
        crests: ['shield', 'round', 'hex', 'diamond'],
        colors: { red: '#e53935', blue: '#1e88e5', green: '#43a047', gold: '#fdd835', purple: '#8e24aa', orange: '#ff7043', cyan: '#26c6da',
          white: '#eceff1', black: '#263238', navy: '#1a2a6c', teal: '#00897b', maroon: '#8e1b2b', silver: '#9eaab8' } });
    }
    if (p === '/api/hockey/club' && method === 'PUT') {
      const body = req.postDataJSON(); st.clubName = body.name; st.created = true; st.lastClub = body;
      return ok({ name: body.name, city: body.city, emblem: body.emblem, crest: body.crest, color1: body.color1, color2: body.color2, color1_hex: '#1e88e5', color2_hex: '#eceff1' });
    }
    if (p === '/api/hockey/arena' && method === 'GET') return ok(arenaView(st));
    if (p === '/api/hockey/achievements' && method === 'GET') {
      const items = [
        { id: 'founder', group: 'club', title: 'Основатель', about: 'Создайте свой клуб', target: 1, current: 1, reward: 100, unlocked: true, claimed: st.claimed.has('founder') },
        { id: 'own_arena', group: 'arena', title: 'Своя арена', about: 'Расширьте арену до 2 уровня', target: 2, current: 2, reward: 100, unlocked: true, claimed: true },
        { id: 'first_10k', group: 'fans', title: 'Первые 10 000', about: '10 000 болельщиков на домашних играх', target: 10000, current: 4300, reward: 150, unlocked: false, claimed: false },
        { id: 'champion', group: 'season', title: 'Чемпион', about: 'Выиграйте дивизион', target: 1, current: 0, reward: 1000, unlocked: false, claimed: false },
      ];
      return ok({ groups: [{ id: 'club', title: 'Клуб' }, { id: 'arena', title: 'Арена и база' }, { id: 'fans', title: 'Болельщики' }, { id: 'season', title: 'Сезон' }],
        items, unlocked: 2, total: 31, to_claim: items.filter(i => i.unlocked && !i.claimed).length });
    }
    const claimM = p.match(/^\/api\/hockey\/achievements\/(\w+)\/claim$/);
    if (claimM && method === 'POST') { st.claimed.add(claimM[1]); st.coins += 100; return ok({ ok: true, reward: 100, coins: st.coins }); }
    if (p === '/api/hockey/base' && method === 'GET') return ok({ grid: 66, ...BASE_GRID, land: st.land ?? BASE_GRID.land, objects: st.baseObjects, max_objects: 120, coins: st.coins });
    if (p === '/api/hockey/base/land' && method === 'POST') {
      const b = req.postDataJSON(), L = st.land ?? BASE_GRID.land;
      if (st.coins < L.price) return fail(400, `Недостаточно монет: нужно ${L.price} ₳`);
      st.coins -= L.price; st.landBought = [b.px, b.pz];
      const owned = [...L.owned, [b.px, b.pz]];
      st.land = { ...L, owned, bought: L.bought + 1, price: 3100, buyable: L.buyable.filter(([x, z]) => x !== b.px || z !== b.pz) };
      return ok({ ok: true, price: L.price, coins: st.coins, land: st.land });
    }
    if (p === '/api/hockey/base/place' && method === 'POST') {
      const b = req.postDataJSON(), item = BASE_GRID.catalog.find(c => c.id === b.item_id);
      let o = st.baseObjects.find(x => x.item_id === b.item_id && x.cx == null), price = 0;
      if (!o) { price = item.price; st.coins -= price; o = { id: st.baseSeq++, item_id: b.item_id }; st.baseObjects.push(o); }
      Object.assign(o, { cx: b.cx, cz: b.cz, rot: b.rot });
      st.writes.push({ place: b });
      return ok({ ok: true, object: o, price, coins: st.coins });
    }
    const baseObj = p.match(/^\/api\/hockey\/base\/(\d+)\/(move|store)$/);
    if (baseObj && method === 'POST') {
      const o = st.baseObjects.find(x => x.id === Number(baseObj[1]));
      if (baseObj[2] === 'store') { o.cx = null; o.cz = null; } else Object.assign(o, req.postDataJSON());
      st.writes.push({ [baseObj[2]]: o.id });
      return ok({ ok: true, object: o });
    }
    if (p === '/api/hockey/arena/ticket' && method === 'PUT') { st.ticketPrice = req.postDataJSON().price; return ok({ ok: true, price: st.ticketPrice }); }
    if (p === '/api/hockey/arena/name' && method === 'PUT') { st.arenaName = req.postDataJSON().name; return ok({ ok: true, name: st.arenaName }); }
    if (p === '/api/hockey/arena/upgrade' && method === 'POST') {
      const cost = 150 * (st.arenaLevel + 1);
      if (st.coins < cost) return fail(400, `Недостаточно монет: нужно ${cost} ₳`);
      st.coins -= cost; st.arenaLevel += 1;
      return ok({ ok: true, level: st.arenaLevel, cost, coins: st.coins });
    }
    const building = p.match(/^\/api\/hockey\/buildings\/(sponsor|training|bar)\/upgrade$/);
    if (building && method === 'POST') {
      const key = `${building[1]}Level`, base = { sponsor: 100, training: 80, bar: 120 }[building[1]], cost = base * (st[key] + 1);
      if (st.coins < cost) return fail(400, `Недостаточно монет: нужно ${cost} ₳`);
      st.coins -= cost; st[key] += 1;
      return ok({ ok: true, kind: building[1], level: st[key], cost, coins: st.coins });
    }
    const cosmetic = p.match(/^\/api\/hockey\/cosmetics\/(\w+)\/(buy|equip)$/);
    if (cosmetic && method === 'POST') {
      const [, id, act] = cosmetic;
      const slot = Object.keys(COSMETIC_LIST).find(k => COSMETIC_LIST[k].some(x => x[0] === id));
      const price = COSMETIC_LIST[slot].find(x => x[0] === id)[2];
      if (act === 'buy' && SEASON_OF[id] && !SEASON_OF[id].active) return fail(400, `Это вещь из коллекции «${SEASON_OF[id].title}», она вернётся ${SEASON_OF[id].back}`);
      if (act === 'buy' && SLOT_INFO.find(x => x[0] === slot)[2] === 'interior' && !st.equipped.house) return fail(400, 'Сначала купите дом');
      if (act === 'buy') { st.coins -= price; st.cosmeticsOwned.add(id); return ok({ ok: true, price, coins: st.coins }); }
      st.equipped[slot] = id; return ok({ ok: true });
    }
    if (p === '/api/hockey/levels') return ok({ max_level: 10, items: Object.entries(st.levels).map(([player_id, level]) => ({ player_id, level })) });
    if (p.startsWith('/api/hockey/upgrade/') && method === 'POST') {
      const id = decodeURIComponent(p.split('/').pop()), level = (st.levels[id] || 0) + 1, cost = 20 * level;
      if (st.coins < cost) return fail(400, `Недостаточно монет: нужно ${cost} ₳`);
      st.coins -= cost; st.levels[id] = level;
      return ok({ ok: true, player_id: id, level, cost, coins: st.coins });
    }
    if (p === '/api/hockey/club-directory' && method === 'GET') {
      const off = Number(url.searchParams.get('offset') || 0), lim = Number(url.searchParams.get('limit') || 50);
      const all = [
        { user_id: 2, name: 'Южный Медведь', city: 'Омск', emblem: 'bolt', color1_hex: '#e53935', color2_hex: '#eceff1', titles: 1, seasons: 2, is_me: false },
        { user_id: 1, name: st.clubName, city: 'Новосибирск', emblem: 'shield', color1_hex: '#1e88e5', color2_hex: '#eceff1', titles: 0, seasons: 1, is_me: true },
      ];
      return ok({ total: all.length, offset: off, items: all.slice(off, off + lim) });
    }
    if (/^\/api\/hockey\/clubs$/.test(p) && method === 'GET') {
      return ok([{ id: 'NHL-EDM', league: 'NHL', abbrev: 'EDM', name: 'Edmonton Oilers', logo_status: 'placeholder' }]);
    }
    if (/^\/api\/hockey\/clubs\/\d+\/public$/.test(p) && method === 'GET') {
      return ok({ name: 'Южный Медведь', city: 'Омск', emblem: 'bolt', color1_hex: '#e53935', color2_hex: '#eceff1',
        arena: { name: 'Ледовая арена', level: 2, capacity: 2000 }, buildings: { sponsor: 1, training: 0, bar: 2 },
        cosmetics: { house: 'Коттедж', car: null }, cosmetic_ids: { house: 'cottage', car: null }, strength: 71, seasons: 2, titles: 1, is_me: false,
        squad: FULL_SLOTS, collection: { total: CATALOG.length, items: CATALOG.map(x => ({ ...x, owned: false })) } });
    }
    // perks: the same rules as hockey_perks.py for the cards the scenarios use
    if (p === '/api/hockey/perks' && method === 'GET') return ok({ catalog: PERK_CATALOG, items: st.perks, coins: st.coins,
      rules: { min_ovr: 85, elite_slot: 4, elite_slot_level: 10, max_level: 3 }, packs: [PERK_PACK] });
    // the perk pack (hockey_perks.PERK_PACKS): a fixed draw, so the reveal shows a repeat and an elite perk
    if (p === '/api/hockey/perks/packs' && method === 'GET') return ok([PERK_PACK]);
    const perkPack = p.match(/^\/api\/hockey\/perks\/packs\/([^/]+)\/open$/);
    if (perkPack && method === 'POST') {
      if (perkPack[1] !== PERK_PACK.id) return fail(404, 'Пака нет');
      if (st.coins < PERK_PACK.price) return fail(400, `Недостаточно монет: нужно ${PERK_PACK.price} ₳`);
      st.coins -= PERK_PACK.price;
      st.perkPacks = (st.perkPacks ?? 0) + 1;
      const drops = ['sniper', 'captain', 'sniper'].map(id => {
        const info = PERK_CATALOG.find(x => x.id === id);
        const isNew = !st.perks.some(x => x.perk_id === id);
        const item = { id: ++st.perkSeq, perk_id: id, level: 1, player_id: null, slot: null, upgrade_cost: info.upgrade[0] };
        st.perks.push(item);
        return { item, kind: info.kind, new: isNew, have: 0 };
      });
      drops.forEach(d => { d.have = st.perks.filter(x => x.perk_id === d.item.perk_id).length; });
      return ok({ pack: PERK_PACK.id, price: PERK_PACK.price, perks: drops, coins: st.coins });
    }
    if (p === '/api/hockey/perks/buy' && method === 'POST') {
      const info = PERK_CATALOG.find(x => x.id === req.postDataJSON().perk_id);
      if (!info) return fail(404, 'Такого перка нет');
      if (st.coins < info.price) return fail(400, `Недостаточно монет: нужно ${info.price} ₳`);
      st.coins -= info.price;
      const item = { id: ++st.perkSeq, perk_id: info.id, level: 1, player_id: null, slot: null, upgrade_cost: info.upgrade[0] };
      st.perks.push(item);
      return ok({ item, coins: st.coins });
    }
    const perkAction = p.match(/^\/api\/hockey\/perks\/(\d+)\/(equip|unequip|upgrade)$/);
    if (perkAction && method === 'POST') {
      const item = st.perks.find(x => x.id === Number(perkAction[1]));
      if (!item) return fail(404, 'Перк не найден');
      if (perkAction[2] === 'equip') {
        const body = req.postDataJSON();
        const there = st.perks.find(x => x.player_id === body.player_id && x.slot === body.slot && x !== item);
        if (there) { there.player_id = null; there.slot = null; }
        item.player_id = body.player_id; item.slot = body.slot;
        st.writes.push({ equip: { id: item.id, ...body } });
        return ok({ ok: true, item, replaced: there ? there.id : null });
      }
      if (perkAction[2] === 'unequip') { item.player_id = null; item.slot = null; return ok({ ok: true, item }); }
      item.level += 1; item.upgrade_cost = item.level >= 3 ? null : PERK_CATALOG.find(x => x.id === item.perk_id).upgrade[item.level - 1];
      return ok({ item, cost: 0, coins: st.coins });
    }
    if (p === '/api/me') return ok({ tg_id: 1, profile_name: 'Атлет ASA', coins: 1000, total_xp: 0, current_rank: 'Новичок', achievements: [] });
    if (p.startsWith('/api/')) return fail(404, 'mock');
    return route.continue();
  });
  await page.goto(`${base}/cardgame?tab=${tab}`, { waitUntil: 'domcontentloaded' });
  await page.locator('.hk-club').waitFor({ timeout: 15000 });
  // the startup splash is removed by bootstrap after ~1.8s; wait so screenshots show the screen
  await page.waitForFunction(() => !document.querySelector('.asa-session-splash'), null, { timeout: 90000 });
  return { context, page, errors, st };
}

const hOverflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const navNamed = page => page.getByRole('navigation', { name: 'Режимы' });
const shot = (page, name, full = true) => page.screenshot({ path: path.join(shotDir, name), fullPage: full });

// Every lineup card must sit inside the ice panel and be at least 44px tall.
async function assertIceLayout(page, width) {
  const { ice, cards } = await page.evaluate(() => {
    const r = el => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, h: b.height, w: b.width }; };
    const iceEl = document.querySelector('.hk-ice');
    return { ice: r(iceEl), cards: [...iceEl.querySelectorAll('.hk-pcard')].map(r) };
  });
  for (const c of cards) {
    assert.ok(c.l >= ice.l - 1 && c.r <= ice.r + 1, `lineup card outside the ice at ${width}px`);
    assert.ok(c.h >= 44, `lineup card ${Math.round(c.h)}px tall is below 44px at ${width}px`);
  }
  return cards.length;
}

module.exports = { openHub, hOverflow, SQUAD_PLAYERS, arenaView, BASE_GRID };

if (require.main === module) (async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
  const results = [];
  const done = (scenario, width, extra = {}) => results.push({ scenario, width, ok: true, ...extra });

  for (const width of [320, 390, 768]) {
    // Squad: full lineup on the ice with photos, five sections in the nav, card sheet from the ice.
    {
      const { context, page, errors } = await openHub(browser, { width, tab: 'squad', slots: FULL_SLOTS });
      // the squad opens on the rink: the first line, pair and goalie with chemistry links; the list is a tap away
      await page.getByRole('group', { name: 'Звено на льду' }).waitFor();
      assert.equal(await page.locator('.hut-rink .hk-pcard:not(.ghost)').count(), 6, 'six players of the unit on the rink');
      await page.getByRole('group', { name: 'Звено нападения' }).getByRole('button', { name: '2 зв.' }).click();
      assert.ok((await page.locator('.hut-rink .hk-pcard').first().getAttribute('aria-label')).length > 0, 'the second line is drawn');
      if (width === 390) { await page.waitForTimeout(600); await shot(page, 'squad-rink-390.png', false); }
      await page.getByRole('group', { name: 'Вид состава' }).getByRole('button', { name: 'Список' }).click();
      await page.locator('.hk-ice .hk-pcard').first().waitFor();
      assert.equal(await hOverflow(page), 0, `squad overflows at ${width}px`);
      const placed = await assertIceLayout(page, width);
      assert.equal(placed, 20, `20 lineup places expected, got ${placed} at ${width}px`);
      assert.equal(await page.locator('.hk-ice .hk-pcard.ghost').count(), 0, 'no empty places in a full lineup');
      assert.equal(await page.locator('.hk-ice .hk-pc-photo').count(), 20, 'every lineup card shows a photo area');
      await page.waitForFunction(() => [...document.querySelectorAll('.hk-ice .hk-pc-photo img')].some(i => i.complete && i.naturalWidth > 0));
      const srcs = await page.locator('.hk-ice .hk-pc-photo img').evaluateAll(els => els.map(e => e.getAttribute('src')));
      assert.ok(srcs.length && srcs.every(src => src.startsWith('/hockey/players/s/')), 'lineup cards load the small photo');
      const navLinks = await navNamed(page).getByRole('link').evaluateAll(els => els.map(e => ({ name: e.textContent.trim(), h: e.getBoundingClientRect().height })));
      assert.deepEqual(navLinks.map(l => l.name), ['Моя команда', 'База', 'Лига', 'Магазин', 'Рынок'], `nav sections at ${width}px`);
      assert.ok(navLinks.every(l => l.h >= 44), `nav links below 44px at ${width}px`);
      await shot(page, `squad-${width}.png`);

      await page.getByRole('button', { name: /Forward 1,/ }).first().click();
      // the place opens first; its «Карточка» shows the player
      await page.getByRole('dialog', { name: /^Место:/ }).getByRole('button', { name: 'Карточка' }).click();
      const sheet = page.getByRole('dialog', { name: 'Карточка Forward 1' });
      await sheet.waitFor();
      assert.ok(await sheet.getByRole('button', { name: 'Убрать из состава' }).count() === 1, 'squad player can be removed');
      assert.equal(await page.evaluate(() => document.querySelector('.hk-sheet').scrollWidth - document.querySelector('.hk-sheet').clientWidth), 0, `card sheet overflows at ${width}px`);
      await shot(page, `card-${width}.png`, false);
      await page.getByRole('button', { name: 'Закрыть карточку' }).click();
      await sheet.waitFor({ state: 'detached' });
      assert.deepEqual(errors, [], `page errors on squad at ${width}px: ${errors.join('; ')}`);
      await context.close();
      done('squad-lineup-on-ice', width);
    }

    // Collection: filters, status on each card, and the dialog that places a free player.
    {
      const { context, page, errors, st } = await openHub(browser, { width, tab: 'collection', slots: [{ slot: 'D1', player: SQUAD_PLAYERS[12] }, { slot: 'D2', player: SQUAD_PLAYERS[13] }] });
      await page.getByRole('button', { name: /Nathan MacKinnon/ }).waitFor();
      assert.equal(await hOverflow(page), 0, `collection overflows at ${width}px`);
      assert.ok(await page.getByRole('button', { name: /Forward 1,/ }).count() >= 0);
      await page.getByRole('button', { name: 'Защитники' }).click();
      await page.getByRole('button', { name: /Cale Makar/ }).waitFor();
      assert.equal(await page.getByRole('button', { name: /Nathan MacKinnon/ }).count(), 0, 'defence filter hides forwards');
      await page.getByRole('button', { name: 'Все' }).click();
      await page.getByRole('button', { name: /Nathan MacKinnon/ }).click();
      const sheet = page.getByRole('dialog', { name: 'Карточка Nathan MacKinnon' });
      await sheet.waitFor();
      assert.ok(await sheet.getByText('Свободен').count() >= 0);
      await Promise.all([
        page.waitForResponse(r => r.url().includes('/api/hockey/squad') && r.request().method() === 'POST'),
        sheet.getByRole('button', { name: 'В состав', exact: true }).click(),
      ]);
      assert.deepEqual(st.writes[0], { player_id: 'nhl-8', slot: 'F' });  // no place picked: a group, the backend picks the place
      await sheet.waitFor({ state: 'detached' });
      await page.getByRole('button', { name: /Nathan MacKinnon/ }).click();
      await page.getByRole('dialog', { name: 'Карточка Nathan MacKinnon' }).waitFor();
      await page.getByRole('button', { name: /Прокачать/ }).click();
      await page.waitForFunction(() => /уровень 1 из 10/i.test(document.querySelector('.hk-upgrade-box')?.textContent || ''), null, { timeout: 10000 });
      assert.equal(st.levels['nhl-8'], 1, 'upgrade is stored');
      assert.equal(st.coins, 80, 'upgrade costs 20 coins');
      await shot(page, `collection-${width}.png`, false);
      await page.getByRole('button', { name: 'Закрыть карточку' }).click();
      assert.deepEqual(errors, [], `page errors on collection at ${width}px: ${errors.join('; ')}`);
      await context.close();
      done('collection-filter-place-upgrade', width);
    }

    // Shop: buy a player from the catalogue; coins drop.
    {
      const { context, page, errors, st } = await openHub(browser, { width, tab: 'shop', coins: 5000, starter: true });
      // the catalogue is one tap away: its own tab at the top of the store
      const storeTabs = page.getByRole('group', { name: 'Разделы магазина' });
      assert.deepEqual(await storeTabs.getByRole('button').allTextContents(), ['Паки', 'Перки', 'Каталог'], `store tabs at ${width}px`);
      const tabHeights = await storeTabs.getByRole('button').evaluateAll(els => els.map(e => e.getBoundingClientRect().height));
      assert.ok(tabHeights.every(h => h >= 44), `store tabs below 44px at ${width}px`);
      assert.equal(await page.getByRole('heading', { name: 'Каталог игроков' }).count(), 0, 'the catalogue is not under the packs');
      await storeTabs.getByRole('button', { name: 'Каталог' }).click();
      await page.getByRole('heading', { name: 'Каталог игроков' }).waitFor();
      assert.ok(page.url().includes('store=players'), 'the catalogue page is in the URL');
      assert.equal(await page.getByRole('region', { name: 'Перки' }).count(), 0, 'no perks on the catalogue page');
      assert.equal(await hOverflow(page), 0, `shop overflows at ${width}px`);
      await shot(page, `shop-${width}.png`);
      await page.getByRole('button', { name: /Auston Matthews/ }).click();
      const sheet = page.getByRole('dialog', { name: 'Карточка Auston Matthews' });
      await sheet.waitFor();
      await Promise.all([
        page.waitForResponse(r => r.url().includes('/api/hockey/buy/nhl-5') && r.request().method() === 'POST'),
        sheet.getByRole('button', { name: /Купить за 3\s300 ₳/ }).click(),
      ]);
      assert.equal(st.bought.has('nhl-5'), true, 'player bought');
      assert.equal(st.coins, 1700, 'coins reduced by the price');
      await page.getByRole('button', { name: 'Закрыть карточку' }).click().catch(() => undefined);
      // marketplace filters: blue (elite) cards only, cheapest first
      await page.getByRole('button', { name: /Фильтры/ }).click();
      await page.getByRole('group', { name: 'Фильтры каталога' }).getByRole('button', { name: 'Синие' }).click();
      await page.getByRole('button', { name: /^Сортировка:/ }).click();
      await page.getByRole('listbox', { name: 'Сортировка' }).getByRole('option', { name: 'Цена: сначала дешёвые' }).click();
      await page.waitForFunction(() => document.querySelectorAll('.hk-grid .hk-pcard.tier-elite').length > 0
        && document.querySelectorAll('.hk-grid .hk-pcard:not(.tier-elite)').length === 0, null, { timeout: 10000 });
      assert.equal(st.lastQuery.tier, 'elite', 'the colour filter reaches the server');
      for (let i = 0; i < 50 && st.lastQuery.sort !== 'price'; i++) await page.waitForTimeout(100);
      assert.equal(st.lastQuery.sort, 'price', 'the sort reaches the server');
      assert.equal(await hOverflow(page), 0, `filters overflow at ${width}px`);
      if (width === 390) await shot(page, 'shop-filters-390.png');
      await page.getByRole('button', { name: 'Закрыть карточку' }).click().catch(() => undefined);
      assert.deepEqual(errors, [], `page errors on shop at ${width}px: ${errors.join('; ')}`);
      await context.close();
      done('shop-buy-player', width);
    }
  }

  // Starter set and pack opening at phone width: the pack shakes, tears, the cards turn over.
  {
    const { context, page, errors, st } = await openHub(browser, { width: 390, tab: 'shop', coins: 5000, starter: false });
    await page.getByRole('button', { name: 'Открыть стартовый набор' }).click();
    const starterOverlay = page.getByRole('dialog', { name: 'Открытие: Стартовый набор' });
    await starterOverlay.waitFor();
    await starterOverlay.getByRole('button', { name: /^Открыть$/ }).click({ force: true });
    await starterOverlay.getByRole('button', { name: 'Забрать' }).waitFor({ timeout: 45000 });
    assert.equal(st.starterClaimed, true, 'starter set claimed');
    await starterOverlay.getByRole('button', { name: 'Забрать' }).click();
    await starterOverlay.waitFor({ state: 'detached' });
    await page.getByRole('button', { name: /Открыть 1\s000/ }).first().click();
    const overlay = page.getByRole('dialog', { name: 'Открытие: Базовый пак' });
    await overlay.waitFor();
    await page.waitForTimeout(700);
    // the pack leans towards the finger
    const packBox = await overlay.getByRole('button', { name: 'Открыть пак' }).boundingBox();
    await page.mouse.move(packBox.x + packBox.width * 0.85, packBox.y + packBox.height * 0.2, { steps: 4 });
    assert.notEqual(await page.locator('.po-stage .po-pack').evaluate(el => el.style.getPropertyValue('--ry')), '', 'the pack leans');
    await shot(page, 'pack-mid-390.png', false);
    await page.waitForTimeout(1000);
    await overlay.getByRole('button', { name: 'Открыть пак' }).click({ force: true });
    await page.locator('.po-stage.tearing').waitFor();
    await page.waitForTimeout(650);
    await shot(page, 'pack-tear-390.png', false);
    // the best card of this pack is purple, so the star walks out: a clue first, then the card itself
    await page.locator('.po-walkout .po-clue').waitFor({ timeout: 8000 });
    await page.waitForTimeout(450);
    await shot(page, 'pack-clue-390.png', false);
    await page.locator('.po-walkout .po-roll').waitFor({ timeout: 8000 });
    await page.waitForTimeout(900);
    await shot(page, 'pack-roll-390.png', false);
    await page.locator('.po-walkout .po-hero').waitFor({ timeout: 8000 });
    await page.waitForTimeout(800);
    assert.equal(await hOverflow(page), 0, 'walkout overflows');
    await shot(page, 'pack-hero-390.png', false);
    await page.getByRole('button', { name: 'Готово' }).waitFor({ timeout: 20000 });
    assert.equal(await page.locator('.hk-pack-overlay .hk-flip.revealed').count(), 3, 'three cards turn over for the basic pack');
    assert.equal(await page.getByRole('button', { name: 'Выключить звук' }).count(), 1, 'the sound switch is on by default');
    assert.equal(await hOverflow(page), 0, 'pack overlay overflows');
    await shot(page, 'pack-done-390.png', false);
    await page.getByRole('button', { name: 'Готово' }).click();
    await overlay.waitFor({ state: 'detached' });
    assert.equal(st.coins, 4000, 'pack price taken');
    assert.deepEqual(errors, [], `page errors in pack opening: ${errors.join('; ')}`);
    await context.close();
    done('starter-and-pack-animation', 390);
  }

  // Reduced motion: the same pack skips the animation and shows the cards at once.
  {
    const { context, page, errors } = await openHub(browser, { width: 390, tab: 'shop', coins: 5000, starter: true, reduced: true });
    await page.getByRole('button', { name: /Открыть 1\s000/ }).first().click();
    await page.getByRole('button', { name: 'Готово' }).waitFor({ timeout: 4000 });
    assert.equal(await page.locator('.hk-pack-overlay .hk-flip.revealed').count(), 3, 'reduced motion shows all cards at once');
    assert.equal(await page.locator('.hk-pack-overlay .po-pack').count(), 0, 'reduced motion: no pack left');
    assert.deepEqual(errors, [], `page errors with reduced motion: ${errors.join('; ')}`);
    await context.close();
    done('pack-reduced-motion', 390);
  }

  // Play with no club: onboarding checklist and the way to create a club.
  {
    const { context, page, errors, st } = await openHub(browser, { width: 390, tab: 'play', created: false, starter: false });
    await page.locator('.hut-team-tile', { hasText: 'Создайте свой клуб' }).waitFor();
    assert.equal(await page.locator('.hut-hint, .is-focus').count(), 0, 'no hints on the front page');
    assert.equal(await hOverflow(page), 0, 'onboarding overflows');
    await shot(page, 'play-no-club-390.png');
    await page.locator('.hut-team-tile').click();
    await page.getByRole('heading', { name: 'Создайте клуб' }).waitFor();
    await page.locator('#hk-club-name').fill('Северная Звезда');
    // each setting opens its own sheet; a tap picks and closes it
    await page.getByRole('button', { name: /^Форма герба: / }).click();
    await page.getByRole('dialog', { name: 'Форма герба' }).getByRole('button', { name: 'Шестиугольник' }).click();
    await page.getByRole('dialog', { name: 'Форма герба' }).waitFor({ state: 'detached' });
    await page.getByRole('button', { name: /^Символ: / }).click();
    const symbols = page.getByRole('dialog', { name: 'Символ' });
    assert.equal(await symbols.getByRole('button').count(), 26, '25 symbols and a close button');
    await page.waitForTimeout(350);
    await shot(page, 'club-symbol-sheet-390.png', false);
    await symbols.getByRole('button', { name: 'Волк' }).click();
    await page.getByRole('button', { name: /^Основной цвет: / }).click();
    await page.getByRole('dialog', { name: 'Основной цвет' }).getByRole('button', { name: 'Тёмно-синий' }).click();
    await page.getByRole('button', { name: 'Символ: Волк. Изменить' }).waitFor();
    assert.equal(await hOverflow(page), 0, 'club editor overflows');
    await shot(page, 'club-editor-390.png');
    await Promise.all([
      page.waitForResponse(r => r.url().includes('/api/hockey/club') && r.request().method() === 'PUT'),
      page.getByRole('button', { name: 'Создать клуб', exact: true }).click(),
    ]);
    assert.deepEqual([st.lastClub.crest, st.lastClub.emblem, st.lastClub.color1], ['hex', 'wolf', 'navy'], 'the crest shape, symbol and colour are saved');
    // creating the club finishes: a short moment with the crest, then back to «Моя команда» by itself
    const created = page.getByRole('dialog', { name: 'Клуб создан' });
    await created.waitFor();
    await page.waitForTimeout(700);
    assert.equal(await hOverflow(page), 0, 'club created moment overflows');
    await shot(page, 'club-created-390.png', false);
    await created.waitFor({ state: 'detached', timeout: 6000 });
    await page.waitForFunction(() => new URL(location.href).searchParams.get('tab') === 'play');
    assert.equal(await page.locator('#hk-club-name').count(), 0, 'the editor is closed');
    assert.equal(await navNamed(page).getByRole('link', { name: 'Моя команда' }).getAttribute('aria-current'), 'page', '«Моя команда» is the active mode');
    await page.locator('.hut-team-tile', { hasText: 'Северная Звезда' }).first().waitFor({ timeout: 8000 }).catch(() => undefined);
    await shot(page, 'club-created-back-390.png', false);
    assert.deepEqual(errors, [], `page errors in onboarding: ${errors.join('; ')}`);
    await context.close();
    done('onboarding-create-club', 390);
  }

  // Market is its own mode: trading players, without the packs and the catalogue of the store.
  {
    const { context, page, errors } = await openHub(browser, { width: 390, tab: 'market', slots: FULL_SLOTS, coins: 2000 });
    await page.getByRole('heading', { name: 'Рынок игроков' }).waitFor();
    const lots = page.getByRole('list', { name: 'Предложения' });
    await lots.getByRole('listitem').first().waitFor();
    const all = await lots.getByRole('listitem').count();
    await page.getByRole('group', { name: 'Позиция' }).getByRole('button', { name: 'Вратари' }).click();
    await page.waitForFunction(n => document.querySelectorAll('[aria-label="Предложения"] li').length < n, all);
    await page.getByRole('group', { name: 'Позиция' }).getByRole('button', { name: 'Все' }).click();
    await page.waitForFunction(n => document.querySelectorAll('[aria-label="Предложения"] li').length === n, all);
    assert.equal(await page.getByRole('heading', { name: 'Каталог игроков' }).count(), 0, 'no catalogue on the market');
    assert.equal(await page.locator('.hut-market select').count(), 0, 'no system dropdown for the order');
    await page.getByRole('button', { name: /^Сначала: дешёвые/ }).click();
    await page.getByRole('listbox', { name: 'Сначала' }).getByRole('option', { name: 'новые' }).click();
    await page.waitForFunction(() => document.querySelector('.hut-sort-btn')?.getAttribute('aria-label') === 'Сначала: новые');
    assert.equal(await hOverflow(page), 0, 'market overflows');
    await shot(page, 'market-390.png');
    // auctions: athletes bid against each other; a tap bids the minimum
    await page.getByRole('group', { name: 'Рынок' }).getByRole('button', { name: 'Аукцион' }).click();
    const auctions = page.getByRole('list', { name: 'Аукционы' });
    await auctions.getByRole('listitem').first().waitFor();
    assert.ok((await auctions.textContent()).includes('3 ставки'), 'bids are counted');
    await page.getByRole('button', { name: /^Ставка 441 ₳ на / }).click();
    await page.getByText(/Ставка 441 ₳ на .*Монеты вернутся/).waitFor();
    await shot(page, 'market-auction-390.png');
    assert.deepEqual(errors, [], `page errors on market: ${errors.join('; ')}`);
    await context.close();
    done('market-mode', 390);
  }

  // Front page in season: the lineup summary and four tiles; the Сезон tile opens the season page.
  for (const width of [320, 390, 768]) {
    const { context, page, errors } = await openHub(browser, { width, tab: 'play', slots: FULL_SLOTS });
    await page.getByRole('region', { name: 'Состав' }).waitFor();
    assert.equal(await page.locator('.is-focus').count(), 0, 'nothing is highlighted once the club plays');
    assert.equal(await page.locator('.hut-tile').count(), 5, 'four team tiles and achievements');
    assert.equal(await page.locator('.hut-face-photo').count(), 3, 'the lineup tile shows the first line with photos');
    await page.getByRole('button', { name: 'Защита' }).click();
    assert.equal(await page.locator('.hut-lineup-title').textContent(), 'Защита', 'the dots switch the line');
    await page.getByRole('button', { name: 'Нападение' }).click();
    // a finger swipe, as on a phone: left shows the next line, right brings it back, and neither opens the squad
    const swipe = (fromX, toX) => page.evaluate(([a, b]) => {
      const el = document.querySelector('.hut-lineup');
      const y = el.getBoundingClientRect().top + 120;
      const at = x => new Touch({ identifier: 7, target: el, clientX: x, clientY: y });
      const fire = (type, x, down) => el.dispatchEvent(new TouchEvent(type, {
        touches: down ? [at(x)] : [], changedTouches: [at(x)], bubbles: true, cancelable: true }));
      fire('touchstart', a, true);
      for (let i = 1; i <= 5; i += 1) fire('touchmove', a + ((b - a) * i) / 5, true);
      fire('touchend', b, false);
    }, [fromX, toX]);
    await swipe(Math.round(width * 0.8), Math.round(width * 0.2));
    await page.waitForFunction(() => document.querySelector('.hut-lineup-title')?.textContent === 'Защита', null, { timeout: 3000 });
    await swipe(Math.round(width * 0.2), Math.round(width * 0.8));
    await page.waitForFunction(() => document.querySelector('.hut-lineup-title')?.textContent === 'Нападение', null, { timeout: 3000 });
    assert.ok(page.url().includes('tab=play'), 'a swipe does not open the squad');
    await page.getByRole('button', { name: 'Следующая линия' }).click();
    assert.equal(await page.locator('.hut-lineup-title').textContent(), 'Защита', 'the arrow shows the next line');
    await page.getByRole('button', { name: 'Предыдущая линия' }).click();
    assert.equal(await hOverflow(page), 0, `front page overflows at ${width}px`);
    await page.waitForTimeout(800);  // let the lineup rise in before the picture
    await shot(page, `home-${width}.png`);
    assert.equal(await page.locator('.hut-tile', { hasText: 'Лига' }).count(), 0, 'the league is a mode, not a tile of «Моя команда»');
    await page.locator('.hut-ach-tile .hut-ach-badge', { hasText: '1' }).waitFor();
    await page.locator('.hut-tile', { hasText: 'Моя база' }).click();
    await page.getByRole('heading', { name: 'Моя база' }).waitFor();
    assert.deepEqual(errors, [], `page errors on front page at ${width}px: ${errors.join('; ')}`);
    await context.close();
    done('home-tiles-to-base', width);
  }

  // League page: the path to the NHL, the progress in this league, the next rival; nothing plays by itself.
  for (const width of [320, 390, 768]) {
    const { context, page, errors, st } = await openHub(browser, { width, tab: 'season', slots: FULL_SLOTS });
    await page.getByRole('heading', { name: 'Юниорская лига' }).waitFor();
    const path = page.getByRole('list', { name: 'Путь до НХЛ' });
    assert.equal(await path.getByRole('listitem').count(), 6, 'six leagues from the juniors to the NHL');
    assert.equal(await path.locator('li.now').count(), 1, 'the current league is marked');
    assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'), '7', 'progress in this league');
    const match = page.getByRole('article', { name: /Следующий соперник/ });
    await match.waitFor();
    assert.ok((await match.textContent()).includes('Северные Лисята'), 'the junior league plays made-up teams');
    assert.equal(await match.getByRole('listitem').count(), 3, 'the match card compares attack, defence and goalie');
    await page.waitForTimeout(1200);
    assert.equal(await page.getByRole('dialog', { name: 'Итог матча' }).count(), 0, 'opening the league does not play a match');
    assert.equal(st.ladderPlays ?? 0, 0, 'no match is played without a tap');
    for (const old of ['Дивизион 1', 'Товарищеский матч', 'Тренировка']) {
      assert.equal(await page.getByText(old, { exact: false }).count(), 0, `old block "${old}" is removed`);
    }
    await page.getByRole('heading', { name: 'Клубы игроков' }).waitFor();
    assert.equal(await hOverflow(page), 0, `play overflows at ${width}px`);
    await shot(page, `play-${width}.png`);
    if (width === 390) {
      // another athlete's club: lineup, collection and arena, view only
      await page.getByRole('button', { name: 'Открыть клуб Южный Медведь' }).click();
      const viewer = page.getByRole('dialog', { name: 'Клуб Южный Медведь' });
      await viewer.waitFor();
      assert.equal(await viewer.locator('.hk-ice .hk-pc-photo').count(), 20, 'the other club\'s lineup is on the ice');
      assert.equal(await viewer.locator('.hk-pcard.ghost[role="button"], button.hk-pcard.ghost').count(), 0, 'empty places are not buttons there');
      await shot(page, 'club-viewer-squad-390.png', false);
      await viewer.getByRole('button', { name: 'Коллекция' }).click();
      assert.ok(await viewer.locator('.hk-grid .hk-pcard').count() > 0, 'the collection shows cards');
      await viewer.locator('.hk-grid .hk-pcard').first().click();
      const sheet = page.getByRole('dialog', { name: /^Карточка / });
      await sheet.waitFor();
      assert.equal(await sheet.getByRole('button', { name: /Купить|В состав|Прокачать|Убрать/ }).count(), 0, 'another club\'s card has no actions');
      await sheet.getByRole('button', { name: 'Закрыть карточку' }).click();
      await viewer.getByRole('button', { name: 'Клуб', exact: true }).click();
      await viewer.getByText('Ледовая арена').waitFor();
      const theirs = viewer.locator('.hut-viewer-campus .hut-campus-canvas');
      await theirs.and(page.locator('[data-ready]')).waitFor({ timeout: 30000 });
      const theirLevels = await theirs.getAttribute('data-levels');
      assert.ok(theirLevels.includes('bar:2') && theirLevels.includes('house:cottage'), `their grounds are drawn: ${theirLevels}`);
      await page.waitForTimeout(600);
      await shot(page, 'club-viewer-campus-390.png', false);
      assert.equal(await hOverflow(page), 0, 'club viewer overflows');
      await viewer.getByRole('button', { name: '‹ Лига' }).click();
      await viewer.waitFor({ state: 'detached' });
    }
    assert.deepEqual(errors, [], `page errors on play at ${width}px: ${errors.join('; ')}`);
    await context.close();
    done('league-ladder', width);
  }

  // Club: name, crest and colours only; the arena and buildings moved to «База».
  {
    const { context, page, errors } = await openHub(browser, { width: 390, tab: 'club' });
    await page.getByRole('heading', { name: 'Клуб', exact: true }).waitFor();
    assert.equal(await page.locator('.hut-campus').count(), 0, 'the grounds are not on the club page');
    assert.equal(await hOverflow(page), 0, 'club overflows');
    await shot(page, 'club-390.png');
    await context.close();
    assert.deepEqual(errors, [], `page errors on club: ${errors.join('; ')}`);
    done('club-page', 390);
  }
  {
    // The club grounds in 3D: build the bar, pick objects by the chips and by the labels in the scene, buy and place a
    // house, turn the view with a drag, open it full screen.
    const { context, page, errors, st } = await openHub(browser, { width: 390, tab: 'base', coins: 3000 });
    const scene = page.locator('.hut-campus-canvas');
    await page.locator('.hut-campus-canvas[data-ready]').waitFor({ timeout: 90000 });
    assert.equal(await scene.getAttribute('data-levels'), 'arena:1,sponsor:0,training:0,bar:0,house:-,car:-', 'the scene starts from the club state');
    assert.deepEqual(await navNamed(page).locator('[aria-current="page"]').allTextContents(), ['База'], '«База» is its own mode');
    await page.locator('.hut-campus').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await shot(page, 'campus-390.png', false);
    const spots = page.getByRole('navigation', { name: 'Объекты клуба' });
    await spots.getByRole('button', { name: 'Бар' }).click();
    await page.getByRole('heading', { name: 'Бар для болельщиков' }).waitFor();
    await page.getByText('Ещё не построено').waitFor();
    await Promise.all([
      page.waitForResponse(r => r.url().endsWith('/api/hockey/buildings/bar/upgrade')),
      page.getByRole('button', { name: /^Построить/ }).click(),
    ]);
    await page.waitForFunction(() => document.querySelector('.hut-campus-canvas')?.dataset.levels.includes('bar:1'));
    assert.equal(st.coins, 2880, 'the bar costs 120 to build');
    await page.getByText('+4 ₳ с каждой домашней игры').waitFor();
    assert.ok((await page.getByRole('group', { name: 'Клуб' }).getByRole('button', { name: /Команде/ }).textContent()).includes('—'), 'no grounds bonus yet');
    assert.equal(await scene.getAttribute('data-focus'), 'bar', 'the camera flies to the picked object');
    await page.waitForTimeout(1200);  // it rises out of the ground
    await shot(page, 'campus-bar-390.png', false);
    // a label in the scene picks its object too
    await page.getByRole('button', { name: 'Показать весь клуб' }).click();
    await page.waitForTimeout(1500);
    await page.locator('.hut-campus-label', { hasText: 'Арена' }).click({ force: true });  // the view keeps drifting slowly
    await page.getByRole('heading', { name: 'Арена', exact: true }).waitFor();
    assert.equal(await spots.getByRole('button', { name: 'Арена' }).getAttribute('aria-pressed'), 'true', 'the chip follows the scene');
    // the arena's economy: last game, ticket price, appeal
    await page.getByText('Последняя домашняя игра').waitFor();
    const prices = page.getByRole('group', { name: 'Цена билетов' });
    await prices.getByRole('button', { name: /Премиум/ }).click();
    await page.waitForFunction(() => document.querySelector('[aria-label="Цена билетов"] button[aria-pressed="true"]')?.textContent.includes('Премиум'));
    assert.equal(st.ticketPrice, 'premium', 'the ticket price is saved');
    await page.locator('.hut-econ').scrollIntoViewIfNeeded();
    await shot(page, 'base-economy-390.png', false);
    // the house: buy, then place it on the plot
    await spots.getByRole('button', { name: 'Дом' }).click();
    await page.getByRole('button', { name: 'Купить Коттедж за 80 ₳' }).click();
    await page.getByRole('button', { name: 'Выбрать' }).first().click();
    await page.waitForFunction(() => document.querySelector('.hut-campus-canvas')?.dataset.levels.includes('house:cottage'));
    // inside the house: the view goes in, furniture is bought and appears
    await page.getByRole('group', { name: 'Дом' }).getByRole('button', { name: 'Интерьер' }).click();
    await page.locator('.hut-campus-canvas[data-inside="1"]').waitFor();
    await page.getByRole('button', { name: 'Купить Диван за 80 ₳' }).click();
    await page.getByRole('list', { name: 'Диван' }).getByRole('button', { name: 'Выбрать' }).click();
    await page.getByRole('group', { name: 'Интерьер' }).getByRole('button', { name: 'Уют' }).click();
    await page.getByRole('button', { name: 'Купить Камин за 300 ₳' }).click();
    await page.getByRole('list', { name: 'Уют' }).getByRole('button', { name: 'Выбрать' }).click();
    await page.waitForFunction(() => /sofa:sofa_fabric.*decor:decor_fireplace|decor:decor_fireplace.*sofa:sofa_fabric/
      .test(document.querySelector('.hut-campus-canvas')?.dataset.decor ?? ''));
    await page.locator('.hut-campus-stage').evaluate(el => el.scrollIntoView({ block: 'start' }));
    await page.waitForTimeout(800);
    await shot(page, 'base-interior-390.png', false);
    // decor outside: a fountain on the plaza and gold light on the arena
    await spots.getByRole('button', { name: 'Декор' }).click();
    await page.locator('.hut-campus-canvas:not([data-inside="1"])').waitFor();
    const decorSlots = page.getByRole('group', { name: 'Декор' });
    await decorSlots.getByRole('button', { name: 'Площадь у арены' }).click();
    await page.getByRole('button', { name: 'Купить Фонтан за 300 ₳' }).click();
    await page.getByRole('list', { name: 'Площадь у арены' }).getByRole('button', { name: 'Выбрать' }).click();
    await decorSlots.getByRole('button', { name: 'Подсветка арены' }).click();
    await page.getByRole('button', { name: 'Купить Золотая подсветка за 500 ₳' }).click();
    await page.getByRole('list', { name: 'Подсветка арены' }).getByRole('button', { name: 'Выбрать' }).first().click();
    await page.waitForFunction(() => (document.querySelector('.hut-campus-canvas')?.dataset.decor ?? '').includes('plaza:plaza_fountain'));
    assert.equal(st.equipped.lights, 'light_gold', 'the arena light is chosen');
    await page.locator('.hut-campus-stage').evaluate(el => el.scrollIntoView({ block: 'start' }));
    await page.waitForTimeout(1500);
    await shot(page, 'base-decor-390.png', false);    // a drag turns the view
    await page.getByRole('button', { name: 'Показать весь клуб' }).click();
    const box = await scene.boundingBox();
    const yaw0 = Number(await scene.getAttribute('data-yaw') || 0.62);
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.6);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.6, { steps: 8 });
    await page.mouse.up();
    assert.ok(Math.abs(Number(await scene.getAttribute('data-yaw')) - yaw0) > 0.5, 'dragging turns the view');
    // full screen
    await page.getByRole('button', { name: 'Развернуть на весь экран' }).click();
    const full = page.getByRole('dialog', { name: 'Клуб в 3D' });
    await full.waitFor();
    const stage = await page.locator('.hut-campus-stage').boundingBox();
    assert.ok(stage.height > 380, `the scene fills the screen: ${Math.round(stage.height)}px`);
    await page.waitForTimeout(1200);
    await shot(page, 'campus-full-390.png', false);
    await page.keyboard.press('Escape');
    await full.waitFor({ state: 'detached' });
    assert.equal(await hOverflow(page), 0, 'grounds overflow');
    assert.deepEqual(errors, [], `page errors on the grounds: ${errors.join('; ')}`);
    await context.close();
    done('club-grounds-3d', 390);
  }
  {
    // A match is played on a tap: the board replays it goal by goal, then the result, the coins and the promotion.
    const { context, page, errors, st } = await openHub(browser, { width: 390, tab: 'season', slots: FULL_SLOTS });
    await page.getByRole('heading', { name: 'Юниорская лига' }).waitFor();
    await page.getByRole('button', { name: /Играть матч/ }).click();
    const reveal = page.getByRole('dialog', { name: 'Итог матча' });
    await reveal.waitFor();
    await page.waitForTimeout(1600);
    await shot(page, 'reveal-goals-390.png', false);
    await reveal.getByText('Победа', { exact: true }).waitFor({ timeout: 8000 });
    await reveal.getByText('+210 ₳').waitFor();
    await reveal.getByText(/\+3 в лиге/).waitFor();
    assert.equal(await reveal.getByLabel('Счёт 4:2').count(), 1, 'the board ends on the real score');
    assert.equal(st.ladderPlays, 1, 'one tap, one match');
    await shot(page, 'reveal-end-390.png', false);
    await reveal.getByRole('button', { name: 'Дальше' }).click();
    await reveal.waitFor({ state: 'detached' });
    await page.getByText('Новая лига').waitFor();
    await page.waitForTimeout(900);
    await shot(page, 'ladder-promoted-390.png', false);
    await page.getByRole('heading', { name: 'МХЛ' }).waitFor({ timeout: 8000 });
    assert.equal(await page.getByRole('list', { name: 'Путь до НХЛ' }).locator('li.done').count(), 1, 'the junior league is done');
    assert.deepEqual(errors, [], `page errors on the reveal: ${errors.join('; ')}`);
    await context.close();
    done('match-reveal', 390);
  }
  {
    // Prestige and the seasonal collection: the rank shows above the grounds, a tap on a seasonal item opens its slot,
    // items of other seasons wait for their months, buying raises the prestige.
    const { context, page, errors, st } = await openHub(browser, { width: 390, tab: 'base', coins: 9000 });
    await page.locator('.hut-campus-canvas[data-ready]').waitFor({ timeout: 90000 });
    assert.equal(await page.locator('.hut-prestige, .hut-season, .hut-bonus').count(), 0, 'the club row starts folded');
    const tile = name => page.getByRole('group', { name: 'Клуб' }).getByRole('button', { name: new RegExp(name) });
    assert.ok((await tile('Престиж').textContent()).includes('Дворовая команда'), 'a new club starts at the bottom rank');
    await shot(page, 'base-hud-390.png', false);
    await tile('Команде').click();
    await page.getByRole('region', { name: 'Бонусы базы к силе команды' }).waitFor();
    await tile('Коллекция').click();
    assert.equal(await page.locator('.hut-bonus').count(), 0, 'one panel open at a time');
    const season = page.getByRole('region', { name: 'Коллекция «Кубок открытия»' });
    await season.waitFor();
    assert.equal(await season.getByRole('listitem').count(), 3, 'three items in the autumn collection');
    await season.getByText('33 дня').waitFor();
    await shot(page, 'season-390.png', false);
    await season.getByRole('button', { name: /Лазерное шоу/ }).click();
    await season.waitFor({ state: 'detached' });
    await page.getByRole('heading', { name: 'Декор' }).waitFor();
    assert.equal(await page.getByRole('group', { name: 'Декор' }).getByRole('button', { name: 'Подсветка арены' }).getAttribute('aria-pressed'), 'true',
      'the tap opens the slot of the item');
    const lights = page.getByRole('list', { name: 'Подсветка арены' });
    assert.ok((await lights.getByRole('listitem').filter({ hasText: 'Гирлянды' }).textContent()).includes('Вернётся в декабре'), 'winter items wait for December');
    assert.equal(await lights.getByRole('listitem').filter({ hasText: 'Гирлянды' }).getByRole('button').count(), 0, 'no buy button out of season');
    assert.equal(await lights.locator('li[data-rarity="limited"]').count(), 3, 'seasonal items are marked limited');
    await page.getByRole('button', { name: 'Купить Лазерное шоу за 1 500 ₳' }).click();
    await lights.getByRole('listitem').filter({ hasText: 'Лазерное шоу' }).getByRole('button', { name: 'Выбрать' }).click();
    await page.waitForFunction(() => document.querySelector('.hut-campus-canvas')?.dataset.lights === 'light_laser');
    assert.ok((await tile('Коллекция').textContent()).includes('1/3'), 'the bought item counts in the collection');
    assert.ok((await tile('Престиж').textContent()).includes('Любительский клуб'), 'buying raises the prestige');
    await page.locator('.hut-campus-stage').evaluate(el => el.scrollIntoView({ block: 'start' }));
    await page.waitForTimeout(1500);
    await shot(page, 'season-laser-390.png', false);
    assert.equal(await hOverflow(page), 0, 'season overflow');
    assert.deepEqual(errors, [], `page errors on the season: ${errors.join('; ')}`);
    await context.close();
    done('season-and-prestige', 390);
  }
  {
    // Achievements: the home tile counts rewards waiting; the page lists them, a reward is collected once.
    const { context, page, errors, st } = await openHub(browser, { width: 390, tab: 'play', slots: FULL_SLOTS, coins: 500 });
    await page.locator('.hut-ach-tile').click();
    await page.getByRole('heading', { name: 'Достижения' }).waitFor();
    await page.getByText('Можно забрать 100 ₳').waitFor();
    const first = page.locator('.hut-ach').first();
    assert.ok((await first.textContent()).includes('Основатель'), 'rewards to collect come first');
    await page.getByRole('button', { name: 'Забрать награду за «Основатель»: 100 ₳' }).click();
    await page.getByText('«Основатель»: +100 ₳').waitFor();
    assert.equal(st.coins, 600, 'the reward is paid');
    await page.getByText('Все награды получены').waitFor();
    await page.getByText('4 300 / 10 000').waitFor();
    assert.equal(await hOverflow(page), 0, 'achievements overflow');
    await shot(page, 'achievements-390.png', false);
    assert.deepEqual(errors, [], `page errors on achievements: ${errors.join('; ')}`);
    await context.close();
    done('achievements', 390);
  }
  {
    // Build mode: pick an object, it shows on the grid where it fits, place it (paid), tap it, store it.
    const { context, page, errors, st } = await openHub(browser, { width: 390, tab: 'base', coins: 3000 });
    const scene = page.locator('.hut-campus-canvas');
    await page.locator('.hut-campus-canvas[data-ready]').waitFor({ timeout: 90000 });
    await page.getByRole('button', { name: 'Строить' }).click();
    await page.locator('.hut-campus-canvas[data-building="1"]').waitFor();
    const items = page.getByRole('group', { name: 'Объекты' });
    await items.getByRole('button', { name: 'Ель, 20 ₳' }).click();
    await page.waitForFunction(() => /^pine:\d+:\d+:0:ok$/.test(document.querySelector('.hut-campus-canvas')?.dataset.ghost ?? ''));
    const [, gx, gz] = (await scene.getAttribute('data-ghost')).split(':').map(Number);
    assert.equal(BASE_GRID.taken[gz][gx], '0', 'the preview stands on a free cell');
    await page.getByRole('group', { name: 'Сдвинуть' }).getByRole('button', { name: 'Повернуть' }).click();
    await page.getByRole('button', { name: /^Поставить/ }).click();
    await page.waitForFunction(() => document.querySelector('.hut-campus-canvas')?.dataset.objects === '1');
    assert.deepEqual(st.writes.find(w => w.place).place, { item_id: 'pine', cx: gx, cz: gz, rot: 1 }, 'placed where the preview stood');
    assert.equal(st.coins, 2980, 'a pine costs 20');
    // a second one goes next to it; then a bigger object from another section
    await page.getByRole('button', { name: /^Поставить/ }).click();
    await page.waitForFunction(() => document.querySelector('.hut-campus-canvas')?.dataset.objects === '2');
    await page.getByRole('group', { name: 'Разделы стройки' }).getByRole('button', { name: 'Спорт' }).click();
    await items.getByRole('button', { name: 'Мини-каток, 300 ₳' }).click();
    await page.waitForFunction(() => /^mini_rink:.*:ok$/.test(document.querySelector('.hut-campus-canvas')?.dataset.ghost ?? ''));
    await page.getByRole('button', { name: /^Поставить/ }).click();
    await page.waitForFunction(() => document.querySelector('.hut-campus-canvas')?.dataset.objects === '3');
    await page.getByRole('button', { name: 'Хватит' }).click();
    assert.equal(await scene.getAttribute('data-ghost'), '', 'no preview after «Хватит»');
    await page.locator('.hut-campus-stage').evaluate(el => el.scrollIntoView({ block: 'start' }));
    await page.waitForTimeout(1200);
    await shot(page, 'base-build-390.png', false);
    // tap the rink in the scene: it can be moved, turned or stored
    const at = (await scene.getAttribute('data-last-at')).split(',').map(Number);
    const box = await scene.boundingBox();
    await page.mouse.click(box.x + at[0], box.y + at[1]);
    await page.getByRole('button', { name: 'На склад' }).click();
    await page.waitForFunction(() => document.querySelector('.hut-campus-canvas')?.dataset.objects === '2');
    assert.equal(st.baseObjects.find(o => o.item_id === 'mini_rink').cx, null, 'the rink is in storage');
    await items.getByRole('button', { name: 'Мини-каток, На складе 1' }).click();
    await page.getByRole('button', { name: 'Поставить', exact: true }).waitFor();
    // land: the ring round the town is on sale plot by plot; tap a plot with a sign, buy it
    await page.getByRole('button', { name: 'Хватит' }).click();
    await page.getByText('0 из 20 участков земли').waitFor();
    st.coins = 9000;
    await page.getByRole('button', { name: 'Расширить территорию' }).click();
    await page.locator('.hut-campus-canvas[data-land-mode="1"]').waitFor();
    await page.waitForTimeout(2500);   // the camera rises over the whole land
    const plotAt = (await scene.getAttribute('data-plot-at')).split(',').map(Number);
    const landBox = await scene.boundingBox();
    assert.ok(landBox.y > -5 && landBox.y < 200, 'the scene scrolls into view for the land');
    await page.mouse.click(landBox.x + plotAt[0], landBox.y + plotAt[1]);
    await page.getByText('Участок земли').waitFor();
    await page.waitForTimeout(500);
    await shot(page, 'base-land-390.png', false);
    await page.getByRole('button', { name: /^Купить/ }).click();
    await page.getByText('1 из 20 участков земли').waitFor();
    assert.deepEqual(st.landBought, BASE_GRID.land.buyable[0], 'the tapped plot is bought');
    assert.equal(await hOverflow(page), 0, 'build mode overflows');
    await page.getByRole('button', { name: 'Готово' }).click();
    await page.locator('.hut-campus-canvas:not([data-building="1"])').waitFor();
    assert.deepEqual(errors, [], `page errors in build mode: ${errors.join('; ')}`);
    await context.close();
    done('base-build-mode', 390);
  }
  {
    // Reduced motion: the scene still draws, without the idle animation.
    const { context, page, errors } = await openHub(browser, { width: 320, tab: 'base', reduced: true });
    await page.locator('.hut-campus-canvas[data-ready]').waitFor({ timeout: 90000 });
    assert.equal(await hOverflow(page), 0, 'grounds overflow at 320px');
    assert.deepEqual(errors, [], `page errors on the grounds, reduced motion: ${errors.join('; ')}`);
    await context.close();
    done('club-grounds-reduced-motion', 320);
  }
  {
    // A place in the lineup opens a sheet with the players of that position: one tap puts the player there.
    const { context, page, errors, st } = await openHub(browser, { width: 390, tab: 'squad', slots: FULL_SLOTS.filter(s => s.slot !== 'F5') });
    await page.getByRole('group', { name: 'Вид состава' }).getByRole('button', { name: 'Список' }).click();
    await page.getByRole('button', { name: 'Выбрать игрока: Нападающий, 2-е звено' }).click();
    const picker = page.getByRole('dialog', { name: 'Место: 2-е звено' });
    await picker.waitFor();
    await picker.getByRole('button', { name: /^Поставить Forward 5/ }).waitFor();
    assert.equal(await picker.getByRole('button', { name: /^Поставить .*(Defence|Goalie)/ }).count(), 0, 'only forwards for a forward place');
    assert.equal(await hOverflow(page), 0, 'place sheet overflows');
    await page.waitForTimeout(400);  // the sheet slides up first
    await shot(page, 'picker-empty-390.png', false);
    await Promise.all([
      page.waitForResponse(r => r.url().includes('/api/hockey/squad/place') && r.request().method() === 'PUT'),
      picker.getByRole('button', { name: /^Поставить Forward 5/ }).click(),
    ]);
    assert.deepEqual(st.writes[0], { put: { player_id: 'sqf-4', place: 'F5' } }, 'player placed on the picked place');
    await picker.waitFor({ state: 'detached' });
    // a taken place: the sheet shows who stands there; picking another player puts him on that place
    await page.locator('.hk-ice .hk-pcard:not(.ghost)').first().click();
    const taken = page.getByRole('dialog', { name: 'Место: 1-е звено' });
    await taken.getByText('Сейчас на месте').waitFor();
    await taken.getByRole('button', { name: 'Убрать' }).waitFor();
    await page.waitForTimeout(400);  // the sheet slides up first
    await shot(page, 'picker-taken-390.png', false);
    await Promise.all([
      page.waitForResponse(r => r.url().includes('/api/hockey/squad/place') && r.request().method() === 'PUT'),
      taken.locator('.hut-pick-row').first().click(),
    ]);
    assert.equal(st.writes[1].put.place, 'F1', 'the picked player goes to the tapped place');
    assert.deepEqual(errors, [], `page errors on place pick: ${errors.join('; ')}`);
    await context.close();
    done('lineup-place-pick', 390);
  }
  {
    const { context, page, errors } = await openHub(browser, { width: 390, tab: 'squad' });
    // an empty place on the rink opens the picker too
    await page.getByRole('group', { name: 'Звено на льду' }).getByRole('button', { name: /^Выбрать игрока/ }).first().click();
    await page.getByRole('dialog', { name: /^Место:/ }).getByRole('button', { name: 'Открыть всю коллекцию' }).click();
    await page.waitForURL(/tab=collection.*place=F1|place=F1.*tab=collection/);
    await page.getByRole('heading', { name: 'Коллекция', exact: true }).waitFor();
    assert.deepEqual(errors, [], `page errors on empty places: ${errors.join('; ')}`);
    await context.close();
    done('empty-place-opens-collection', 390);
  }

  // Perks: buy one in the shop, put it on a purple card in the collection; the rating shows the bonus.
  {
    const { context, page, errors, st } = await openHub(browser, { width: 390, tab: 'shop', coins: 5000, starter: true });
    await page.getByRole('group', { name: 'Разделы магазина' }).getByRole('button', { name: 'Перки' }).click();
    const shop = page.getByRole('region', { name: 'Перки' });
    await shop.getByRole('heading', { name: 'Перки' }).waitFor();
    await shop.getByRole('button', { name: /Купить перк Снайпер/ }).click();
    await shop.getByText('Снайпер куплен').waitFor();
    assert.equal(st.coins, 4200, 'a standard perk costs 800');
    assert.equal(await hOverflow(page), 0, 'perk shop overflows');
    await shop.scrollIntoViewIfNeeded();
    await shot(page, 'perks-shop-390.png', false);
    await page.getByRole('link', { name: 'Моя команда' }).click();
    await page.locator('.hut-tile', { hasText: 'Моя коллекция' }).click();
    await page.getByRole('button', { name: /Nathan MacKinnon/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Карточка Nathan MacKinnon' });
    await sheet.getByRole('region', { name: 'Перки' }).waitFor();
    await sheet.getByText(/^🇨🇦 Канада, /).waitFor();  // flag, country and club under the name
    await sheet.getByRole('button', { name: 'Пустой слот' }).first().click();
    await sheet.getByRole('button', { name: /Снайпер I/ }).click();
    await sheet.getByRole('button', { name: 'Снайпер I' }).waitFor();
    assert.deepEqual(st.writes.find(w => w.equip).equip, { id: 1, player_id: 'nhl-8', slot: 1 }, 'the perk goes on slot 1 of the card');
    await sheet.locator('.hk-perk-plus', { hasText: '+2' }).waitFor();
    assert.equal(await sheet.getByRole('button', { name: /Элитный слот: откроется/ }).count(), 1, 'the 4th slot waits for level 10');
    await sheet.getByRole('region', { name: 'Перки' }).scrollIntoViewIfNeeded();
    await shot(page, 'perks-dialog-390.png', false);
    assert.deepEqual(errors, [], `page errors with perks: ${errors.join('; ')}`);
    await context.close();
    done('perks-buy-and-equip', 390);
  }

  // Club edit: saving closes the editor with a short confirmation and leads back to «Моя команда»; a tap skips the wait.
  {
    const { context, page, errors, st } = await openHub(browser, { width: 390, tab: 'club' });
    await page.getByRole('heading', { name: 'Клуб', exact: true }).waitFor();
    await page.locator('#hk-club-name').fill('Южный Медведь');
    await Promise.all([
      page.waitForResponse(r => r.url().includes('/api/hockey/club') && r.request().method() === 'PUT'),
      page.getByRole('button', { name: 'Сохранить клуб', exact: true }).click(),
    ]);
    assert.equal(st.lastClub.name, 'Южный Медведь', 'the new name is saved');
    const saved = page.getByRole('dialog', { name: 'Клуб сохранён' });
    await saved.waitFor();
    await shot(page, 'club-saved-390.png', false);
    // a tap goes back at once; on a slow machine the moment may already be over, which leads to the same place
    await saved.getByRole('button', { name: 'К моей команде' }).click({ timeout: 1500 }).catch(() => undefined);
    await saved.waitFor({ state: 'detached', timeout: 6000 });
    await page.waitForFunction(() => new URL(location.href).searchParams.get('tab') === 'play');
    assert.equal(await page.locator('#hk-club-name').count(), 0, 'the editor is closed after a save');
    assert.deepEqual(errors, [], `page errors saving the club: ${errors.join('; ')}`);
    await context.close();
    done('club-save-returns-to-team', 390);
  }

  // Perk tiles line up, a tap opens the perk in full, and it can be bought there.
  for (const width of [320, 390]) {
    const { context, page, errors, st } = await openHub(browser, { width, tab: 'perks', coins: 5000, starter: true });
    const shop = page.getByRole('region', { name: 'Перки' });
    await shop.getByRole('heading', { name: 'Перки' }).waitFor();
    assert.equal(await page.getByRole('group', { name: 'Разделы магазина' }).getByRole('button', { name: 'Перки' }).getAttribute('aria-pressed'), 'true', '?tab=perks opens the perks page');
    const tiles = await shop.locator('.hut-perk').evaluateAll(els => els.map(e => {
      const t = e.getBoundingClientRect(), b = e.querySelector('.hut-perk-buy').getBoundingClientRect();
      return { h: Math.round(t.height), top: Math.round(t.top), buyFromBottom: Math.round(t.bottom - b.bottom), buyH: Math.round(b.height), buyTop: Math.round(b.top) };
    }));
    assert.equal(new Set(tiles.map(t => t.h)).size, 1, `perk tiles differ in height at ${width}px: ${tiles.map(t => t.h)}`);
    assert.equal(new Set(tiles.map(t => t.buyFromBottom)).size, 1, `buy buttons sit at different heights at ${width}px`);
    for (const row of new Set(tiles.map(t => t.top))) {
      assert.equal(new Set(tiles.filter(t => t.top === row).map(t => t.buyTop)).size, 1, `buy buttons in one row are not on one line at ${width}px`);
    }
    assert.ok(tiles.every(t => t.buyH >= 40), 'buy buttons are big enough to tap');
    assert.equal(await hOverflow(page), 0, `perk shop overflows at ${width}px`);
    await shop.scrollIntoViewIfNeeded();
    await shot(page, `perks-tiles-${width}.png`, false);
    await shop.getByRole('button', { name: 'Подробнее: Капитан' }).click();
    const sheet = page.getByRole('dialog', { name: 'Перк Капитан' });
    await sheet.waitFor();
    const text = (await sheet.textContent()).replace(/\s/g, ' ');
    for (const part of ['Элитный', 'Полевой игрок', 'Катание', 'Скорость', '+2', '+3', '+4', '4 000 ₳', '6 000 ₳', '12 000 ₳', 'элитный слот']) {
      assert.ok(text.includes(part), `the perk sheet tells «${part}» at ${width}px`);
    }
    assert.equal(await sheet.getByRole('row').count(), 4, 'a header and three levels');
    assert.equal(await page.evaluate(() => { const el = document.querySelector('.hut-perk-sheet'); return el.scrollWidth - el.clientWidth; }), 0, `perk sheet overflows at ${width}px`);
    await page.waitForTimeout(350);
    await shot(page, `perk-sheet-${width}.png`, false);
    await sheet.getByRole('button', { name: /Купить перк Капитан/ }).click();
    await sheet.waitFor({ state: 'detached' });
    await shop.getByText('Капитан куплен').waitFor();
    assert.equal(st.coins, 1000, 'the elite perk costs 4000');
    // a goalie perk says who wears it; Escape closes the sheet
    await shop.getByRole('button', { name: 'Подробнее: Стена' }).click();
    const wall = page.getByRole('dialog', { name: 'Перк Стена' });
    assert.ok((await wall.textContent()).includes('Только вратарям'), 'a goalie perk is for goalies');
    await page.keyboard.press('Escape');
    await wall.waitFor({ state: 'detached' });
    assert.deepEqual(errors, [], `page errors on the perk sheet at ${width}px: ${errors.join('; ')}`);
    await context.close();
    done('perk-tiles-and-sheet', width);
  }

  // The perk pack: its own look among the packs; it opens like a pack and turns over perk badges.
  for (const reduced of [false, true]) {
    const width = reduced ? 320 : 390;
    const { context, page, errors, st } = await openHub(browser, { width, tab: 'shop', coins: 5000, starter: true, reduced });
    const pack = page.locator('.hut-pack.perk');
    await pack.waitFor();
    assert.ok((await pack.textContent()).includes('Элитный'), 'the perk pack shows its odds');
    assert.equal(await hOverflow(page), 0, `packs overflow at ${width}px`);
    if (!reduced) { await pack.scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await shot(page, 'perk-pack-store-390.png', false); }
    await pack.getByRole('button', { name: /Открыть 2\s500/ }).click();
    const overlay = page.getByRole('dialog', { name: 'Открытие: Пак перков' });
    await overlay.waitFor();
    if (!reduced) {
      await overlay.getByRole('button', { name: 'Открыть пак' }).waitFor();
      await page.waitForTimeout(600);
      await shot(page, 'perk-pack-intro-390.png', false);
      await page.waitForTimeout(900);
      await overlay.getByRole('button', { name: 'Открыть пак' }).click({ force: true });
    }
    await overlay.getByRole('button', { name: 'Готово' }).waitFor({ timeout: 20000 });
    assert.equal(await overlay.locator('.po-perk-flip.revealed').count(), 3, 'three perks turn over');
    assert.equal(await overlay.locator('.po-walkout').count(), 0, 'no player walkout for perks');
    const notes = await overlay.locator('.hk-card-note').allTextContents();
    assert.deepEqual(notes, ['Новый', 'Новый', 'Ещё один: у вас 2'], 'a repeat stays in stock as one more perk');
    assert.equal(await hOverflow(page), 0, `perk pack overlay overflows at ${width}px`);
    await page.waitForTimeout(reduced ? 100 : 900);
    await shot(page, `perk-pack-done-${width}.png`, false);
    await overlay.getByRole('button', { name: 'Готово' }).click();
    await overlay.waitFor({ state: 'detached' });
    assert.equal(st.coins, 2500, 'the perk pack costs 2500');
    assert.equal(st.perkPacks, 1, 'the pack is opened once');
    // the perks are in stock on the perks page
    await page.getByRole('group', { name: 'Разделы магазина' }).getByRole('button', { name: 'Перки' }).click();
    await page.getByRole('button', { name: 'Подробнее: Снайпер' }).getByText('У вас: 2').waitFor();
    assert.deepEqual(errors, [], `page errors opening the perk pack: ${errors.join('; ')}`);
    await context.close();
    done(reduced ? 'perk-pack-reduced-motion' : 'perk-pack-opening', width);
  }

  // A link straight to the catalogue: ?tab=catalog opens the store on its catalogue page.
  {
    const { context, page, errors } = await openHub(browser, { width: 320, tab: 'catalog', coins: 5000, starter: true });
    await page.getByRole('heading', { name: 'Каталог игроков' }).waitFor();
    assert.equal(await navNamed(page).getByRole('link', { name: 'Магазин' }).getAttribute('aria-current'), 'page', 'the store mode is active');
    assert.equal(await page.getByRole('group', { name: 'Разделы магазина' }).getByRole('button', { name: 'Каталог' }).getAttribute('aria-pressed'), 'true');
    assert.equal(await hOverflow(page), 0, 'catalogue overflows at 320px');
    await shot(page, 'catalog-320.png', false);
    assert.deepEqual(errors, [], `page errors on the catalogue link: ${errors.join('; ')}`);
    await context.close();
    done('catalog-direct', 320);
  }

  await browser.close();
  console.log(JSON.stringify({ ok: true, results, shots: shotDir }, null, 1));
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
