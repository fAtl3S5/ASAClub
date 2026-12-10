import type { StoryChapterId } from './chapters';
import type { StoryChoice, StoryMissionSpec, StoryScene } from './script';
import { INTERVIEW_GEAR, managerStyle, type InterviewAnswer, type ManagerStyle } from './foundingProfile';
import type { StoryMatchSlot, StorySave } from './storage';

const panel = (name: string) => `panels/${name}.jpg`;
const art = (name: string) => `panels/campaign-${name}.webp`;
const s = (id: string, chapter: StoryChapterId, image: string, speaker: StoryScene['speaker'], text: string, next?: string, more?: Partial<StoryScene>): StoryScene =>
  ({ id: `season_${id}`, chapter, panel: image, speaker, text, next: next && (next.startsWith('__') ? next : `season_${next}`), ...more });
const c = (id: string, label: string, next: string, extra?: Pick<StoryChoice, 'effects' | 'require' | 'interview'>): StoryChoice =>
  ({ id, label, next: next.startsWith('__') ? next : `season_${next}`, ...extra });
const bump = (key: 'trust' | 'money' | 'form' | 'rep', delta: number): NonNullable<StoryChoice['effects']>[number] =>
  ({ flag: key, bump: [key, delta] });
const set = (flag: string, value: string | boolean): NonNullable<StoryChoice['effects']>[number] => ({ flag, value });
const answer = (id: InterviewAnswer, text: string, next: string) => c(id, text, next, { interview: id });
const m = (id: string, chapter: StoryChapterId, image: string, speaker: StoryScene['speaker'], text: string, route: string, next: string, title: string, cta: string, hint: string, matchSlot?: StoryMissionSpec['matchSlot']) =>
  s(id, chapter, image, speaker, text, undefined, { kind: 'mission', mission: { route, next: `season_${next}`, title, cta, hint, matchSlot } });
const gearScenes = INTERVIEW_GEAR.map((item, index) => s(
  `gear_${item.id}`, 'arena', art(`interview-gear-${item.id}`), 'mikhail', item.reaction,
  index + 1 < INTERVIEW_GEAR.length ? `gear_${INTERVIEW_GEAR[index + 1].id}` : 'interview_tactics',
  { needsGear: item.id },
));

