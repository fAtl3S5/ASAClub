import { useRef, type CSSProperties } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, ChevronRight, Search, SearchX, X } from 'lucide-react';
import SportHeader from '../components/SportHeader';
import { ToolEmblem } from '../components/FunctionToolHeader';
import { functionGroups } from '../health/catalog';
import '../functions-catalog.css';
import '../asa-hut-theme.css';
import '../hut-functions.css';

const tools = functionGroups.flatMap(group => group.tools.map(tool => ({ ...tool, group })));
type CatalogTool = typeof tools[number];


const shortcuts = [
  { id: 'daily', label: 'Состояние', detail: 'Сон и энергия' },
  { id: 'hydration', label: 'Вода', detail: 'Дневной баланс' },
  { id: 'food', label: 'Еда по фото', detail: 'КБЖУ за день' },
] as const;

// Common names supplement the catalog copy without changing tool identities or routes.
const searchAliases: Record<string, string> = {
  recovery: 'отдых готовность восстановление recovery',
  review_shot: 'бросок видео разбор техника кистевой щелчок shot video',
  review_barbell: 'штанга видео разбор скорость грифа присед тяга жим barbell video',
  daily: 'самочувствие сон настроение усталость мониторинг daily sleep',
  cardio: 'pulse heart rate hrv чсс пульс вариабельность сердцебиение',
  pain: 'боль болит дискомфорт pain',
  meal: 'еда питание калории белки жиры углеводы кбжу food nutrition',
  food: 'еда фото камера распознавание калории кбжу дневник food photo',
  hydration: 'вода питье питьевой баланс жидкость water hydration',
  energy: 'калории расход метаболизм энергозатраты bmr mifflin katch',
  nutrition: 'рацион питание меню план nutrition',
  body: 'вес шаги масса body weight steps',
  bodyfat: 'жир состав тела body fat rfm navy',
  strength: 'сила вес максимум повторение 1пм 1rm epley brzycki',
  mobility: 'подвижность гибкость суставы растяжка mobility',
  reaction: 'реакция скорость внимание reaction',
  sequence: 'память внимание клетки последовательность memory sequence',
  numbers: 'память внимание числа цифры memory numbers',
  habits: 'привычки отметки habits',
  lab: 'анализы кровь лаборатория результаты lab blood',
  supplement: 'бады добавки витамины расписание supplement',
  caffeine: 'кофе чай кофеин caffeine coffee',
  tobacco: 'курение сигареты никотин табак tobacco nicotine',
};

