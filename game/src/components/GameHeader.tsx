import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import './game-header.css';

export default function GameHeader({ title, subtitle, back = '/play', backLabel = 'К играм', children }: {
  title: string; subtitle: string; back?: string; backLabel?: string; children?: ReactNode;
}) {
  return <header className="game-heading">
    <Link className="game-icon-button" to={back} aria-label={backLabel} title={backLabel}><ArrowLeft size={20} /></Link>
    <div className="game-heading-copy"><h1>{title}</h1><p>{subtitle}</p></div>
    {children && <div className="game-heading-actions">{children}</div>}
  </header>;
}
