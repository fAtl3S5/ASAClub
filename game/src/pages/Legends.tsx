import Icon from '../components/Icon';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';

type Status = Awaited<ReturnType<typeof api.legendsStatus>>;

/** Древняя арка ASA — золотые врата Зала легенд. */
function Gate({ open }: { open: boolean }) {
  const uid = open ? 'op' : 'cl';
  return (
    <svg viewBox="0 0 240 224" style={{ width: '100%', maxWidth: 320, display: 'block', margin: '0 auto', filter: open ? 'drop-shadow(0 0 26px rgba(255,200,60,0.55))' : 'none' }}>
      <defs>
        <linearGradient id={`gold-${uid}`} x1="0" y1="0" x2="0" y2="1">
          {open
            ? (<><stop offset="0" stopColor="#ffe89a" /><stop offset="0.5" stopColor="#ffcb45" /><stop offset="1" stopColor="#d99a1e" /></>)
            : (<><stop offset="0" stopColor="#7a7f8c" /><stop offset="0.5" stopColor="#5c616d" /><stop offset="1" stopColor="#44474f" /></>)}
        </linearGradient>
        <linearGradient id={`door-${uid}`} x1="0" y1="0" x2="0" y2="1">
          {open
            ? (<><stop offset="0" stopColor="#fff3c4" /><stop offset="1" stopColor="#ffbe3d" /></>)
            : (<><stop offset="0" stopColor="#20242e" /><stop offset="1" stopColor="#12151c" /></>)}
        </linearGradient>
      </defs>
      {(() => { const gold = `url(#gold-${uid})`; const edge = open ? 'rgba(120,70,0,0.35)' : 'rgba(0,0,0,0.35)'; return (<>
      {/* ступени */}
      <rect x="18" y="204" width="204" height="12" rx="4" fill={gold} />
      <rect x="34" y="192" width="172" height="12" rx="4" fill={gold} opacity="0.92" />
      <rect x="50" y="182" width="140" height="10" rx="3" fill={gold} opacity="0.85" />

      {/* базы колонн */}
      <rect x="52" y="168" width="34" height="16" rx="3" fill={gold} />
      <rect x="154" y="168" width="34" height="16" rx="3" fill={gold} />
      {/* колонны с каннелюрами */}
      <rect x="58" y="74" width="22" height="96" rx="4" fill={gold} stroke={edge} strokeWidth="1" />
      <rect x="160" y="74" width="22" height="96" rx="4" fill={gold} stroke={edge} strokeWidth="1" />
      {[63, 69, 75].map(x => <line key={'l' + x} x1={x} y1="80" x2={x} y2="164" stroke={edge} strokeWidth="1.4" />)}
      {[165, 171, 177].map(x => <line key={'r' + x} x1={x} y1="80" x2={x} y2="164" stroke={edge} strokeWidth="1.4" />)}
      {/* капители */}
      <rect x="50" y="64" width="38" height="12" rx="3" fill={gold} />
      <rect x="152" y="64" width="38" height="12" rx="3" fill={gold} />

      {/* антаблемент (балка) */}
      <rect x="42" y="52" width="156" height="14" rx="3" fill={gold} stroke={edge} strokeWidth="1" />
      {/* фронтон-треугольник */}
      <path d="M34 52 L120 8 L206 52 Z" fill={gold} stroke={edge} strokeWidth="1.5" strokeLinejoin="round" />
      {/* плашка с ASA — тёмный фон, читаемо в любом состоянии */}
      <rect x="86" y="28" width="68" height="20" rx="5" fill="#12151c" opacity="0.92" />
      <text x="120" y="43" textAnchor="middle" fontSize="15" fontWeight="900" letterSpacing="2"
        fill={open ? '#ffd24a' : '#c9ccd4'} fontFamily="Georgia, 'Times New Roman', serif">ASA</text>

      {/* дверной проём */}
      <rect x="88" y="76" width="64" height="106" rx="5" fill={`url(#door-${uid})`} stroke={gold} strokeWidth="2.5" />
      <line x1="120" y1="76" x2="120" y2="182" stroke={gold} strokeWidth="1.5" opacity="0.55" />
      {open && <g transform="translate(103 116)" opacity="0.9"><Icon name="legends" size={34} detail="lite" /></g>}

      {/* замок (кастомный) — только когда закрыто */}
      {!open && (<g>
        {/* дужка */}
        <path d="M108 126 v-8 a12 12 0 0 1 24 0 v8" fill="none" stroke="#c9ccd4" strokeWidth="5" strokeLinecap="round" />
        {/* корпус */}
        <rect x="102" y="126" width="36" height="30" rx="6" fill="#c9ccd4" stroke="#9aa0ab" strokeWidth="1.5" />
        {/* скважина */}
        <circle cx="120" cy="138" r="3.6" fill="#3a3d45" />
        <rect x="118.4" y="139" width="3.2" height="9" rx="1.4" fill="#3a3d45" />
      </g>)}
      </>); })()}
    </svg>
  );
}