const scenes = [
  s('offer', 'intro', art('tv'), 'system', 'Новый сезон. До первой сирены с тобой ещё успеют поссориться тренер, капитан и человек, который платит за лёд.', undefined, {
    kind: 'offer', choices: [c('start', 'Начать историю', 'tv'), { id: 'skip', label: 'Без сюжета', next: 'skip1' }],
  }),
  s('tv', 'intro', art('last-seconds'), 'system', 'До сирены восемь секунд. Тренер снял вратаря, а шестой полевой никак не перелезет через борт.', 'phone', { cue: 'tv', continueLabel: 'Досмотреть атаку' }),
  s('phone', 'call', art('ringing-call'), 'system', 'Шайба прошла мимо. На столе дрожит телефон: «Неизвестный номер».', 'pickup', { cue: 'phone', continueLabel: 'Поднять телефон' }),
  s('pickup', 'call', art('lift-call'), 'hero', 'Это чё, опять из кредитной организации звонят, что ли? Алло.', 'hello', { continueLabel: 'Послушать' }),
  s('hello', 'call', art('founder-call'), 'mikhail', 'Добрый вечер. Михаил Черкасов, основатель Академии ASA. Хоккей смотришь? Скажи, что не наши опять пропустили.', 'call_quiet'),
  s('call_quiet', 'call', art('listen'), 'hero', 'Не пропустили. И не забили. Одну секунду, тут комментатор уже защитников хоронит. Так, выключил. Что случилось?', 'offer_job'),
  s('offer_job', 'call', art('window-call'), 'mikhail', 'Мы открываем в городе клуб. Из тех, кто тут ещё понимает хоккей, я бы первым позвал Романа Борисовича. Но его пригласить не можем. Возьмёшься за клуб как генеральный менеджер?', undefined, {
    choices: [c('accept_job', 'Да. Давайте попробуем', 'appointment'), c('decline_job', 'Нет, спасибо', 'decline_reaction')],
  }),
  s('decline_reaction', 'call', art('back-to-tv'), 'mikhail', 'Понял. Извини, что на концовке. Если увидишь повтор, скажи потом: там правда было вне игры?', 'decline_tv'),
  s('decline_tv', 'call', art('kettle'), 'system', 'Ты кладёшь трубку. В повторе никакого «вне игры» не было. Диктор обещает разбор после рекламы, а ты идёшь греть чай. С дивана, кстати, ты бы тоже взял тайм-аут.', undefined, {
    kind: 'ending', choices: [c('credits', 'Конец · вернуться к играм', '__decline__')],
  }),
  s('appointment', 'call', art('calendar'), 'mikhail', 'Завтра в десять у арены. Вход со двора, рядом с воротами для заливочной машины. Прежнего клуба уже нет, но раздевалка осталась. С чего бы ты начал? Подумай, завтра спрошу.', 'gear'),
  s('gear', 'call', art('gear'), 'hero', 'На стуле кепка, на тумбочке блокнот. Коньки с прошлой зимы стоят у двери. Что захватить на встречу?', 'morning', { kind: 'gear' }),
  s('morning', 'arena', art('morning'), 'system', 'Будильник уже третий раз пищит из-под свитера. Сумка у двери. Ты берёшь ключи и впервые за много лет едешь на каток не как зритель.', 'yard', { continueLabel: 'Выйти из дома' }),
  s('yard', 'arena', art('yard'), 'system', 'Парадный вход заперт. Во дворе снег вычищен только до маленькой двери. Оттуда пахнет мокрыми перчатками и тянет таким знакомым холодом, что хочется проверить, взял ли ты коньки.', 'name', { continueLabel: 'Зайти со двора' }),
  s('name', 'arena', art('passage'), 'system', 'На проходной просят записать имя и фамилию для пропуска.', 'guard', { kind: 'name', input: 'heroName' }),
  s('guard', 'arena', art('guard'), 'system', 'Дежурный подвигает журнал обратно. «До конца коридора, налево. На синюю стену не облокачивайтесь. Красили при прошлом клубе, до сих пор одежду пачкает».', 'hall'),
  s('hall', 'arena', art('hall'), 'system', 'В коридоре местами нет плитки. Под трубой стоит таз. Только лампа в самом конце горит ровно; остальные зажигаются с задержкой, одна за другой.', 'bottles', { continueLabel: 'Пройти по коридору' }),
  s('bottles', 'arena', art('bottles'), 'hero', 'Под ногой звякнула пустая пивная бутылка. Рядом шлем, клюшка без крюка. Может, меня всё-таки позвали играть? Некого было попросить прибраться.', 'trophy', { continueLabel: 'Подойти к витрине' }),
  s('trophy', 'arena', art('trophy'), 'system', 'За стеклом детский шлем и фотография старой команды. На снимке едва хватает места для всех, а на полке рядом пусто. Кто-то недавно протёр от пыли только эту рамку.', 'office_door'),
  s('office_door', 'arena', art('office-door'), 'mikhail', 'Входи. Если дверь заело, ручку вверх. У нас тут всё так: сначала надо узнать, под каким углом тянуть.', 'interview_gear', { continueLabel: 'Войти в кабинет' }),
  s('interview_gear', 'arena', art('interview'), 'mikhail', 'Проходи, {Имя}. Вода слева. Кофе тоже был слева, но пришёл Усатый.', `gear_${INTERVIEW_GEAR[0].id}`),
  ...gearScenes,
  s('interview_tactics', 'arena', art('magnet'), 'mikhail', 'Ведём в одну шайбу. Семь минут. Их первое звено нас возит, наше никак не сменится. Что делаем?', undefined, { choices: [
    answer('analyst', 'Закрою центр и поменяю пары', 'tactics_reply'),
    answer('coach', 'Возьму тайм-аут, дам своим отдышаться', 'tactics_reply'),
    answer('bold', 'Подниму прессинг, пусть теперь они не могут смениться', 'tactics_reply'),
  ] }),
  s('tactics_reply', 'arena', art('tactics-board'), 'mikhail', '{ОтветПроТактику}', 'interview_goal'),
  s('interview_goal', 'arena', art('ledger'), 'mikhail', 'Бюджет на один сезон. Что должно остаться после него, чтобы ты считал, что мы не зря открылись?', undefined, { choices: [
    answer('analyst', 'Клуб без долгов и состав на второй год', 'goal_reply'),
    answer('coach', 'Команда, куда сами пойдут местные ребята', 'goal_reply'),
    answer('bold', 'Место в плей-офф и очередь за билетами', 'goal_reply'),
  ] }),
  s('goal_reply', 'arena', art('goal-reply'), 'mikhail', '{ОтветПроЦель}', 'interview_people'),
  s('interview_people', 'arena', art('lone-player'), 'mikhail', 'Завтра игра. Лучший защитник не пришёл на тренировку, тренер требует его посадить. Что сделаешь?', undefined, { choices: [
    answer('analyst', 'Сверю правила и подготовлю замену, пока мы выясняем причину', 'interview_result'),
    answer('coach', 'Позвоню ему сам. При команде разбираться не буду', 'interview_result'),
    answer('bold', 'Дам сыграть запасному. После матча поговорю с обоими', 'interview_result'),
  ] }),
  s('interview_result', 'arena', art('interview-end'), 'mikhail', '{РеакцияНаСобеседовании}', 'contract'),
  s('contract', 'arena', art('contract'), 'mikhail', 'Вот договор. До конца первого круга ты исполняющий обязанности. Ты собираешь команду, отвечаешь за деньги и раз в неделю приносишь мне цифры. После круга решим, убираем ли из договора эти два слова.', undefined, {
    choices: [c('sign', 'Подписать контракт', 'handshake')],
  }),
  s('handshake', 'arena', art('handshake'), 'mikhail', 'Добро пожаловать. Дай пять минут, покажу раздевалку. Если услышишь музыку — это не значит, что там кто-то тренируется.', 'meet_sanya'),
  s('meet_sanya', 'locker', art('captain'), 'mikhail', 'Знакомьтесь. Это Саня, наш капитан. Тридцать пять лет, половину карьеры отстоял за товарищей в штрафном боксе. На лёд уже не выходит. Раздевалка, музыка и люди — к нему.', 'sanya', { bg: 'locker' }),
  s('sanya', 'locker', art('speaker'), 'sanya', 'Кто оставил колонку на ста процентах? А, я. Ладно. С правилами просто: музыку не трогай, про деньги говори как есть. Я на прошлом сборе три недели врал пацанам, что зарплата уже идёт.', 'sanya_photo', { bg: 'locker', emotion: 'serious' }),
  s('sanya_photo', 'locker', art('team-photo'), 'sanya', 'В коридоре видел снимок? Я там крайний. У нас в тот год у половины формы не было по размеру, но не пропустили ни одной игры. Не снимайте его, если будете ремонт делать.', 'meet_coach', { bg: 'locker' }),
  s('meet_coach', 'locker', panel('arena2'), 'mikhail', 'А это Усатый. Он тренер. Если скажет, что арена открывается с восьми, не верь: к восьми он уже кого-нибудь выгнал со льда.', 'coach_puck'),
  s('coach_puck', 'locker', art('broken-puck'), 'usaty', 'Шайбу из двери не вынимай. Я один раз её вынул. Замок заело, меня через окно буфета доставали. С тех пор проходит по смете как дверная фурнитура.', 'empty_roster'),
  s('empty_roster', 'roster', art('empty-board'), 'usaty', 'Генеральный менеджер, да? Великолепно. Генерал есть, армии нет. За лето все ушли. Из старых один Саня, и у него единственный действующий контракт с колонкой. Ну что, поднимем список?', 'club', { emotion: 'happy' }),
  s('club', 'roster', panel('club_create'), 'usaty', 'Для заявки нужны название, город и цвета. У тебя руки свободны? Заполни. У меня свободен только левый ус.', 'club_done', { kind: 'club' }),
  s('club_done', 'roster', panel('club_done'), 'usaty', '«{Клуб}». Годится. Отправляй заявку, пока в федерации не выяснили, что я опять заполнил прошлогодний бланк.', 'starter'),
  m('starter', 'roster', art('starter-pack'), 'usaty', 'Академия ASA дала стартовый набор. Открой его: на экране пять лучших, в коллекции все двадцать четыре. Я пока отцеплю от доски состав прошлого года. Тут магниты дороже игроков.', '/cardgame?tab=shop&store=packs', 'scout', 'Стартовый пак', 'К стартовому набору', 'Открой бесплатный набор — на экране пять лучших.'),
  m('scout', 'roster', panel('mission_market'), 'usaty', 'Центрового ищи не по красивой фотографии. Нам бы такого, который знает, куда встать на вбрасывании. Пройдись по каталогу; тратить деньги пока не обязательно.', '/cardgame?tab=shop&store=players', 'collection', 'Каталог', 'Посмотреть игроков', 'Посмотри игроков и сверь позиции.'),
  m('collection', 'roster', panel('mission_collection'), 'sanya', 'Сначала посмотри, кто уже наш. Усатый однажды поставил двух вратарей. Нет, не как тактику.', '/cardgame?tab=collection', 'lineup', 'Коллекция', 'Открыть коллекцию', 'Проверь, каких позиций не хватает.'),
  m('lineup', 'roster', panel('mission_squad'), 'usaty', 'Вот теперь можно заполнять доску. Мне бы хотя бы одно звено, пару защитников и человека, который добровольно встанет в ворота.', '/cardgame?tab=squad', 'training', 'Состав', 'Собрать состав', 'Расставь игроков на площадке.'),
  s('training', 'ground', art('odd-skate'), 'usaty', 'Обувь от Академии разобрали быстро. Остались левый сорок третий и правый сорок первый. Кто первый скажет «сыграюсь по ходу», тому ещё и капитанскую нашивку выдам.', 'training_sister'),
  s('training_sister', 'ground', art('sister'), 'system', 'На трибуне одна зрительница. Кирилл после упражнения идёт к ней, а не к раздевалке. Она открывает школьный рюкзак: «Кир, ты обещал проверить деление».', 'player_call'),
  s('player_call', 'ground', art('captain-knuckles'), 'sanya', 'Его мать перевели на ночную, он забирает сестру из школы. Теперь то тренировка, то автобус. Сам не сказал: боится, что мы его вычеркнем.', undefined, { choices: [
    c('kirill_cover', 'Сдвинуть две тренировки для всей команды', 'player_cover', { effects: [bump('trust', 1), set('sanya_ally', true)] }),
    c('kirill_bench', 'На этой неделе выпустить запасного, место за Кириллом оставить', 'player_bench', { effects: [bump('form', 1)] }),
    c('kirill_mornings', 'Предложить короткие тренировки по утрам с Саней', 'player_mornings', { effects: [bump('trust', 1), bump('form', 1)] }),
  ] }),
  s('player_cover', 'ground', art('private-talk'), 'system', 'Кирилл первым делом спрашивает, кто остался без своего часа из-за переноса. Саня из раздевалки кричит: «Я. Хотел поспать. Переживу, наверное».', 'locker'),
  s('player_bench', 'ground', art('tape'), 'system', 'Кирилл молча протягивает запасному ленту. «На крюк намотай в два слоя. И после матча скажи, как они из углов выходят. Я не в обиде. Ну, почти».', 'locker'),
  s('player_mornings', 'ground', art('morning-drill'), 'sanya', 'В семь устроим ему ледовую. Если проснусь. Ты мне, пожалуйста, не звони. Попроси его сестру: она вчера на трибуне так «проверить деление» рявкнула, что я чуть на смену не пошёл.', 'locker'),
  m('locker', 'ground', panel('mission_locker'), 'sanya', 'Зайди в раздевалку. Крючков на всех не хватает. За шкафом не ищи: я туда уже лазил, там шайба и чей-то носок.', '/locker', 'house', 'Раздевалка', 'В раздевалку', 'Осмотри комнату и форму команды.'),
  m('house', 'ground', panel('mission_house'), 'usaty', 'Черкасов оставил ключ от служебного дома. Закинь туда сумку, если будешь поздно на арене. Не клади ключ под коврик — я там свой потерял.', '/house', 'bottom', 'Дом', 'Посмотреть дом', 'Осмотри дом менеджера.'),
  s('bottom', 'ice', panel('arena'), 'system', 'Прошла первая неделя сезона. У «{Клуб}» последняя строка в таблице, в кассе денег до пятницы. На стенде в фойе кто-то приклеил газету: «Город опять остался без хоккея».', 'first_match'),
  m('first_match', 'ice', art('first-bench'), 'usaty', 'Я им сказал: первые пять минут без удалений. Половина кивает, другая половина ещё ищет клюшки. Пойдём, пора.', '/cardgame?tab=season', 'first_result', 'Первый матч', 'К первому матчу', 'Сыграй матч сезона и вернись за разбором.', 'first'),
  s('first_result', 'ice', art('no-first-score'), 'usaty', '{ПервыйМатч}', 'market'),
  m('market', 'money', art('transfer-desk'), 'usaty', 'Роман Борисович едет. Перед встречей глянь на рынке, сколько сейчас стоит защитник. А то я в докладе напишу «дорого» и он попросит меня пересчитать.', '/cardgame?tab=market', 'sponsor', 'Рынок', 'Сверить цены', 'Посмотри предложения на трансферном рынке.'),
  s('sponsor', 'money', panel('sponsor'), 'roman', 'В менеджеры меня не взяли, а счёт за лёд всё равно у меня на столе. Готов его закрыть. Мне каждую пятницу нужны посещаемость, расходы и результаты. И мой племянник хочет в первую тройку.', 'anon'),
  s('anon', 'money', art('under-table'), 'shadow', 'Посмотри приложение к договору. Если подпишешь как есть, он получит право согласовывать состав, а не только своего племянника. Спроси у Черкасова, откуда я знаю.', undefined, { choices: [
    c('full_deal', 'Принять деньги и условия', 'deal_full', { effects: [set('sponsor_deal', true), bump('money', 2), bump('trust', -1)] }),
    c('counter_deal', 'Дать отчёт и рекламу. Состав оставить тренеру', 'deal_counter', { effects: [bump('money', 1), bump('rep', 1)] }),
    c('no_deal', 'Вернуть договор без подписи', 'deal_no', { effects: [bump('money', -1), bump('trust', 1)] }),
  ] }),
  s('deal_full', 'money', art('pen-deal'), 'roman', 'Первый перевод сегодня. А список на пятницу пришлите мне до того, как его увидит тренер. В договоре там всё есть мелким шрифтом, но я его уже выучил.', 'arena'),
  s('deal_counter', 'money', art('counter-deal'), 'roman', 'Хорошо. За борта заплачу, за состав — нет. Сумма будет меньше. Племяннику сам объясню. Всё равно он звонит мне только перед днём рождения.', 'arena'),
  s('deal_no', 'money', art('sponsor-leaves'), 'roman', 'Я понял. Если передумаете, звоните до пятницы. После пятницы разговаривать будем уже о другой сумме.', 'arena'),
  m('arena', 'money', panel('mission_base'), 'usaty', 'Перед следующей домашней игрой проверь базу. На табло иногда горит то время, то температура. Правда, оба числа неправильные.', '/cardgame?tab=base', 'equipment', 'База / арена', 'На базу клуба', 'Осмотри арену и доступные улучшения.'),
  s('equipment', 'money', art('missing-spare'), 'system', 'Техник открывает кладовку. На полке прямоугольник без пыли. «По описи здесь запасной блок компрессора. Уже года два так стоит — по описи». Он обещает показать бумаги, как только найдёт ключ от шкафа.', 'failure'),
  s('failure', 'shadow', art('breakdown'), 'system', 'За двое суток до домашней игры в машинном зале замолкает компрессор. Не сразу понимаешь, что изменилось. Просто больше ничего не гудит, и с трибуны слышно, как на лёд капает вода.', 'melt', { cue: 'failure' }),
  s('melt', 'shadow', art('melt'), 'system', 'У борта уже вода, шайба лежит в луже. Техник ставит у двери скамейку, чтобы никто не вышел на лёд. На утро там были записаны две детские группы.', 'archive'),
  s('archive', 'shadow', art('archive'), 'system', 'В шкафу под старым актом — накладная на запасной блок. Номер есть, отметки о поставке нет. Телефон в кармане коротко гудит. Опять тот же аноним.', 'shadow_reveal'),
  s('shadow_reveal', 'shadow', panel('reveal2'), 'shadow', 'Я вёл клуб до вас. Про запасной блок соврал в последнем отчёте. Им прикрыли недостачу. Если спросят, чья подпись, она моя. Смету и контакты второго катка скину сейчас.', 'sanya_reveal'),
  s('sanya_reveal', 'shadow', panel('sanya3'), 'sanya', 'Вот кто это. Я его потом полгода искал. Не ради денег даже: хотел, чтобы сам сказал ребятам, куда всё делось. Смету бери. А про него решай сам.', undefined, { choices: [
    c('publish', 'Приложить его объяснение к открытому отчёту', 'shadow_public', { effects: [set('shadow_exposed', true), bump('rep', 1)] }),
    c('witness', 'Попросить его лично объясниться с командой', 'shadow_witness', { effects: [set('shadow_exposed', true), set('shadow_trusted', true), bump('trust', 1)] }),
  ] }),
  s('shadow_public', 'shadow', art('publish'), 'shadow', 'Только фамилию не замазывай. Я в прошлый раз всё сделал так, чтобы никто не мог её найти.', 'public_payoff'),
  s('public_payoff', 'shadow', panel('shadow_reply'), 'system', 'Поздно вечером под отчётом отвечает бывший игрок: «Вот теперь я хотя бы знаю, куда ушли деньги». Следом спрашивает, состоится ли матч. На второй вопрос ответа пока нет.', 'crisis'),
  s('shadow_witness', 'shadow', art('face-the-team'), 'sanya', 'Я музыку выключил. Садись сюда. Только не начинай с того, что год был тяжёлый. Мы в том же году жили.', 'witness_payoff'),
  s('witness_payoff', 'shadow', panel('sanya2'), 'sanya', 'Ушёл. Я думал, скажу ему про зарплату и полегчает. Нет, ни хрена. Технику он обещал дать контакты поставщика. Вот пусть с этого и начнёт.', 'crisis'),
  s('crisis', 'finale', art('gauge'), 'mikhail', 'Лига ждёт до обеда. Можно сыграть на соседнем катке, оплатить срочный ремонт или поменяться с соперником домашними датами. Во всех трёх случаях кому-то сейчас придётся звонить. Кому?', undefined, { choices: [
    c('away_rink', 'Соседнему катку. Публично объявить перенос', 'rink_public', { effects: [set('crisis', 'honor'), bump('rep', 1), bump('money', -1)] }),
    c('repair', 'Сервису. Пустить резерв на срочный ремонт', 'rink_repair', { require: { flag: 'money', min: 2 }, effects: [set('crisis', 'calc'), bump('money', -2), bump('form', 1)] }),
    c('swap', 'Сопернику. Обменяться домашними датами', 'rink_swap', { effects: [set('crisis', 'team'), bump('trust', 1)] }),
  ] }),
  s('rink_public', 'finale', art('bus'), 'usaty', 'Соседи дали лёд. Саня написал болельщикам, где выходить из автобуса. Пока никто не спросил, как получить деньги за билет. Очень надеюсь, что они просто едут.', 'friday_report'),
  s('rink_repair', 'finale', art('repair'), 'usaty', 'Сервис привёз деталь. Техник ночует на арене, я привёз ему суп. Суп — из своих, в отчёт не записывай.', 'friday_report'),
  s('rink_swap', 'finale', art('rivals'), 'sanya', 'Договорились об обмене. На их арене наш сектор у дальней двери. Я ребятам сказал, если нас не будет слышно, после матча отдам колонку сопернику.', 'friday_report'),
  s('friday_report', 'finale', art('friday'), 'mikhail', '{ПятничныйОтчёт}', 'last_tactic'),
  s('last_tactic', 'finale', panel('final_match'), 'usaty', 'Первый круг заканчивается сегодня. Не надо спасать весь сезон за одну смену. Ты к игре что придумал?', undefined, { choices: [
    c('short_shifts', 'Короткие смены, не развалить пятёрку', 'bench_reply'),
    c('video_plan', 'Разобрать их выход из зоны и ловить на первом пасе', 'bench_reply', { require: { flag: 'manager_style', equals: 'analyst' }, effects: [bump('form', 1)] }),
    c('bench_talk', 'Попросить Саню собрать всю лавку до раскатки', 'bench_reply', { require: { flag: 'manager_style', equals: 'coach' }, effects: [bump('trust', 1), set('sanya_ally', true)] }),
    c('forecheck', 'Давить с первого вбрасывания', 'bench_reply', { require: { flag: 'manager_style', equals: 'bold' }, effects: [bump('form', 1)] }),
    c('read_ice', 'Дать Усатому право сменить план после первого периода', 'bench_reply', { require: { flag: 'manager_style', equals: 'balanced' }, effects: [bump('trust', 1)] }),
  ] }),
  s('bench_reply', 'finale', art('bench-board'), 'usaty', '{ОтветПередМатчем}', 'final_match'),
  m('final_match', 'finale', art('tunnel'), 'usaty', 'Если после сирены все на месте, значит, уже есть с кем работать завтра. А сейчас — на лёд.', '/cardgame?tab=season', 'final_result', 'Решающий матч', 'К решающему матчу', 'Сыграй новый матч сезона. Итог появится в комиксе.', 'final'),
  s('final_result', 'finale', art('no-final-score'), 'usaty', '{ПоследнийМатч}', 'board_wait'),
  s('board_wait', 'finale', art('board-wait'), 'system', 'У совета собрание в той же комнате, где было собеседование. На столе три папки: заявка на второй круг, расходы и расписание льда. Черкасов открывает дверь: «Заходи. За клуб уже есть кому ответить. Сегодня хочу, чтобы ответил ты».', '__ending__', { continueLabel: 'Войти на собрание' }),
  s('end_win', 'finale', panel('end_win'), 'mikhail', 'Вот решение совета. С первого дня второго круга ты генеральный менеджер. Название, состав, сделки — подписываешь ты. Кстати, твой номер мне Усатый дал. Велел звонить до сирены: потом ты телевизор выключишь и уйдёшь гулять.', 'sponsor_close', { kind: 'ending', emotion: 'happy' }),
  s('end_bitter', 'finale', panel('end_bitter'), 'mikhail', 'Вот решение совета. Генеральный менеджер — ты. Долги нам этим листком не списали, так что отчёт по пятницам остаётся. А на второй круг заявка уходит сегодня. Завтра начни с состава: там теперь есть за кого держаться.', 'sponsor_close', { kind: 'ending' }),
  s('sponsor_close', 'finale', art('sponsor-balance'), 'system', '{РазвязкаСпонсора}', 'shadow_close'),
  s('shadow_close', 'finale', art('shadow-leaves'), 'system', '{РазвязкаБывшего}', 'end_sanya'),
  s('end_sanya', 'finale', art('key'), 'sanya', '{ПоследнееСловоСани}\nКлюч от раздевалки возьми. Колонку оставь.', 'kids_return', { kind: 'ending' }),
  s('kids_return', 'finale', art('junior-bus'), 'system', '{ДетскийЛёд}', 'home_again'),
  s('home_again', 'finale', art('speaker-carry'), 'system', 'В коридоре наконец убрали бутылку. Синяя стена всё так же красит куртку. Парни тащат колонку в машину к Сане: он обещал починить регулятор. «К понедельнику, если в воскресенье хоккей не покажут».', 'call_home'),
  s('call_home', 'finale', art('call-home'), 'hero', 'Дома опять хоккей. На экране телефона уже не «Неизвестный», а «Усатый». Он спрашивает, кто у нас выйдет завтра. Я говорю: «Погоди. Сейчас досмотрю смену и скажу».', 'recap'),
  s('recap', 'finale', art('scarf'), 'system', 'Дальше клуб твой. В менеджере можно менять состав, подписывать игроков, открывать паки и развивать арену.', undefined, {
    kind: 'summary', choices: [c('continue_free', 'Открыть мой клуб', '__finish__')],
  }),
];

