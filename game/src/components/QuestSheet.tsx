import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronRight, ClipboardCheck, Gift, Lightbulb, ListChecks, Trophy } from 'lucide-react';
import { api, type DailyQuestionData } from '../api/client';
import { flyCoins } from './CoinFlight';
import HubSheet from './HubSheet';
import '../hm7-hub.css';

export type DailyQuests = Awaited<ReturnType<typeof api.questsToday>>;
type Quest = DailyQuests['quests'][number];

/** The quests of the day from the server. `reload` after a claim or when the sheet opens. */
export function useDailyQuests() {
  const [data, setData] = useState<DailyQuests | null>(null);
  const [error, setError] = useState('');
  const alive = useRef(true);
  const reload = useCallback(async () => {
    try { const next = await api.questsToday(); if (alive.current) { setData(next); setError(''); } }
    catch (cause) { if (alive.current) setError(cause instanceof Error ? cause.message : 'Задания не загрузились'); }
  }, []);
  useEffect(() => { alive.current = true; void reload(); return () => { alive.current = false; }; }, [reload]);
  return { data, error, reload };
}

/** What the summary row says: how many are done and which reward is the next one to get. */
export function questSummary(data: DailyQuests | null) {
  if (!data) return { done: 0, total: 0, ready: 0, line: 'Загружаем…', readyCoins: 0 };
  const waiting = data.quests.filter(quest => quest.done && !quest.claimed);
  const bonusReady = data.all_done && !data.bonus_claimed;
  const readyCoins = waiting.reduce((sum, quest) => sum + quest.reward, 0) + (bonusReady ? data.bonus : 0);
  const ready = waiting.length + (bonusReady ? 1 : 0);
  const next = data.quests.find(quest => !quest.done);
  const line = ready ? `Забери награду: +${readyCoins} ₳`
    : next ? `Дальше: +${next.reward} ₳ за «${next.title.toLowerCase()}»`
    : data.bonus_claimed ? 'Все награды за сегодня забраны' : `Бонус за все задания: +${data.bonus} ₳`;
  return { done: data.done_count, total: data.total, ready, line, readyCoins };
}

