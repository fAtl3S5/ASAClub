import { useEffect, useState } from 'react';
import { api } from '../api/client';
import Icon from '../components/Icon';
import SportHeader from '../components/SportHeader';

type CareerData = Awaited<ReturnType<typeof api.career>>;

/** «Путь игрока» — сюжетная карьера: главы и этапы, открываются по порядку. */
export default function Career() {
  const [data, setData] = useState<CareerData | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = () => { api.career().then(setData).catch(e => setError(e.message)); };
  useEffect(() => { load(); }, []);

  async function claim(key: string) {
    setBusy(key); setError(''); setMsg('');
    try {
      const r = await api.careerClaim(key);
      setMsg(`+${r.reward} ₳ — награда получена!`);
      load();
    } catch (e: any) { setError(e.message); }
    finally { setBusy(null); }
  }

  if (!data) {
    return <div className="insignia-page insignia-career asa-hut hut-home" role={error ? 'alert' : 'status'} style={{ padding: 30, textAlign: 'center', color: 'var(--text2)' }}>
      {error || 'Загрузка…'}
    </div>;
  }

  const pct = data.total ? Math.round(data.claimed / data.total * 100) : 0;

  return (
    <div className="insignia-page insignia-career asa-hut hut-home">
      <SportHeader title="Путь игрока" backTo="/home" />

      <div>
        {/* Общий прогресс */}
        <div className="ip-career-summary">
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
            <span>Пройдено этапов: {data.claimed}/{data.total}</span>
            <span className="ip-inline" style={{ color: 'var(--gold)' }}><Icon name="coin" size={21} />{data.coins}</span>
          </div>
          <div className="ip-segments" role="progressbar" aria-label="Пройдено этапов" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>{Array.from({ length: 24 }, (_, i) => <i key={i} data-filled={i < Math.floor(pct * 24 / 100)} />)}</div>
          <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 6, lineHeight: 1.4 }}>
            Выполняй реальные задания — тренировки, замеры, бои — и проходи путь от новичка до легенды академии. Этапы открываются по порядку.
          </div>
        </div>

        {error && <div className="error-box" role="alert" style={{ marginBottom: 10 }} onClick={() => setError('')}>{error}</div>}
        {msg && <div role="status" style={{ textAlign: 'center', color: 'var(--green)', fontWeight: 700, fontSize: 14, marginBottom: 10 }}>{msg}</div>}

        {data.chapters.map((ch, ci) => {
          const chDone = ch.stages.every(s => s.claimed);
          const chLocked = ch.stages.every(s => s.locked);
          return (
            <section className="ip-career-chapter" key={ci} data-locked={chLocked}>
              <div className="ip-career-chapter-heading">
                <span className="ip-step-marker">{chDone ? <Icon name="check" size={20} /> : chLocked ? <Icon name="lock" size={21} /> : ci + 1}</span>
                <span style={{ fontWeight: 800, fontSize: 15, flex: 1 }}>{ch.title}</span>
                {chDone && <span style={{ fontSize: 12, color: 'var(--green)', fontWeight: 700 }}>Пройдена</span>}
              </div>
              <div className="ip-career-stages">
                {ch.stages.map(s => (
                  <div className="ip-career-stage" key={s.key} data-locked={s.locked} data-claimable={s.claimable}>
                    <Icon name={s.claimed ? 'check' : s.locked ? 'lock' : s.boss ? 'battle' : 'target'} size={22} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 700 }}>{s.title}</div>
                      <div style={{ fontSize: 11, color: 'var(--text2)' }}>{s.desc}</div>
                      {!s.claimed && !s.locked && s.target > 1 && (
                        <div style={{ height: 4, borderRadius: 99, background: 'var(--surface2)', overflow: 'hidden', marginTop: 4 }}>
                          <div style={{ height: '100%', width: `${Math.min(100, s.progress / s.target * 100)}%`, background: 'var(--cyan)' }} />
                        </div>
                      )}
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      {s.claimable ? (
                        <button className="btn btn-cyan btn-sm" disabled={busy === s.key} onClick={() => claim(s.key)}>
                          {busy === s.key ? '…' : `Забрать ${s.reward} ₳`}
                        </button>
                      ) : (
                        <span style={{ fontSize: 12, fontWeight: 800, color: s.claimed ? 'var(--green)' : 'var(--gold)' }}>
                          {s.claimed ? 'получено' : `+${s.reward} ₳`}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