function normalize(value: string) {
  return value.normalize('NFKC').toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function toolCount(count: number) {
  const last = count % 10, lastTwo = count % 100;
  return `${count} ${lastTwo >= 11 && lastTwo <= 14 ? 'инструментов' : last === 1 ? 'инструмент' : last >= 2 && last <= 4 ? 'инструмента' : 'инструментов'}`;
}

function ToolLink({ tool, showGroup = false, index = 0 }: { tool: CatalogTool; showGroup?: boolean; index?: number }) {
  return <Link className="fc-tool-link hf-fade" to={tool.path} style={{ '--fn-accent': tool.group.color, '--gc': tool.group.color, '--i': index } as CSSProperties}>
    <ToolEmblem icon={tool.icon} color={tool.group.color} />
    <span className="fc-tool-copy">
      {showGroup && <span className="fc-tool-group">{tool.group.title}</span>}
      <b>{tool.title}</b><small>{tool.detail}</small>
    </span>
    <ChevronRight size={18} aria-hidden="true" />
  </Link>;
}

export default function Functions() {
  const { group: groupId } = useParams();
  const [params, setParams] = useSearchParams();
  const searchInput = useRef<HTMLInputElement>(null);
  const group = functionGroups.find(item => item.id === groupId);
  const query = params.get('q') ?? '';
  const terms = normalize(query).split(' ').filter(Boolean);
  const searching = terms.length > 0;
  const matches = searching ? tools.filter(tool => {
    const haystack = normalize(`${tool.title} ${tool.detail} ${searchAliases[tool.id] ?? ''}`);
    return terms.every(term => haystack.includes(term));
  }) : [];

  function setQuery(value: string) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      if (value) next.set('q', value); else next.delete('q');
      return next;
    }, { replace: true });
  }

  function clearSearch() {
    setQuery('');
    searchInput.current?.focus();
  }

  return <div className="sport-page functions-page functions-catalog asa-hut hf hf-catalog"><SportHeader />
    {groupId ? <div className="fc-group" style={{ '--fn-accent': group?.color ?? '#63d2ff', '--gc': group?.color ?? '#63d2ff' } as CSSProperties}>
      <Link className="fc-back ah-back" to="/functions" aria-label="Все функции" title="Все функции"><ArrowLeft size={18} aria-hidden="true" /></Link>
      {group ? <>
        <header className="fc-group-heading">
          <span className="fc-group-art" aria-hidden="true"><group.icon size={30} strokeWidth={1.8} data-ico={(group.icon as { displayName?: string }).displayName} /></span>
          <div><span className="ah-kicker">Функции</span><h1 className="ah-title">{group.title}</h1><p>{group.summary}</p></div>
          <span className="fc-group-count">{toolCount(group.tools.length)}</span>
        </header>
        <nav className="fc-tool-list" aria-label={group.title}>
          {tools.filter(tool => tool.group.id === group.id).map((tool, index) => <ToolLink key={tool.id} tool={tool} index={index} />)}
        </nav>
      </> : <div className="fc-empty"><SearchX size={28} aria-hidden="true" /><h1>Раздел не найден</h1></div>}
    </div> : <>
      <header className="fc-heading"><div><span className="ah-kicker">Инструменты атлета</span><h1 className="ah-title">Функции</h1></div><span>{toolCount(tools.length)}</span></header>
      <form className="fc-search" role="search" aria-label="Поиск инструментов" onSubmit={event => event.preventDefault()}>
        <Search size={19} aria-hidden="true" />
        <input ref={searchInput} type="search" aria-label="Найти инструмент" placeholder="Найти инструмент" value={query}
          autoComplete="off" spellCheck={false} onChange={event => setQuery(event.target.value)}
          onKeyDown={event => { if (event.key === 'Escape' && query) { event.preventDefault(); clearSearch(); } }} />
        {query && <button type="button" onClick={clearSearch} aria-label="Очистить поиск" title="Очистить поиск"><X size={18} aria-hidden="true" /></button>}
      </form>
      {searching ? <section className="fc-results" aria-labelledby="fc-results-heading">
        <div className="fc-section-heading"><h2 id="fc-results-heading">Результаты поиска</h2><span role="status" aria-live="polite" aria-atomic="true">{toolCount(matches.length)}</span></div>
        {matches.length ? <nav className="fc-tool-list" aria-label="Результаты поиска">{matches.map((tool, index) => <ToolLink key={tool.id} tool={tool} showGroup index={index} />)}</nav> :
          <div className="fc-empty"><SearchX size={30} aria-hidden="true" /><h3>Ничего не найдено</h3><p>По запросу «{query.trim()}» нет инструментов.</p><button type="button" className="ah-btn line" onClick={clearSearch}>Сбросить поиск</button></div>}
      </section> : <div className="fc-dashboard">
        <section className="fc-everyday" aria-labelledby="fc-everyday-heading">
          <div className="fc-section-heading"><h2 id="fc-everyday-heading">На каждый день</h2></div>
          <nav className="fc-shortcuts" aria-label="Быстрый доступ">
            {shortcuts.map((shortcut, index) => {
              const tool = tools.find(item => item.id === shortcut.id);
              return tool ? <Link className={'fc-shortcut hf-fade' + (index === 0 ? ' is-lit' : '')} to={tool.path} key={tool.id} aria-label={tool.title} style={{ '--i': index, '--fn-accent': tool.group.color, '--gc': tool.group.color } as CSSProperties}>
                <ToolEmblem icon={tool.icon} color={tool.group.color} />
                <span><b>{shortcut.label}</b><small>{shortcut.detail}</small></span>
                <ChevronRight size={16} aria-hidden="true" />
              </Link> : null;
            })}
          </nav>
        </section>
        <section className="fc-directory" aria-labelledby="fc-directory-heading">
          <div className="fc-section-heading"><h2 id="fc-directory-heading">Все направления</h2><span>{functionGroups.length} разделов</span></div>
          <nav className="fc-categories" aria-label="Категории функций">{functionGroups.map((item, index) =>
            <Link to={'/functions/' + item.id} key={item.id} data-group={item.id} className="fc-category hf-fade" style={{ '--fn-accent': item.color, '--gc': item.color, '--i': index + 3 } as CSSProperties}>
              <span className="fc-category-art" aria-hidden="true"><item.icon size={26} strokeWidth={1.8} data-ico={(item.icon as { displayName?: string }).displayName} /></span>
              <h3>{item.title}</h3><span className="fc-category-tools">{item.tools.map(tool => tool.title).join(' · ')}</span><span className="fc-category-count">{item.tools.length}</span>
              <ArrowUpRight className="fc-category-arrow" size={17} aria-hidden="true" />
            </Link>
          )}</nav>
        </section>
      </div>}
    </>}
  </div>;
}
