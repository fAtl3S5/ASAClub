import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { membershipApi } from '../../api/client';

// Показ экрана считаем один раз за загрузку приложения, иначе каждый 403 отправил бы событие заново.
let shownSent = false;

/** Показывается поверх приложения, когда сервер ответил 403 membership_required. */
export default function MemberGate() {
  const [open, setOpen] = useState(false);
  const [joinUrl, setJoinUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    const on = () => {
      setOpen(true);
      setNote('');
      if (!shownSent) {
        shownSent = true;
        membershipApi.paywall('shown').catch(() => undefined);
      }
      membershipApi.get().then(m => setJoinUrl(m.join_url)).catch(() => undefined);
    };
    window.addEventListener('asa:membership-required', on);
    return () => window.removeEventListener('asa:membership-required', on);
  }, []);

  if (!open) return null;

  const recheck = async () => {
    setBusy(true);
    setNote('');
    try {
      const m = await membershipApi.refresh();
      if (m.member) { setOpen(false); window.location.reload(); }
      else setNote('Подписка пока не найдена. Если оплатил только что, подожди минуту и проверь снова.');
    } catch { setNote('Не удалось проверить. Попробуй ещё раз.'); }
    finally { setBusy(false); }
  };

  // Нажатие пишем в воронку и только потом уводим в бот оплаты.
  const buy = () => {
    if (!joinUrl) return;
    membershipApi.paywall('click').catch(() => undefined);
    const tg = (window as any).Telegram?.WebApp;
    if (tg?.openTelegramLink && /^https:\/\/t\.me\//.test(joinUrl)) tg.openTelegramLink(joinUrl);
    else window.open(joinUrl, '_blank', 'noopener');
  };

  return (
    <div className="member-gate" role="dialog" aria-modal="true" aria-label="Нужна подписка на Академию АСА">
      <div className="member-gate-card">
        <span className="member-gate-lock"><Lock size={26} /></span>
        <h2>Только для атлетов Академии</h2>
        <p>Трекинг, личная карточка, ASA AI и остальные разделы открыты по подписке на Академию АСА. Хоккейный менеджер доступен всем.</p>
        {joinUrl && <button type="button" className="member-gate-primary" onClick={buy}>Купить подписку на Академию АСА</button>}
        <p className="member-gate-hint">Оплата проходит в боте. Вернись сюда и нажми «Я уже подписан».</p>
        <Link className="member-gate-secondary" to="/cardgame" onClick={() => setOpen(false)}>Играть в Хоккейный менеджер</Link>
        <button type="button" className="member-gate-link" onClick={recheck} disabled={busy}>
          {busy ? 'Проверяем…' : 'Я уже подписан — проверить'}
        </button>
        {note && <p role="status" className="member-gate-hint">{note}</p>}
        <button type="button" className="member-gate-link" onClick={() => setOpen(false)}>Закрыть</button>
      </div>
    </div>
  );
}
