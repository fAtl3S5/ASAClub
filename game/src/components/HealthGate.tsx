import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { healthApi } from '../api/health';
import { ArrowLeft } from 'lucide-react';
import '../asa-hut-theme.css';
import '../hut-functions.css';

const DayContext = createContext('');
export const useHealthDay = () => useContext(DayContext);
export default function HealthGate({ children }: { children: ReactNode }) {
  const [day, setDay] = useState('');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let alive = true;
    setError('');
    healthApi.access().then(data => { if (alive) setDay(data.today); }).catch(e => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [retry]);
  if (!day) return <div className="sport-page asa-hut hf hf-tool hf-gate">
    <header className="ah-head"><Link className="ah-back" to="/functions" aria-label="Назад: Функции" title="Функции"><ArrowLeft size={18} aria-hidden="true" /></Link><div><span className="ah-kicker">Функции</span><h1 className="ah-title">Данные атлета</h1></div></header>
    <section className="sport-section health-state ah-tile"><p role={error ? 'alert' : 'status'} className={error ? 'ah-error' : 'ah-note'}>{error || 'Загружаем данные...'}</p>
    {error && <div className="hf-gate-actions"><Link to="/profile" className="ah-btn line">Мой профиль</Link><button className="ah-btn primary" onClick={() => setRetry(n => n + 1)}>Повторить</button></div>}
  </section></div>;
  return <DayContext.Provider value={day}>{children}</DayContext.Provider>;
}
