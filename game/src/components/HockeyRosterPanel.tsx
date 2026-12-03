import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, ChevronRight, RefreshCw, Settings2 } from 'lucide-react';
import { matchesWord, rosterApi, type RosterMode, type RosterPlayer, type RosterView } from '../api/hockeyRoster';
import { money } from './HockeyUi';
import { CondBar, FormArrow, OutIcon } from './HockeyRosterMarks';
import '../hm6-roster.css';
import '../hm7-play.css';

const REASON: Record<string, string> = { tired: 'устал', injury: 'травма', suspension: 'дисквалификация', contract: 'без контракта' };
const coins1 = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ','));

// The club's side of the squad: what the salaries take, who cannot play, the rotation, the contracts. The mode is not
// here any more (round 7): it is chosen once (ModeChoice below) and changed only in the manager's settings.
export function RosterPanel({ roster, busy, onRotate, onReplace, onRenew, onCard }: {
  roster: RosterView; busy: boolean;
  onRotate: () => void;
  onReplace: (playerId: string) => void;
  onRenew: (playerIds: string[], length: number) => void;
  onCard: (playerId: string) => void;
}) {
  const real = roster.next_mode === 'real';
  const squad = roster.players.filter(p => p.place);
  const out = squad.filter(p => !p.available && p.place !== 'RES');
  const benchOut = squad.filter(p => !p.available && p.place === 'RES');
  const swapFor = new Set(roster.rotation.map(s => s.out.player_id));
  const tired = roster.rotation.filter(s => s.reason === 'tired');
  const renewable = squad.filter(p => p.contract.can_renew && p.contract.fees).sort((a, b) => a.contract.left - b.contract.left);
  const len = roster.rules.contract_length;
  const renewAll = renewable.reduce((n, p) => n + (p.contract.fees?.[String(len)] ?? 0), 0);
  const cap = roster.cap;
  const capShare = cap ? Math.min(100, Math.round(cap.payroll / cap.cap * 100)) : 0;
  const f = roster.facilities;

  return (
    <section className="hm6r" aria-label="Состояние команды">
      <div className="hm6r-card">
        <div className="hm6r-head">
          <h3>Зарплаты</h3>
          <b className="hm6r-sum hk-num">{money(roster.payroll.due)} ₳ <small>за матч</small></b>
        </div>
        <p className="hm6r-small">
          Зарплату получают игроки состава и резерва. {real
            ? 'Зарплаты вычитаются из дохода матча и не могут забрать больше 90% дохода.'
            : `В простом режиме клуб платит ${Math.round(roster.payroll.factor * 100)}% зарплат, и не больше 40% дохода матча.`}
        </p>
        {cap && (
          <>
            <div className={`hm6r-capbar${cap.over > 0 ? ' over' : ''}`} role="img" aria-label={`Зарплаты ${coins1(cap.payroll)} из потолка ${cap.cap}`}>
              <i style={{ width: `${capShare}%` }} />
            </div>
            <p className="hm6r-capline">
              <span>Потолок, {cap.league_title}</span>
              <b className="hk-num">{coins1(cap.payroll)} из {cap.cap} ₳</b>
            </p>
            {cap.over > 0 && (
              <div className="hm6r-warn" role="alert">
                <b>Зарплаты выше потолка на {coins1(cap.over)} ₳</b>
                <span>{cap.grace_left > 0
                  ? `Отсрочка: ещё ${cap.grace_left} ${matchesWord(cap.grace_left)} без штрафа. Потом с каждого матча будет уходить штраф до ${cap.fine_after_grace} ₳.`
                  : `Отсрочка закончилась: с каждого матча уходит штраф до ${cap.fine_after_grace} ₳, но не больше половины дохода, который остался после зарплат.`}</span>
                <span>Поставьте в состав игроков дешевле или дойдите до лиги выше: там потолок больше. Карточки никуда не пропадут.</span>
              </div>
            )}
          </>
        )}
      </div>

      {(out.length > 0 || benchOut.length > 0) && (
        <div className="hm6r-card">
          <div className="hm6r-head"><h3>Не могут играть</h3><b className="hm6r-count hk-num">{out.length + benchOut.length}</b></div>
          <ul className="hm6r-list">
            {[...out, ...benchOut].map(p => (
              <li key={p.player_id} className="hm6r-row out">
                <button type="button" className="hm6r-who" onClick={() => onCard(p.player_id)} aria-label={`Карточка: ${p.name}`}>
                  {p.unavailable && <OutIcon why={p.unavailable} size={16} />}
                  <span><b>{p.name}</b><small>{p.note}</small></span>
                </button>
                {p.place !== 'RES' && (swapFor.has(p.player_id)
                  ? <button type="button" className="hm6r-btn" disabled={busy} onClick={() => onReplace(p.player_id)}>Заменить</button>
                  : <span className="hm6r-nosub">{p.unavailable === 'contract' ? 'Продлите контракт ниже' : 'Замены нет: выйдет дублёр'}</span>)}
                {p.place === 'RES' && <span className="hm6r-nosub">в резерве</span>}
              </li>
            ))}
          </ul>
          {out.length > 0 && <p className="hm6r-small">Если не заменить, в матче на его место сам выйдет лучший запасной той же позиции, а если такого нет, слабый дублёр.</p>}
        </div>
      )}

      {roster.rotation.length > 0 && (
        <div className="hm6r-card call">
          <div className="hm6r-head">
            <h3>Ротация</h3>
            <span className="hm6r-tag">{tired.length > 0 ? `устали: ${tired.length}` : 'есть кем заменить'}</span>
          </div>
          <ul className="hm6r-swaps">
            {roster.rotation.map(s => (
              <li key={s.out.player_id}>
                <span className="hm6r-swap-side">
                  <b>{s.out.name}</b>
                  <small>{REASON[s.reason]} · {s.out.eff}</small>
                  <CondBar value={s.out.condition} />
                </span>
                <ArrowRight size={18} aria-hidden="true" />
                <span className="hm6r-swap-side in">
                  <b>{s.in.name}</b>
                  <small>{s.in.place === 'RES' ? 'резерв' : s.in.place ? 'второй вратарь' : 'коллекция'} · {s.in.eff}</small>
                  <CondBar value={s.in.condition} />
                </span>
              </li>
            ))}
          </ul>
          <button type="button" className="hm6r-btn wide primary" disabled={busy} onClick={onRotate}>
            <RefreshCw size={16} aria-hidden="true" />Сделать ротацию: {roster.rotation.length}
          </button>
          <p className="hm6r-small">Уставший игрок играет слабее и чаще получает травму. Число рядом с именем: рейтинг с учётом усталости и формы.</p>
        </div>
      )}

      {real && renewable.length > 0 && (
        <div className="hm6r-card">
          <div className="hm6r-head"><h3>Контракты</h3><span className="hm6r-coins hk-num">{money(roster.coins)} ₳</span></div>
          <ul className="hm6r-list">
            {renewable.map(p => <ContractRow key={p.player_id} p={p} len={len} busy={busy} coins={roster.coins} onRenew={onRenew} onCard={onCard} />)}
          </ul>
          {renewable.length > 1 && (
            <button type="button" className="hm6r-btn wide" disabled={busy || roster.coins < renewAll} onClick={() => onRenew(renewable.map(p => p.player_id), len)}>
              Продлить всех на {len} матчей за {money(renewAll)} ₳
            </button>
          )}
          <p className="hm6r-small">Продлить можно, когда осталось {roster.rules.renew_window} матчей или меньше. Игроку в хорошей форме и тому, кто давно в клубе, продление дешевле.</p>
        </div>
      )}

      <p className="hm6r-foot">
        Отдых возвращает {coins1(f.regen_per_hour)} свежести в час{f.recovery ? ` (центр восстановления, уровень ${f.recovery})` : ''}.
        {f.med ? ` Медицинский центр, уровень ${f.med}: травм меньше на ${f.injury_risk_cut}%, лечение короче на ${f.injury_length_cut}%.` : ' Медицинский центр в городе клуба сокращает травмы.'}
      </p>
    </section>
  );
}

