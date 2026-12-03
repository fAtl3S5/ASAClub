import { useEffect, useState } from 'react';
import { membershipApi, type MembershipStats } from '../../api/client';

function Cell({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: 10, borderRadius: 12, background: 'var(--card2, rgba(110,150,255,.08))' }}>
      <span style={{ fontSize: 11, color: 'var(--text2)' }}>{label}</span>
      <b style={{ fontSize: 18, fontFamily: 'Oswald, sans-serif' }}>{value}</b>
      {hint && <span style={{ fontSize: 11, color: 'var(--text2)' }}>{hint}</span>}
    </div>
  );
}

/** Воронка из приложения: показали экран «Купить подписку» → нажали → оформили подписку. Только для админа. */
export default function MembershipFunnelCard() {
  const [s, setS] = useState<MembershipStats | null>(null);

  useEffect(() => {
    membershipApi.stats().then(setS).catch(() => setS(null));
  }, []);

  if (!s) return null;
  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>Воронка подписки из приложения</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
        <Cell label="Показали экран" value={s.shown_users} hint="атлетов" />
        <Cell label="Нажали «Купить»" value={s.clicked_users} hint={`${s.click_pct}% от показов`} />
        <Cell label="Подписались" value={s.converted_users} hint={`${s.conversion_pct}% от нажатий`} />
      </div>
      <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 6 }}>За 30 дней подписались после перехода из приложения: {s.converted_last_30d}</div>
    </div>
  );
}
