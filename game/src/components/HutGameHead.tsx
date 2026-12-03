import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Celebration from './Celebration';
import '../asa-hut-theme.css';
import '../hut-games.css';

/** Arena header for the small games: back square, kicker, Oswald title, actions on the right. */
export default function HutGameHead({ title, kicker, back = '/play', backLabel = 'К играм', children }: {
  title: string; kicker: string; back?: string; backLabel?: string; children?: ReactNode;
}) {
  return <header className="ah-head hg-head">
    <Link className="ah-back" to={back} aria-label={backLabel} title={backLabel}><ArrowLeft size={20} /></Link>
    <div className="hg-head-copy"><span className="ah-kicker">{kicker}</span><h1 className="ah-title">{title}</h1></div>
    {children && <div className="hg-head-actions">{children}</div>}
  </header>;
}

/** One result card for every game: gold for a win, subdued for a loss. Revealed once, in order. */
export function HutResult({ tone, kicker, title, detail, children }: {
  tone: 'win' | 'loss' | 'draw'; kicker?: string; title: string; detail?: ReactNode; children?: ReactNode;
}) {
  return <section className="hg-result" data-tone={tone} aria-label={title}>
    {tone === 'win' && <Celebration />}
    <span className="hg-result-kicker">{kicker ?? (tone === 'win' ? 'Финальная сирена' : tone === 'loss' ? 'Матч окончен' : 'Равный счёт')}</span>
    <h2 className="hg-result-title">{title}</h2>
    <i className="hg-result-rule" aria-hidden="true" />
    {detail && <p className="hg-result-detail">{detail}</p>}
    {children && <div className="hg-result-actions">{children}</div>}
  </section>;
}
