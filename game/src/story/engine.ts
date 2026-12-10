import { CHAPTERS, chapterOf, seasonChapter, type StoryChapter } from './chapters';
import { STORY, fillText, type StoryChoice, type StoryScene } from './script';
import { INTERVIEW_GEAR, MANAGER_STYLES, managerStyle } from './foundingProfile';
import type { StoryFlags, StoryMatch, StorySave } from './storage';

export type ResolvedScene = {
  scene: StoryScene;
  text: string;
  choices: StoryChoice[];
  chapter: StoryChapter;
  progress: number;
};

/** Soft gate on a choice: hide if the save does not match. */
export function choiceAllowed(choice: StoryChoice, flags: StoryFlags, history: string[]): boolean {
  const need = choice.require;
  if (!need) return true;
  if (need.flag) {
    const v = flags[need.flag as keyof StoryFlags];
    if (need.equals !== undefined) return v === need.equals;
    if (need.min != null && typeof v === 'number') return v >= need.min;
    return Boolean(v);
  }
  if (need.history) return history.includes(need.history);
  if (need.notHistory) return !history.includes(need.notHistory);
  return true;
}

export function campaignProgress(sceneId: string): number {
  const ids = Object.keys(STORY);
  const i = ids.indexOf(sceneId);
  if (i < 0) return 0;
  return Math.round(((i + 1) / ids.length) * 100);
}

export function resolveScene(save: StorySave): ResolvedScene {
  const scene = STORY[save.sceneId] || STORY.offer;
  const chapter = scene.chapter ? seasonChapter(scene.chapter) : chapterOf(scene.id);
  const history = save.history || [];
  const choices = (scene.choices || []).filter((c) => choiceAllowed(c, save.flags, history));
  const text = fillText(applyFoundingDetails(applyEcho(scene.text, save.flags, history), save), save.heroName, save.heroLast, save.clubName);
  return {
    scene,
    text,
    choices,
    chapter,
    progress: scene.chapter ? (chapter.n / Object.keys(CHAPTERS).length) * 100 : campaignProgress(scene.id),
  };
}

function scoreLine(match: StoryMatch): string {
  return `${match.opponent}: ${match.score.join(':')} — ${match.won ? 'выиграли' : 'проиграли'}.`;
}