function ContractRow({ p, len, busy, coins, onRenew, onCard }: {
  p: RosterPlayer; len: number; busy: boolean; coins: number;
  onRenew: (ids: string[], length: number) => void; onCard: (id: string) => void;
}) {
  const fee = p.contract.fees?.[String(len)] ?? 0;
  return (
    <li className={`hm6r-row${p.contract.signed ? '' : ' out'}`}>
      <button type="button" className="hm6r-who" onClick={() => onCard(p.player_id)} aria-label={`Карточка: ${p.name}`}>
        {!p.contract.signed && <OutIcon why="contract" size={16} />}
        <span>
          <b>{p.name} <FormArrow arrow={p.form_arrow} size={12} /></b>
          <small>{p.contract.signed ? `осталось ${p.contract.left} ${matchesWord(p.contract.left)}` : 'без контракта, не играет'}</small>
        </span>
      </button>
      <button type="button" className="hm6r-btn" disabled={busy || coins < fee} onClick={() => onRenew([p.player_id], len)}
        aria-label={`Продлить контракт: ${p.name}, ${len} матчей за ${fee} монет`}>
        +{len} · {money(fee)} ₳
      </button>
    </li>
  );
}

// ── the club's mode, chosen once (round 7) ──
// The texts are short on purpose: this is the first thing a new manager reads about the squad.
const MODE_TEXT: Record<RosterMode, { name: string; text: string; points: string[] }> = {
  simple: { name: 'Простой', text: 'Для тех, кто только начинает.',
    points: ['Травмы редкие и короткие: 1–3 матча', 'Зарплаты просто уменьшают доход с матча', 'Контракты продлеваются сами, бесплатно'] },
  real: { name: 'Реалистичный', text: 'Как у настоящего менеджера. Сложнее, но интереснее.',
    points: ['Травмы дольше, бывают дисквалификации', 'Есть потолок зарплат: одних звёзд не собрать', 'Контракты надо продлевать за монеты'] },
};
export const modeName = (m: RosterMode) => MODE_TEXT[m].name;