export const FOUNDING_SEASON = Object.fromEntries(scenes.map(scene => [scene.id, scene]));

type Shot = { panel: string; when: (save: StorySave) => boolean };
const shot = (name: string, when: Shot['when']): Shot => ({ panel: art(name), when });
const after = (id: string) => (save: StorySave) => Boolean(save.history?.includes(id));
const answered = (question: number, answer: InterviewAnswer) => (save: StorySave) => save.interview?.[question] === answer;
const profiled = (style: ManagerStyle) => (save: StorySave) => managerStyle(save.interview ?? []) === style;
const played = (slot: StoryMatchSlot, won: boolean) => (save: StorySave) => save.matches?.[slot]?.won === won;

/** Reactions to different actions get their own shot without changing anyone's saved scene ID. */
export const FOUNDING_SHOTS: Partial<Record<string, readonly Shot[]>> = {
  season_tactics_reply: [shot('tactics-timeout', answered(0, 'coach')), shot('tactics-press', answered(0, 'bold'))],
  season_goal_reply: [shot('goal-local', answered(1, 'coach')), shot('goal-playoffs', answered(1, 'bold'))],
  season_interview_result: [
    shot('profile-plan', profiled('analyst')), shot('profile-team', profiled('coach')), shot('profile-risk', profiled('bold')),
  ],
  season_first_result: [shot('first-win', played('first', true)), shot('first-loss', played('first', false))],
  season_friday_report: [shot('report-roster', after('full_deal')), shot('report-receipts', after('counter_deal'))],
  season_bench_reply: [
    shot('bench-video', after('video_plan')), shot('bench-sanya', after('bench_talk')),
    shot('bench-press', after('forecheck')), shot('bench-pairs', after('read_ice')),
  ],
  season_final_result: [shot('final-win', played('final', true)), shot('final-loss', played('final', false))],
  season_sponsor_close: [shot('sponsor-amend', after('full_deal')), shot('sponsor-banner', after('counter_deal'))],
  season_shadow_close: [shot('shadow-statement', after('witness'))],
  season_end_sanya: [
    shot('kirill-schedule', after('kirill_cover')), shot('kirill-practice', after('kirill_mornings')),
    shot('kirill-teammates', after('kirill_bench')),
  ],
  season_kids_return: [shot('junior-ice', after('repair'))],
};
