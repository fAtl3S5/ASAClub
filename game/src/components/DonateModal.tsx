import { useEffect, useState } from 'react';
import { api, DonatePackage } from '../api/client';
import Icon from './Icon';

/**
 * Покупка монет за Telegram Stars.
 * Выбор пакета → createInvoiceLink на бэке → WebApp.openInvoice →
 * монеты начисляет door-бот по successful_payment.
 */
export default function DonateModal({ onClose, onPaid }: {
  onClose: () => void;
  onPaid?: () => void;
}) {
  const [packages, setPackages] = useState<DonatePackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [paidCoins, setPaidCoins] = useState<number | null>(null);

  useEffect(() => {
    api.donatePackages()
      .then(setPackages)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  async function buy(pkg: DonatePackage) {
    setBuying(pkg.key);
    setError('');
    try {
      const res = await api.donateInvoice(pkg.key);
      const tg = window.Telegram?.WebApp;
      if (tg?.openInvoice) {
        tg.openInvoice(res.invoice_link, (status) => {
          setBuying(null);
          if (status === 'paid') {
            setPaidCoins(pkg.coins);
            onPaid?.();
          } else if (status === 'failed') {
            setError('Ошибка оплаты — звёзды не списаны. Попробуй ещё раз.');
          }
          // cancelled — просто закрываем без ошибки
        });
      } else {
        // Вне Telegram — открываем ссылку как fallback
        window.open(res.invoice_link, '_blank');
        setBuying(null);
      }
    } catch (e: any) {
      setError(e.message);
      setBuying(null);
    }
  }

  // Успешная оплата
  if (paidCoins != null) {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-sheet fade-in" onClick={e => e.stopPropagation()} style={{ textAlign: 'center' }}>
          <div style={{ marginBottom: 12 }}><Icon name="check" size={52} /></div>
          <div style={{ fontWeight: 800, fontSize: 20, marginBottom: 8 }}>Покупка прошла успешно!</div>
          <div style={{ color: 'var(--text2)', fontSize: 14, marginBottom: 20 }}>
            На баланс начислено <b style={{ color: 'var(--gold)' }}>{paidCoins} ₳</b>
          </div>
          <button className="btn btn-cyan" style={{ width: '100%' }} onClick={onClose}>Отлично!</button>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet fade-in" onClick={e => e.stopPropagation()} style={{ textAlign: 'left' }}>
        <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 4, textAlign: 'center' }}><Icon name="star" size={20} /> Купить монеты</div>
        <div style={{ fontSize: 13, color: 'var(--text2)', textAlign: 'center', marginBottom: 14 }}>
          Оплата через Telegram Stars — монеты начисляются сразу
        </div>

        {error && <div className="error-box" style={{ marginBottom: 10 }} onClick={() => setError('')}>{error}</div>}
        {loading && <div style={{ textAlign: 'center', color: 'var(--text2)', padding: '14px 0' }}>Загружаем...</div>}

        {packages.map(pkg => (
          <button
            key={pkg.key}
            aria-label={`${pkg.title}: ${pkg.coins} монет за ${pkg.stars} Telegram Stars`}
            onClick={() => buy(pkg)}
            disabled={buying !== null}
            style={{
              display: 'flex', alignItems: 'center', gap: 12, width: '100%',
              padding: '12px 14px', marginBottom: 8,
              background: 'var(--surface)', border: '1px solid var(--border)',
              borderRadius: 14, cursor: 'pointer', color: 'var(--text)', textAlign: 'left',
              opacity: buying && buying !== pkg.key ? 0.5 : 1,
            }}
          >
            <Icon name="coin" size={26} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 800, fontSize: 15 }}>{pkg.title}</div>
              <div style={{ fontSize: 13, color: 'var(--gold)', fontWeight: 700, marginTop: 2 }}>
                {pkg.coins} ₳
              </div>
            </div>
            <span style={{
              background: 'rgba(255,184,0,0.12)', border: '1px solid rgba(255,184,0,0.3)',
              borderRadius: 10, padding: '6px 12px', fontWeight: 800, fontSize: 14,
              color: 'var(--gold)', flexShrink: 0,
            }}>
              {buying === pkg.key ? '...' : <>{pkg.stars} <Icon name="star" size={16} /></>}
            </span>
          </button>
        ))}

        <button className="btn btn-ghost" style={{ marginTop: 6, width: '100%' }} onClick={onClose}>Закрыть</button>
      </div>
    </div>
  );
}
