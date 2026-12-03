import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';

export default function MetricDial({ label, value, note, to, tone, icon }: {
  label: string; value: number | null; note: string; to: string; tone: string; icon: string;
}) {
  const circumference = 2 * Math.PI * 47;
  const sweep = circumference * .78;
  const progress = value === null ? 0 : Math.max(0, Math.min(100, value)) / 100;
  return <Link to={to} className="metric-dial" style={{ '--dial-color': tone } as CSSProperties}>
    <div className="metric-dial-face">
      <svg viewBox="0 0 112 112" aria-hidden="true">
        <circle cx="56" cy="56" r="47" fill="none" stroke="#17304a" strokeWidth="8" strokeLinecap="round" strokeDasharray={sweep + ' ' + circumference} transform="rotate(129.6 56 56)" />
        {value !== null && <circle cx="56" cy="56" r="47" fill="none" stroke={tone} strokeWidth="8" strokeDasharray={sweep * progress + ' ' + circumference} transform="rotate(129.6 56 56)" />}
      </svg>
      <span className="metric-dial-value">{value === null ? '—' : Math.round(value)}{value !== null && <small>%</small>}</span>
      <span className="metric-dial-icon"><Icon name={icon} size={16} /></span>
    </div>
    <b>{label}</b><small>{note}</small>
  </Link>;
}
