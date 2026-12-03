import type { ReactNode } from 'react';
import HutSheet from './HutSheet';
import type { HockeySection } from './HockeyUi';
import '../hm6-onboard.css';

// «Как играть»: one card a section, a small drawing, three short lines, a button that leads there.
const ICE = 'rgba(219,224,236,0.1)', EDGE = 'rgba(190,205,240,0.6)', BLUE = '#5a88eb', RED = '#e0525f', GOLD = '#f3cd78', DIM = 'rgba(190,205,240,0.28)';
const Art = ({ children }: { children: ReactNode }) => (
  <svg className="hm6-guide-art" viewBox="0 0 96 72" width={96} height={72} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
const card = (x: number, y: number, tone: string, w = 18, h = 26) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx="2" fill="#16203a" stroke={tone} strokeWidth="1.6" />
    <circle cx={x + w / 2} cy={y + h * 0.36} r={w * 0.2} fill={tone} opacity="0.85" />
    <path d={`M${x + 4} ${y + h - 6}h${w - 8}`} stroke={tone} strokeWidth="1.6" />
  </g>
);

const ART: Record<string, ReactNode> = {
  squad: <Art>
    <rect x="6" y="6" width="84" height="60" rx="16" fill={ICE} stroke={EDGE} strokeWidth="1.5" />
    <path d="M6 30h84" stroke={BLUE} strokeWidth="2" /><path d="M36 66a12 8 0 0 1 24 0" stroke={RED} strokeWidth="1.4" />
    {[[24, 18], [48, 14], [72, 18], [34, 42], [62, 42]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="5.5" fill={BLUE} />)}
    <circle cx="48" cy="58" r="5.5" fill={GOLD} />
  </Art>,
  tactics: <Art>
    <rect x="8" y="8" width="80" height="56" rx="4" fill="#16203a" stroke={EDGE} strokeWidth="1.5" />
    <path d="M22 50c10-2 14-18 26-20" stroke={BLUE} strokeWidth="2.4" /><path d="M44 26l5 4-6 3" stroke={BLUE} strokeWidth="2.4" />
    <path d="M60 22l8 8m0-8l-8 8M68 44l8 8m0-8l-8 8" stroke={RED} strokeWidth="2.2" />
    <circle cx="22" cy="50" r="4" stroke={GOLD} strokeWidth="2" /><circle cx="34" cy="24" r="4" stroke={GOLD} strokeWidth="2" />
  </Art>,
  league: <Art>
    {[0, 1, 2, 3, 4, 5].map(i => <rect key={i} x={8 + i * 14} y={54 - i * 8} width="11" height={10 + i * 8} fill={i < 2 ? BLUE : DIM} />)}
    <path d="M10 46l14-8 14-8" stroke={GOLD} strokeWidth="2" /><path d="M32 30h7v7" stroke={GOLD} strokeWidth="2" />
    <path d="M6 66h84" stroke={EDGE} strokeWidth="1.5" />
  </Art>,
  playoff: <Art>
    <path d="M8 14h18v14H8M8 44h18v14H8M26 21h12v30H26M38 36h14" stroke={EDGE} strokeWidth="1.8" />
    <path d="M60 22h22v10a11 11 0 0 1-22 0z" fill="rgba(243,205,120,0.18)" stroke={GOLD} strokeWidth="2" />
    <path d="M71 43v9m-8 4h16M60 25h-5a6 6 0 0 0 6 8m21-8h5a6 6 0 0 1-6 8" stroke={GOLD} strokeWidth="2" />
  </Art>,
  tournaments: <Art>
    <path d="M10 12h14M10 26h14M10 46h14M10 60h14M24 12v14M24 46v14M24 19h14M24 53h14M38 19v34M38 36h12" stroke={EDGE} strokeWidth="1.8" />
    <circle cx="66" cy="28" r="9" stroke={BLUE} strokeWidth="2" /><circle cx="80" cy="44" r="9" stroke={RED} strokeWidth="2" />
    <path d="M70 34l6 5" stroke={GOLD} strokeWidth="2.4" />
    <path d="M58 60h30" stroke={GOLD} strokeWidth="2" strokeDasharray="3 4" />
  </Art>,
  base: <Art>
    <path d="M10 50q0-20 38-22q38 2 38 22v6q-38 12-76 0z" fill="#16203a" stroke={EDGE} strokeWidth="1.6" />
    <path d="M18 48q30-10 60 0" stroke={BLUE} strokeWidth="2.2" />
    {[26, 38, 50, 62].map(x => <rect key={x} x={x} y="51" width="5" height="4" fill={GOLD} />)}
    <path d="M30 28L20 6M66 28l10-22M48 26V6" stroke={BLUE} strokeWidth="1.6" opacity="0.6" />
  </Art>,
  locker: <Art>
    {[10, 38, 66].map(x => <g key={x}>
      <rect x={x} y="10" width="20" height="40" fill="#16203a" stroke={EDGE} strokeWidth="1.5" />
      <path d={`M${x + 5} 16h10M${x + 7} 22l3-4 3 4v14h-6z`} stroke={x === 38 ? GOLD : BLUE} strokeWidth="1.6" />
    </g>)}
    <path d="M6 58h84M14 58v8M82 58v8" stroke={EDGE} strokeWidth="2.2" />
  </Art>,
  market: <Art>
    {card(12, 22, BLUE)}{card(66, 22, GOLD)}
    <path d="M36 28h22m-6-6l6 6-6 6M60 46H38m6-6l-6 6 6 6" stroke={EDGE} strokeWidth="2" />
  </Art>,
  packs: <Art>
    <path d="M30 14h36l4 8v40H26V22z" fill="#16203a" stroke={GOLD} strokeWidth="1.8" />
    <path d="M26 22h44M30 14l3 4 3-4 3 4 3-4 3 4 3-4 3 4 3-4 3 4 3-4 3 4 3-4" stroke={GOLD} strokeWidth="1.4" />
    <path d="M48 32l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z" fill="rgba(243,205,120,0.25)" stroke={GOLD} strokeWidth="1.6" />
  </Art>,
  achievements: <Art>
    <path d="M36 8l-8 20M60 8l8 20" stroke={BLUE} strokeWidth="5" />
    <circle cx="48" cy="44" r="20" fill="rgba(243,205,120,0.18)" stroke={GOLD} strokeWidth="2" />
    <circle cx="48" cy="44" r="13" stroke={GOLD} strokeWidth="1.4" opacity="0.7" />
    <path d="M48 34l3 6.500 7 .800-5.200 4.800 1.400 7-6.200-3.600-6.200 3.600 1.400-7-5.200-4.800 7-.800z" fill={GOLD} />
  </Art>,
  modes: <Art>
    <rect x="8" y="16" width="36" height="40" rx="3" fill="rgba(90,136,235,0.16)" stroke={BLUE} strokeWidth="1.8" />
    <rect x="52" y="16" width="36" height="40" rx="3" fill="#16203a" stroke={EDGE} strokeWidth="1.6" />
    <path d="M18 37l6 6 11-13" stroke={BLUE} strokeWidth="2.6" />
    <path d="M62 30h16M62 38h16M62 46h10" stroke={EDGE} strokeWidth="2" /><path d="M76 44l4 4m0-4l-4 4" stroke={RED} strokeWidth="1.8" />
  </Art>,
};