// A full sheet over the screen, not a drop-down. `first`: the very first choice (before the first edit of the squad);
// otherwise it is the change from the settings, where the current mode is already marked.
export function ModeChoice({ current, first, busy, error, onPick, onClose }: {
  current: RosterMode | null; first: boolean; busy: boolean; error?: string; onPick: (m: RosterMode) => void; onClose: () => void;
}) {
  const [mode, setMode] = useState<RosterMode | null>(first ? null : current);
  return (
    <div className="p7-modal" role="dialog" aria-modal="true" aria-label="Режим клуба">
      <div className="p7-modal-sheet">
        <header>
          <b role="heading" aria-level={2}>{first ? 'Как будем играть?' : 'Режим клуба'}</b>
          <span>{first ? 'Выбираешь один раз. Потом режим можно сменить в настройках клуба.' : 'Новый режим начнёт действовать со следующего матча. Карточки не пропадают ни в одном режиме.'}</span>
        </header>
        <div role="radiogroup" aria-label="Режим клуба" className="p7-stack">
          {(['simple', 'real'] as RosterMode[]).map(m => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} className="p7-mode" onClick={() => setMode(m)}>
              <b>{MODE_TEXT[m].name}{!first && current === m ? ' (сейчас)' : ''}</b>
              <span>{MODE_TEXT[m].text}</span>
              <ul>{MODE_TEXT[m].points.map(t => <li key={t}>{t}</li>)}</ul>
            </button>
          ))}
        </div>
        {error && <p className="p7-note bad" role="alert">{error}</p>}
        <button type="button" className="p7-cta" disabled={!mode || busy} onClick={() => { if (mode) onPick(mode); }}>
          {busy ? 'Сохраняем…' : !mode ? 'Сначала выбери режим' : first ? 'Играть в этом режиме' : mode === current ? 'Оставить как есть' : 'Сменить режим'}
        </button>
        <button type="button" className="p7-quiet" onClick={onClose}>{first ? 'Назад' : 'Закрыть'}</button>
      </div>
    </div>
  );
}

// «Режим клуба» for the manager's settings: one quiet row that says the mode and opens the sheet. Loads and saves itself.
export function ClubModeRow() {
  const [view, setView] = useState<(RosterView & { mode_chosen?: boolean }) | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { rosterApi.get().then(setView).catch(() => undefined); }, []);
  if (!view) return null;
  const pick = async (m: RosterMode) => {
    if (m === view.next_mode) { setOpen(false); return; }
    setBusy(true); setError('');
    try { setView(await rosterApi.setMode(m)); setOpen(false); }
    catch (e) { setError((e as Error).message || 'Не получилось. Попробуй ещё раз.'); }
    finally { setBusy(false); }
  };
  return (
    <>
      <button type="button" className="p7-rowbtn p7-moderow" onClick={() => { setError(''); setOpen(true); }}>
        <Settings2 size={18} aria-hidden="true" />
        <span><b>Режим клуба</b><small>{modeName(view.next_mode)}{view.pending_mode ? ': включится со следующего матча' : ''}</small></span>
        <ChevronRight size={18} aria-hidden="true" />
      </button>
      {open && createPortal(<ModeChoice current={view.next_mode} first={false} busy={busy} error={error} onPick={m => void pick(m)} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}