function applyFoundingDetails(text: string, save: StorySave): string {
  if (!save.sceneId.startsWith('season_')) return text;
  const style = managerStyle(save.interview ?? []);
  const items = INTERVIEW_GEAR.filter(item => save.gear?.includes(item.id));
  const first = save.matches?.first;
  const final = save.matches?.final;
  const history = save.history ?? [];
  const [tactic, goal] = save.interview ?? [];
  return text.replace(/\{(ВещиНаСобеседовании|РеакцияНаСобеседовании|ПервыйМатч|ПоследнийМатч|ПоследнееСловоСани|ПятничныйОтчёт|ОтветПроТактику|ОтветПроЦель|ОтветПередМатчем)\}/g, (_, key: string) => {
    switch (key) {
      case 'ВещиНаСобеседовании': return items.map(item => item.reaction).join('\n') || 'Налегке? Тем лучше, на столе и так ничего не помещается.';
      case 'РеакцияНаСобеседовании': return MANAGER_STYLES[style].reaction;
      case 'ОтветПроТактику': return tactic === 'analyst'
        ? 'Ладно. Вот их центр, вот наш защитник. Передвинули. А теперь попробуй теми же словами объяснить это Усатому за десять секунд.'
        : tactic === 'coach'
          ? 'Тайм-аут, хорошо. Только не надо в него читать лекцию. Тридцать секунд: половину пьём, половину слушаем.'
          : tactic === 'bold'
            ? 'Ещё и прессинг на уставших ногах? Смело. Если не успеем на смену, я в раздевалку первым не захожу.'
            : 'На доске-то легко. Я на ней ни разу не проиграл.';
      case 'ОтветПроЦель': return goal === 'analyst'
        ? 'Состав на второй год? Вот об этом мне раньше обычно говорили, когда уже деньги на первый кончились.'
        : goal === 'coach'
          ? 'Местные — хорошо. Они хотя бы знают, как с катка после десяти уехать.'
          : goal === 'bold'
            ? 'Плей-офф, записал. Если за билетами правда встанут в очередь, Усатого за кассу посажу. Посмотрим, кто дольше простоит.'
            : 'Хорошо. Тогда тебе ещё один случай с натуры.';
      case 'ОтветПередМатчем':
        if (history.includes('video_plan')) return 'Они первый пас под левый борт отдают, верно. Покажи ребятам один раз. Два не надо: на втором наш вратарь уснёт.';
        if (history.includes('bench_talk')) return 'Саня, твои две минуты. Колонку пока трогать не надо, пусть слышат тебя. Да, я сам только что это сказал.';
        if (history.includes('forecheck')) return 'Давим. Но только если второй успевает за первым. Один в чужой зоне — это не прессинг, это прогулка.';
        if (history.includes('read_ice')) return 'Договорились. До первого перерыва ничего не ломаем. После — если понадобится, я сам переставлю пары.';
        return 'Короткие так короткие. Если кто-то второй круг по площадке начнёт, пусть хоть мне помашет, чтоб я знал, что это экскурсия.';
      case 'ПервыйМатч': return first ? `${scoreLine(first)} ${first.won ? 'Только не пиши в отчёте, что теперь всех обыграем.' : 'Завтра начнём с того, как выходим из своей зоны.'}` : 'Протокола пока нет. Оставим счёт пустым, додумывать не будем.';
      case 'ПоследнийМатч': return final ? `${scoreLine(final)} ${final.won ? 'На трибуне ещё не расходятся, слышишь?' : 'Парни остались у борта. Раньше после такого уже сидели бы в автобусе.'}` : 'Первый круг закрыт. В отчёт запишем, на что клуб реально потратился. Счёт, которого у нас нет, оставим пустым.';
      case 'ПоследнееСловоСани': return history.includes('kirill_mornings')
        ? 'Кирилл просил оставить утренний лёд. Говорит, ещё пас с неудобной руки поставим. Я к семи, конечно, вставать не собирался до пенсии. Ладно. Завтра будильник поставлю.'
        : history.includes('kirill_cover')
          ? 'Кирилл просил скинуть расписание на следующую неделю. Сказал, теперь сам предупредит, если не успевает.'
          : history.includes('kirill_bench')
            ? 'Запасной сегодня попросил Кирилла остаться после тренировки. Хотят вместе разобрать углы. Не я попросил, сам.'
            : final ? 'Лавка после игры ещё минут десять не расходилась. Это у нас давно так не было.'
              : 'Ребята попросили оставить лёд на понедельник. В первый раз за сезон мне не пришлось их уговаривать.';
      case 'ПятничныйОтчёт': return history.includes('full_deal')
        ? 'Роман отчёт получил. Теперь хочет список на матч с племянником в первой тройке. Я ему сказал: список у тренера. В следующий раз пойдём к Роману вместе — этот пункт договора надо менять.'
        : history.includes('counter_deal')
          ? 'Роман позвонил по отчёту. Я ждал вопроса про племянника. Спросил, почему в смете два раза доставка. И ведь правда два раза. Больше ни слова про тройки.'
          : 'Отчёт всё равно положи мне на стол. Дальше будем искать деньги, но сначала нужно понять, сколько мы готовы потратить до Нового года.';
      default: return '';
    }
  });
}

/** Inline echoes: {{if:sanya_ally|…|…}} and {{pick:lynx|…}}. */
function applyEcho(text: string, flags: StoryFlags, history: string[]): string {
  let out = text;
  out = out.replace(/\{\{if:([a-z_]+)\|([^}|]*)\|([^}]*)\}\}/g, (_, flag: string, yes: string, no: string) => {
    const v = flags[flag as keyof StoryFlags];
    return v ? yes : no;
  });
  out = out.replace(/\{\{pick:([a-z]+)\|([^}]*)\}\}/g, (_, pick: string, line: string) => (
    flags.first_pick === pick ? line : ''
  ));
  out = out.replace(/\{\{had:([a-z0-9_]+)\|([^}|]*)\|([^}]*)\}\}/g, (_, id: string, yes: string, no: string) => (
    history.includes(id) ? yes : no
  ));
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

export function meterLabel(flags: StoryFlags) {
  return [
    { key: 'trust', name: 'Доверие', value: flags.trust },
    { key: 'rep', name: 'Репутация', value: flags.rep },
    { key: 'form', name: 'Игра', value: flags.form },
    { key: 'money', name: 'Касса', value: flags.money },
  ] as const;
}

export function storyAmbient(bg?: string): 'night' | 'arena' | 'locker' | 'office' | 'ice' {
  if (bg === 'arena' || bg === 'ice' || bg === 'locker' || bg === 'office') return bg;
  return 'night';
}
