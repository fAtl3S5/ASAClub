import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import Icon from '../components/Icon';

// Тренерский дашборд лайв-замеров: последние детальные сессии игроков с разбором
// техники (поповторный таймлайн, темп фаз, асимметрия, усталость, инсайты).

const EX_LABEL: Record<string, string> = {
  pushups: 'Отжимания', pullups: 'Подтягивания', squats: 'Приседания', plank: 'Планка',
};

function timeAgo(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso).getTime();
  const min = Math.floor((Date.now() - d) / 60000);
  if (min < 1) return 'только что';
  if (min < 60) return `${min} мин назад`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} ч назад`;
  return `${Math.floor(h / 24)} дн назад`;
}

function Detail({ d }: { d: any }) {
  if (!d) return <div style={{ fontSize: 12, color: 'var(--text2)', padding: '6px 0' }}>Разбор недоступен (старая сессия).</div>;
  const rep = d.repLog || [];
  return (
    <div style={{ paddingTop: 8 }}>
      {/* инсайты */}
      {Array.isArray(d.insights) && d.insights.length > 0 && (
        <div style={{ background: 'var(--surface2)', borderRadius: 10, padding: '10px 12px', marginBottom: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}> Разбор</div>
          {d.insights.map((t: string, i: number) => (
            <div key={i} style={{ display: 'flex', gap: 6, fontSize: 12, lineHeight: 1.45, padding: '2px 0', color: i === 0 ? 'var(--text)' : 'var(--text2)' }}>
              <Icon name={i === 0 ? 'dot' : 'arrow'} size={16} /><span>{t}</span>
            </div>
          ))}
        </div>
      )}
      {/* поповторный таймлайн */}
      {rep.length > 0 && (
        <div style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}> По повторам</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 60, overflowX: 'auto' }}>
            {rep.map((r: any) => (
              <div key={r.i} title={`#${r.i}: глубина ${r.depth}%${r.fault ? ' · ' + r.fault : ''}`}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, minWidth: 16 }}>
                <div style={{ width: 12, height: `${Math.max(6, Math.min(48, r.depth * 0.48))}px`, borderRadius: 3,
                  background: r.good ? 'var(--green)' : 'var(--red)' }} />
                <span style={{ fontSize: 8, color: 'var(--text2)' }}>{r.i}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {/* метрики */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12 }}>
        {d.tempo && <Chip label="Темп" value={`Вниз ${d.tempo.ecc}с / вверх ${d.tempo.con}с`} />}
        {typeof d.avgAmp === 'number' && <Chip label="Ср. глубина" value={`${d.avgAmp}%`} />}
        {typeof d.speed === 'number' && d.speed > 0 && <Chip label="Скорость" value={`${d.speed}/мин`} />}
        {d.asymmetry && <Chip label="Асимметрия" value={`${d.asymmetry.weak} −${d.asymmetry.deg}°`} warn />}
        {d.fatigue && <Chip label="Усталость" value={`−${d.fatigue.drop}%`} warn />}
        {d.model3D && <Chip label="Модель" value="3D" />}
      </div>
      {/* ошибки */}
      {Array.isArray(d.faults) && d.faults.length > 0 && (
        <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text2)' }}>
          Ошибки: {d.faults.map((f: any) => `${f.name} ×${f.count}`).join(' · ')}
        </div>
      )}
    </div>
  );
}

function Chip({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div style={{ background: warn ? 'rgba(255,80,80,0.12)' : 'var(--surface2)', borderRadius: 8, padding: '5px 9px' }}>
      <span style={{ color: 'var(--text2)' }}>{label}: </span>
      <span style={{ fontWeight: 700, color: warn ? 'var(--red)' : 'var(--text)' }}>{value}</span>
    </div>
  );
}

export default function TrainerMeasures() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [openId, setOpenId] = useState<number | null>(null);

  useEffect(() => {
    api.lmTrainerRecent(50)
      .then(r => setRows(r || []))
      .catch(e => setErr(e?.message || 'Доступно только тренерам'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="fade-in" style={{ padding: 16, maxWidth: 640, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <button className="btn btn-ghost" aria-label="Назад" style={{ padding: '6px 12px' }} onClick={() => navigate('/live-measure')}><Icon name="arrow" size={20} style={{ transform: 'rotate(180deg)' }} /></button>
        <h2 style={{ margin: 0, fontSize: 20 }}>Разбор замеров</h2>
      </div>

      {loading && <div style={{ color: 'var(--text2)', textAlign: 'center', padding: 30 }}>Загрузка…</div>}
      {err && !loading && <div style={{ color: 'var(--red)', textAlign: 'center', padding: 30 }}>{err}</div>}
      {!loading && !err && rows.length === 0 && (
        <div style={{ color: 'var(--text2)', textAlign: 'center', padding: 30 }}>
          Пока нет сессий с разбором. Как только игроки сделают замеры упражнений — они появятся здесь.
        </div>
      )}

      {rows.map(r => (
        <div key={r.id} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px 14px', marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
            onClick={() => setOpenId(openId === r.id ? null : r.id)}>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 800, fontSize: 15 }}>{r.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text2)' }}>
                {EX_LABEL[r.exercise] || r.exercise} · {r.exercise === 'plank' ? `${r.duration_sec}с` : `${r.reps} повт.`} · {timeAgo(r.created_at)}
              </div>
            </div>
            <div style={{ padding: '3px 10px', borderRadius: 20, fontWeight: 800, fontSize: 13,
              background: r.grade === 'A' ? 'rgba(0,230,118,0.15)' : r.grade === 'D' ? 'rgba(255,80,80,0.15)' : 'rgba(0,200,240,0.12)',
              color: r.grade === 'A' ? 'var(--green)' : r.grade === 'D' ? 'var(--red)' : 'var(--cyan)' }}>
              {r.grade || '—'} · {r.quality}%
            </div>
            <Icon name="chevron" size={16} style={{ transform: `rotate(${openId === r.id ? -90 : 90}deg)` }} />
          </div>
          {openId === r.id && <Detail d={r.detail} />}
        </div>
      ))}
    </div>
  );
}