type Topic = { id: string; title: string; lines: string[]; to?: HockeySection; cta?: string };
const TOPICS: Topic[] = [
  { id: 'squad', title: 'Состав', to: 'squad', cta: 'Открыть состав', lines: [
    'На льду четыре звена нападения, три пары защиты и два вратаря. Больше всех играет первое звено: ставьте туда лучших.',
    'Нажмите место на льду, потом игрока на скамейке. Игроки одного клуба или страны рядом играют дружнее.',
    'Игроки устают, получают травмы и удаления: тогда на лёд выходит запасной. Держите замену на каждую позицию.',
  ] },
  { id: 'tactics', title: 'Тактика', lines: [
    'Перед матчем выберите план: сбалансированный, атака, оборона, прессинг или контратака.',
    'В перерывах между периодами план можно сменить, поставить запасного вратаря или взять тайм-аут. Тайм-аут один на матч.',
    'Проигрываете — рискуйте атакой. Ведёте в счёте — оборона помогает удержать победу.',
  ] },
  { id: 'league', title: 'Лига', to: 'season', cta: 'Открыть лигу', lines: [
    'Лига открывается большой кнопкой «Играть» на экране «Моя команда».',
    'Клуб идёт по лестнице: юниорская лига, МХЛ, ВХЛ, АХЛ, КХЛ и НХЛ. Победа даёт 3 очка, победа в овертайме 2, поражение в овертайме 1.',
    'Матч стоит 20 энергии. Энергия возвращается каждый час, быстрее с тренировочной базой и уютной раздевалкой.',
    'Сезон длится три месяца. В конце клуб получает награду за самую высокую лигу и начинает путь заново. Карточки и база остаются.',
  ] },
  { id: 'playoff', title: 'Плей-офф', lines: [
    'В конце сезона лучшие клубы играют серии за Кубок, как в НХЛ и КХЛ.',
    'Серия идёт до нескольких побед: проигравший выбывает, победитель идёт дальше по сетке.',
    'Перед серией проверьте состав: усталые и травмированные игроки в плей-офф обходятся дороже всего.',
  ] },
  { id: 'tournaments', title: 'Турниры и дуэли', to: 'season', cta: 'К соперникам', lines: [
    'Каждую неделю академия разыгрывает кубок по сетке: проиграл — выбыл.',
    'Дуэль — матч против клуба другого атлета. За победы растёт рейтинг. С другом можно сыграть вживую: оба смотрят один матч.',
    'В дуэли можно поставить монеты: обе стороны ставят поровну, победитель забирает банк. Больше, чем есть на счёте, поставить нельзя.',
  ] },
  { id: 'base', title: 'База', to: 'base', cta: 'Открыть базу', lines: [
    'Арена приносит деньги с домашних матчей: чем больше мест и выше привлекательность, тем больше доход.',
    'Спонсоры платят за каждый матч, бар и магазин — за домашний, тренировочная база быстрее возвращает энергию.',
    'В городе стройте жилые дома: каждый пятый житель ходит на матчи. Дом, машина и декор — для красоты и престижа.',
  ] },
  { id: 'locker', title: 'Раздевалка', to: 'base', cta: 'К базе', lines: [
    'Комната команды в 3D: шкафы, лавки, ковры, техника. Шесть секций шкафчиков, две лавки и ковёр с логотипом клуб дарит, остальное можно докупить и расширить зал.',
    'Чем уютнее раздевалка, тем быстрее возвращается энергия.',
    'Там же собирается форма команды: цвета, номер и фамилия.',
  ] },
  { id: 'market', title: 'Рынок', to: 'market', cta: 'Открыть рынок', lines: [
    'Рынок — вкладка наверху. В «Купить» лежат карточки других атлетов: цена написана на жёлтой кнопке, цвет верха показывает редкость.',
    'В «Продать свою» выберите свободную карточку и назначьте цену: твёрдую или старт аукциона. С продажи рынок берёт комиссию 8%.',
    'Карточка на рынке не может стоять в составе: снимите лот, чтобы вернуть её на лёд.',
  ] },
  { id: 'packs', title: 'Паки и перки', to: 'shop', cta: 'Открыть магазин', lines: [
    'В паке несколько случайных игроков. Чем дороже пак, тем выше шанс на сильную карточку. Шансы написаны на каждом паке.',
    'Пак открывается лентой: карточки бегут под жёлтой меткой и останавливаются на лучшей карте пака. Что выпадет, решено заранее; нажатие сразу покажет приз.',
    'Если выпал игрок, который уже есть, вместо него приходят монеты.',
    'Перки усиливают одну карточку. Стартовый набор из 24 игроков бесплатный и выдаётся один раз.',
  ] },
  { id: 'achievements', title: 'Достижения', to: 'achievements', cta: 'Открыть достижения', lines: [
    'У каждого достижения своя медаль. Серая — ещё закрыто, с полоской — в работе, яркая — получено.',
    'За каждое достижение положена награда. Нажмите «Забрать», когда медаль загорится.',
    'Чем труднее достижение, тем дороже металл медали: бронза, серебро, золото, платина.',
  ] },
  { id: 'modes', title: 'Режимы', lines: [
    '«Простой»: травмы редкие и короткие, зарплаты только уменьшают доход с матча, карточку нельзя потерять.',
    '«Реалистичный»: травмы дольше, есть потолок зарплат. Игрок без продлённого контракта не выходит на лёд, пока не подпишете новый; карточка при этом остаётся у вас.',
    'Режим выбираете вы и можете сменить.',
  ] },
];