export default function Legends() {
  const navigate = useNavigate();
  const [st, setSt] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [claimed, setClaimed] = useState<{ coins: number } | null>(null);
  const [err, setErr] = useState('');

  const load = () => { api.legendsStatus().then(setSt).catch(() => {}); };
  useEffect(load, []);

  async function claim() {
    setBusy(true); setErr('');
    try {
      const r = await api.legendsClaim();
      setClaimed({ coins: r.prize_coins });
      load();
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  }

  if (!st) return <div className="loading"><div className="spinner" /><span>Загружаем…</span></div>;

  const pct = Math.min(100, Math.round((st.xp / st.threshold) * 100));
  const left = Math.max(0, st.threshold - st.xp);

  return (
    <div className="fade-in">
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate(-1)} style={{ borderRadius: 10 }}><Icon name="chevron" size={16} detail="lite" style={{ transform: 'rotate(180deg)' }} /></button>
        <Icon name="legends" size={16} detail="lite" /> Зал легенд ASA
      </div>

      <div style={{ padding: '10px 16px 0' }}>
        <div style={{
          background: st.unlocked
            ? 'linear-gradient(160deg, rgba(255,200,60,0.18), rgba(120,80,0,0.10))'
            : 'linear-gradient(160deg, rgba(255,255,255,0.04), var(--surface))',
          border: '1px solid ' + (st.unlocked ? 'var(--gold)' : 'var(--border)'),
          borderRadius: 20, padding: '18px 16px 20px',
        }}>
          <Gate open={st.unlocked} />

          <div style={{ textAlign: 'center', marginTop: 8 }}>
            {st.unlocked ? (
              <>
                <div style={{ fontWeight: 900, fontSize: 20 }}>Ты — легенда ASA <Icon name="trophy" size={20} detail="lite" /></div>
                <div style={{ fontSize: 13, color: 'var(--text2)', marginTop: 4 }}>
                  Врата открыты. Ты в элите атлетов академии.
                </div>
              </>
            ) : (
              <>
                <div style={{ fontWeight: 900, fontSize: 18 }}>Врата закрыты</div>
                <div style={{ fontSize: 13, color: 'var(--text2)', marginTop: 4, lineHeight: 1.5 }}>
                  Зал легенд открывается атлетам с <b>{st.threshold.toLocaleString('ru')} XP</b>.
                  Тебе осталось набрать <b style={{ color: 'var(--gold)' }}>{left.toLocaleString('ru')} XP</b>.
                </div>
                <div style={{ background: 'var(--surface2)', borderRadius: 99, height: 10, overflow: 'hidden', marginTop: 12 }}>
                  <div style={{ height: '100%', borderRadius: 99, background: 'linear-gradient(90deg, var(--gold), #ff9d2a)', width: `${pct}%`, transition: 'width .5s' }} />
                </div>
                <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 6 }}>{st.xp.toLocaleString('ru')} / {st.threshold.toLocaleString('ru')} XP ({pct}%)</div>
              </>
            )}
          </div>
        </div>

        {/* Приз за первый вход */}
        {st.unlocked && !st.prize_claimed && (
          <div style={{ marginTop: 14, background: 'var(--surface)', border: '1px solid var(--gold)', borderRadius: 16, padding: '14px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: 30 }}><Icon name="gift" size={30} detail="lite" /></div>
            <div style={{ fontWeight: 800, fontSize: 16, marginTop: 4 }}>Открой врата и забери приз</div>
            <div style={{ fontSize: 13, color: 'var(--text2)', margin: '6px 0 12px', lineHeight: 1.5 }}>
              Тебе положен приз <b style={{ color: 'var(--gold)' }}>{st.prize_coins} ₳</b>, а твою карточку добавят в карточную игру.
            </div>
            <button className="btn" style={{ width: '100%', background: 'var(--gold)', color: '#1a1400', fontWeight: 900, borderRadius: 12 }}
              disabled={busy} onClick={claim}>
              {busy ? '…' : <><Icon name="home" size={16} detail="lite" />{" Открыть врата легенд"}</>}
            </button>
            {err && <div style={{ fontSize: 12, color: 'var(--red)', marginTop: 8 }}>{err}</div>}
          </div>
        )}

        {/* Чат легенд */}
        {st.unlocked && st.prize_claimed && (
          <div style={{ marginTop: 14 }}>
            {st.chat_url ? (
              <a href={st.chat_url} target="_blank" rel="noreferrer"
                className="btn" style={{ width: '100%', background: 'var(--gold)', color: '#1a1400', fontWeight: 900, borderRadius: 12, textDecoration: 'none' }}>
                <Icon name="chat" size={16} detail="lite" /> Войти в чат легенд
              </a>
            ) : (
              <div style={{ fontSize: 12, color: 'var(--text2)', textAlign: 'center' }}>Чат легенд скоро откроется.</div>
            )}
          </div>
        )}
      </div>

      {/* Модалка поздравления */}
      {claimed && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }}
          onClick={() => setClaimed(null)}>
          <div style={{ background: 'var(--surface)', border: '1px solid var(--gold)', borderRadius: 20, padding: '24px 20px', textAlign: 'center', maxWidth: 320 }}
            onClick={e => e.stopPropagation()}>
            <div style={{ fontSize: 44 }}><Icon name="legends" size={44} detail="lite" /><Icon name="sparkles" size={44} detail="lite" /></div>
            <div style={{ fontWeight: 900, fontSize: 20, marginTop: 6 }}>Добро пожаловать в легенды!</div>
            <div style={{ fontSize: 14, color: 'var(--text2)', margin: '10px 0 4px', lineHeight: 1.5 }}>
              Приз <b style={{ color: 'var(--gold)' }}>+{claimed.coins} ₳</b> начислен. Твою карточку скоро добавят в карточную игру.
            </div>
            <button className="btn btn-cyan" style={{ width: '100%', marginTop: 14, borderRadius: 12 }} onClick={() => setClaimed(null)}>Отлично!</button>
          </div>
        </div>
      )}
    </div>
  );
}
