// The detail window of one locker item, room or kit option: a dialog over the page with the picture (or colour swatch),
// the facts, one status line and the actions. Opened from a list row; «Примерить» closes it and shows the item in the scene.
import { type ReactNode } from 'react';
import LockerDialog from './LockerDialog';

export type SheetAction = { label: string; onClick: () => void; tone?: 'primary' | 'crystal' | 'ghost'; disabled?: boolean };
export type SheetStatus = { tone: 'ok' | 'warn' | 'muted'; text: string };

type Props = {
  kicker: string;
  title: string;
  art: ReactNode;
  rows: [string, string][];
  status?: SheetStatus;
  actions: SheetAction[];
  onClose: () => void;
};

export default function ItemSheet({ kicker, title, art, rows, status, actions, onClose }: Props) {
  return (
    <LockerDialog title={title} subtitle={kicker} onClose={onClose} className="lk-item-window" footer={
      <div className="lk-detail-act">
        {actions.map(a => (
          <button key={a.label} type="button" className={`lk-btn ${a.tone === 'crystal' ? 'lk-btn-crystal' : a.tone === 'ghost' ? 'lk-btn-ghost' : 'lk-btn-primary'}`}
            disabled={a.disabled} onClick={a.onClick}>{a.label}</button>
        ))}
      </div>
    }>
        <div className="lk-detail-art">{art}</div>
        <dl className="lk-detail-rows">
          {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
        {status && <p className={`lk-detail-status lk-status-${status.tone}`}>{status.text}</p>}
    </LockerDialog>
  );
}