export default function HockeyGuide({ onClose, onGo, resume }: {
  onClose: () => void;
  onGo: (to: HockeySection) => void;
  resume?: { left: number; onResume: () => void } | null;   // the tutorial was skipped: offer to come back
}) {
  return (
    <HutSheet title="Как играть" onClose={onClose} className="hm6-own hm6-guide">
      {resume && (
        <div className="hm6-guide-resume">
          <span><b>Обучение не пройдено</b><small>Осталось наград: {resume.left} ₳</small></span>
          <button type="button" className="hk-btn primary" onClick={resume.onResume}>Продолжить</button>
        </div>
      )}
      <nav className="hm6-guide-nav" aria-label="Разделы справки">
        {TOPICS.map(t => <a key={t.id} href={`#hm6-g-${t.id}`} onClick={e => { e.preventDefault(); document.getElementById(`hm6-g-${t.id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }}>{t.title}</a>)}
      </nav>
      <ol className="hm6-guide-list">
        {TOPICS.map(t => (
          <li key={t.id} id={`hm6-g-${t.id}`} className="hm6-guide-card">
            <div className="hm6-guide-head">{ART[t.id]}<div role="heading" aria-level={3} className="hm6-guide-title">{t.title}</div></div>
            <ul>{t.lines.map(l => <li key={l}>{l}</li>)}</ul>
            {t.to && <button type="button" className="hk-btn line" onClick={() => onGo(t.to!)}>{t.cta}</button>}
          </li>
        ))}
      </ol>
    </HutSheet>
  );
}
