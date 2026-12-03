import { useBack } from '../lib/back';
import Icon from '../components/Icon';
import { ArrowLeft } from 'lucide-react';

export default function SoonPage({
  title,
  subtitle = 'Раздел на доработке — скоро вернётся в приложение.',
  backTo = '/shop',
}: {
  title: string;
  subtitle?: string;
  backTo?: string;
}) {
  const goBack = useBack(backTo);
  return (
    <div className="fade-in" style={{ padding: '32px 14px', textAlign: 'center' }}>
      <div style={{
        background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 18,
        padding: '28px 20px', maxWidth: 360, margin: '0 auto',
      }}>
        <div style={{ marginBottom: 12 }}><Icon name="constructor" size={40} /></div>
        <div style={{ fontWeight: 800, fontSize: 20, marginBottom: 8 }}>{title}</div>
        <span className="badge" style={{ marginBottom: 14, fontSize: 10 }}>СКОРО</span>
        <div style={{ fontSize: 14, color: 'var(--text2)', lineHeight: 1.5, marginBottom: 18 }}>{subtitle}</div>
        <button className="btn btn-ghost" style={{ width: '100%' }} onClick={goBack}>
          <ArrowLeft size={18} /> Назад
        </button>
      </div>
    </div>
  );
}