/** A small ring: done of total. */
export function QuestRing({ done, total, size = 40 }: { done: number; total: number; size?: number }) {
  const r = 15, c = 2 * Math.PI * r;
  const part = total ? Math.min(1, done / total) : 0;
  return <svg className="h7-ring" viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
    <circle cx="20" cy="20" r={r} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="4" />
    <circle cx="20" cy="20" r={r} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${c * part} ${c}`} transform="rotate(-90 20 20)" />
    <text x="20" y="24.5" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff" fontFamily="Oswald, sans-serif">{done}/{total || '–'}</text>
  </svg>;
}

const ICON = { routine: ClipboardCheck, quiz: Lightbulb, card_play: Trophy } as Record<string, typeof Gift>;
const WHERE: Record<string, { to: string; label: string }> = {
  routine: { to: '/routine', label: 'К рутине' },
  card_play: { to: '/cardgame', label: 'В клуб' },
};
// plain words for young athletes; the server's text stays as the fallback for a quest this list does not know
const COPY: Record<string, string> = {
  routine: 'Отметь половину дел в рутине дня',
  quiz: 'Нажми «Ответить»: вопрос откроется здесь',
  card_play: 'Сыграй один матч своим клубом',
};

function Question({ onAnswered }: { onAnswered: () => void }) {
  const [question, setQuestion] = useState<DailyQuestionData | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [gain, setGain] = useState('');
  const lock = useRef(false);
  useEffect(() => { let on = true; api.dailyQuestion().then(r => { if (on) setQuestion(r.question); }).catch(() => { if (on) setQuestion(null); }); return () => { on = false; }; }, []);
  if (question === undefined) return <p className="h7-quest-note">Загружаем вопрос…</p>;
  if (!question) return <p className="h7-quest-note">Сегодня вопроса ещё нет. Тренер добавит его позже.</p>;
  async function answer(index: number) {
    if (lock.current || !question || question.answered) return;
    lock.current = true; setBusy(true); setPicked(index); setError('');
    try {
      const result = await api.answerDailyQuestion(index);
      setQuestion({ ...question, answered: true, is_correct: result.is_correct, correct_idx: result.correct_idx });
      setGain(result.is_correct ? `Верно! +${Math.round(result.xp_gained)} XP и +${Math.round(result.coins_gained)} ₳` : `Не угадал. Правильный ответ: ${result.correct_answer}`);
      window.dispatchEvent(new Event('asa:player-changed'));
      onAnswered();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Ответ не сохранился'); setPicked(null); }
    finally { lock.current = false; setBusy(false); }
  }
  return <div className="h7-question">
    <p className="h7-question-text">{question.text}</p>
    <div className="h7-question-options">{question.options.map((option, index) => {
      const state = question.answered ? (index === question.correct_idx ? 'right' : index === picked ? 'wrong' : 'off') : '';
      return <button key={index} type="button" className={`h7-option ${state}`.trim()} disabled={busy || question.answered} onClick={() => void answer(index)}>{option}</button>;
    })}</div>
    {question.answered && <p className="h7-quest-note" role="status">{gain || (question.is_correct ? 'Ты уже ответил верно.' : 'Ты уже ответил сегодня.')}</p>}
    {error && <p className="h7-error" role="alert">{error}</p>}
  </div>;
}

export default function QuestSheet({ data, error, reload, onClose }: { data: DailyQuests | null; error: string; reload: () => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [claimError, setClaimError] = useState('');
  const [openQuestion, setOpenQuestion] = useState(false);
  const lock = useRef(false);
  useEffect(() => { void reload(); }, [reload]);

  async function claim(key: string, button: HTMLElement) {
    if (lock.current) return;
    lock.current = true; setBusy(key); setClaimError('');
    try {
      const result = await api.questClaim(key);
      flyCoins(result.reward, button);
      window.dispatchEvent(new Event('asa:player-changed'));
      await reload();
    } catch (cause) { setClaimError(cause instanceof Error ? cause.message : 'Награда не выдана. Попробуй ещё раз.'); await reload(); }
    finally { lock.current = false; setBusy(null); }
  }

  const row = (quest: Quest) => {
    const QuestIcon = ICON[quest.key] ?? ListChecks;
    const pct = Math.round(Math.min(1, quest.progress / Math.max(1, quest.target)) * 100);
    const where = WHERE[quest.key];
    return <li key={quest.key} className={`h7-quest${quest.claimed ? ' is-claimed' : quest.done ? ' is-ready' : ''}`}>
      <span className="h7-quest-icon"><QuestIcon size={20} aria-hidden="true" /></span>
      <div className="h7-quest-copy">
        <b>{quest.title}</b>
        <small>{COPY[quest.key] ?? quest.desc}</small>
        <span className="h7-bar" role="progressbar" aria-valuemin={0} aria-valuemax={quest.target} aria-valuenow={Math.min(quest.progress, quest.target)} aria-label={`Выполнено ${Math.min(quest.progress, quest.target)} из ${quest.target}`}><i style={{ width: `${pct}%` }} /></span>
      </div>
      <div className="h7-quest-side">
        <span className="h7-coin">+{quest.reward} ₳</span>
        {quest.claimed ? <span className="h7-done"><Check size={14} aria-hidden="true" />Забрано</span>
          : quest.done ? <button type="button" className="h7-btn gold sm" disabled={busy !== null} onClick={event => void claim(quest.key, event.currentTarget)}>{busy === quest.key ? '…' : 'Забрать'}</button>
          : quest.key === 'quiz' ? <button type="button" className="h7-btn line sm" aria-expanded={openQuestion} onClick={() => setOpenQuestion(value => !value)}>{openQuestion ? 'Скрыть' : 'Ответить'}</button>
          : where ? <Link className="h7-btn line sm" to={where.to}>{where.label}</Link> : null}
      </div>
      {quest.key === 'quiz' && openQuestion && !quest.claimed && <div className="h7-quest-extra"><Question onAnswered={() => void reload()} /></div>}
    </li>;
  };

  const bonusPct = data ? Math.round(data.done_count / Math.max(1, data.total) * 100) : 0;
  return <HubSheet title="Задания дня" kicker={data ? `Выполнено ${data.done_count} из ${data.total}` : 'Сегодня'} onClose={onClose} className="h7-quests">
    {error && !data && <div className="h7-error" role="alert">{error} <button type="button" className="h7-link" onClick={() => void reload()}>Повторить</button></div>}
    {!data && !error && <p className="h7-quest-note" role="status">Загружаем задания…</p>}
    {data && <>
      <ul className="h7-quest-list">{data.quests.map(row)}</ul>
      <div className={`h7-quest h7-quest-bonus${data.bonus_claimed ? ' is-claimed' : data.all_done ? ' is-ready' : ''}`} style={{ '--i': data.quests.length } as CSSProperties}>
        <span className="h7-quest-icon"><Gift size={20} aria-hidden="true" /></span>
        <div className="h7-quest-copy">
          <b>Все задания дня</b>
          <small>Сделай все {data.total} и получи бонус</small>
          <span className="h7-bar" role="progressbar" aria-valuemin={0} aria-valuemax={data.total} aria-valuenow={data.done_count} aria-label={`Выполнено ${data.done_count} из ${data.total}`}><i style={{ width: `${bonusPct}%` }} /></span>
        </div>
        <div className="h7-quest-side">
          <span className="h7-coin">+{data.bonus} ₳</span>
          {data.bonus_claimed ? <span className="h7-done"><Check size={14} aria-hidden="true" />Забрано</span>
            : data.all_done ? <button type="button" className="h7-btn gold sm" disabled={busy !== null} onClick={event => void claim('all_done_bonus', event.currentTarget)}>{busy === 'all_done_bonus' ? '…' : 'Забрать'}</button>
            : <span className="h7-wait">{data.done_count}/{data.total}</span>}
        </div>
      </div>
      {claimError && <p className="h7-error" role="alert">{claimError}</p>}
      <p className="h7-quest-note">Задания обновляются каждый день в полночь по Москве.</p>
      <Link className="h7-more" to="/play/activities" onClick={onClose}><span><b>Другие задания академии</b><small>Чек-ин, видео тренировки, кодовое слово, квизы</small></span><ChevronRight size={18} aria-hidden="true" /></Link>
    </>}
  </HubSheet>;
}
