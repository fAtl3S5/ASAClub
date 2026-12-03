import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, type LucideIcon } from 'lucide-react';
import SportHeader from './SportHeader';
import { findFunction } from '../health/catalog';
import '../asa-hut-theme.css';
import '../hut-functions.css';

export function ToolEmblem({ icon: Glyph, color }: { icon: LucideIcon; color: string }) {
  return <span className="fn-emblem" style={{ '--fn-accent': color } as CSSProperties} aria-hidden="true"><Glyph size={26} strokeWidth={1.8} preserveAspectRatio="xMidYMid meet" data-ico={(Glyph as { displayName?: string }).displayName} /></span>;
}

export default function FunctionToolHeader({ id, backTo, description, compact = false }: { id: string; backTo?: string; description?: string; compact?: boolean }) {
  const entry = findFunction(id);
  if (!entry) return null;
  const { group, tool } = entry;
  const backLabel = backTo === '/routine' ? 'Рутина' : group.title;
  return <>{!compact && <SportHeader />}<div className={'fn-tool-top ah-head' + (compact ? ' state-tool-top' : '')} style={{ '--fn-accent': group.color, '--gc': group.color } as CSSProperties}>
    <Link className="fn-back ah-back" to={backTo ?? '/functions/' + group.id} aria-label={'Назад: ' + backLabel} title={backLabel}><ArrowLeft size={18} aria-hidden="true" /></Link>
    <header className="fn-measure-heading">
      <div><span className="ah-kicker">{group.title}</span><h1 className="ah-title">{tool.title}</h1><p className="ah-sub">{description ?? tool.detail}</p></div>
      <ToolEmblem icon={tool.icon} color={group.color} />
    </header>
  </div></>;
}
