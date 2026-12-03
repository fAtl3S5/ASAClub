import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { healthApi } from '../api/health';
import { tools } from '../health/config';
import HealthChart from './HealthChart';
import Icon from './Icon';

const journals = [...Object.entries(tools).map(([kind, tool]) => ({ kind, title: tool.title, icon: tool.icon })),
  { kind: 'cognitive', title: 'Когнитивные упражнения', icon: 'brain' }];

export default function FormJournals() {
  return <section className="fs-journals" aria-labelledby="form-journals-title">
    <h2 id="form-journals-title">Журналы и измерения</h2>
    {journals.map(journal => <Journal key={journal.kind} {...journal} />)}
  </section>;
}

function Journal({ kind, title, icon }: { kind: string; title: string; icon: string }) {
  const [open, setOpen] = useState(false);
  return <details className="fs-journal" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary><Icon name={icon} size={26} detail="full" /><b>{title}</b><Icon name="chevron" size={20} /></summary>
    {open && <JournalHistory kind={kind} />}
  </details>;
}

function JournalHistory({ kind }: { kind: string }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof healthApi.history>> | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let alive = true;
    setError(''); setData(null);
    healthApi.history(kind, 0).then(value => { if (alive) setData(value); })
      .catch(reason => { if (alive) setError(reason.message); });
    return () => { alive = false; };
  }, [kind, retry]);
  return <div className="fs-journal-body">
    {error ? <p role="alert">{error} <button className="sport-text-link" onClick={() => setRetry(value => value + 1)}>Повторить</button></p>
      : !data ? <p role="status">Загружаем журнал…</p>
      : <><p className="fs-journal-count">{data.items.length} записей · {data.truncated ? 'последние записи' : 'за всё время'}</p>
        {data.truncated && <p role="status">Показаны последние 2000 записей. Более ранние записи сохранены в журнале.</p>}
        {data.items.length ? <HealthChart records={data.items} /> : <p className="sport-inline-state">Пока нет записей.</p>}
      </>}
    <Link className="sport-text-link" to={'/health/' + kind}>Открыть журнал<Icon name="arrow" size={18} /></Link>
  </div>;
}
