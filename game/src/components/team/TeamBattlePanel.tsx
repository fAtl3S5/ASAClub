import { useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, CheckCircle2, ChevronRight, Info, ListChecks, Medal, Swords, Table2, Trophy, Users } from 'lucide-react';
import { team7, timeLeft, type AutoBattle, type BattleNow } from '../../api/team7';
import { ClubEmblem } from '../Icon';
import '../../hm7-team.css';

// The weekly battle of the athletes' own teams. Nothing here is started or closed by hand: the server starts the
// battle on Monday, enrols every team, closes it on Sunday 21:00 (Moscow), pays the winners and starts the next one.

function when(iso: string | null | undefined): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('ru', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
}

const crystalLabel = (count: number) => {
  const hundred = Math.abs(count) % 100, ten = Math.abs(count) % 10;
  return hundred >= 11 && hundred <= 14 ? 'кристаллов' : ten === 1 ? 'кристалл' : ten >= 2 && ten <= 4 ? 'кристалла' : 'кристаллов';
};

function Crest({ emblem, color, small }: { emblem: string | null; color: string | null; small?: boolean }) {
  return <span className={`tm7-crest${small ? ' sm' : ''}`} style={{ '--club': color || '#2f69e5' } as CSSProperties}><ClubEmblem value={emblem} size={small ? 26 : 40} /></span>;
}

function Prize({ b }: { b: AutoBattle }) {
  if (!(b.reward_xp || b.reward_coins || b.reward_crystals)) return null;
  return (
    <p className="tm7-prize">
      <Trophy size={15} aria-hidden="true" color="#ffd65a" /> Каждому в команде-победителе:
      {!!b.reward_xp && <b>+{b.reward_xp} XP</b>}{!!b.reward_coins && <b>+{b.reward_coins} ₳</b>}
      {!!b.reward_crystals && <b>+{b.reward_crystals} {crystalLabel(b.reward_crystals)}</b>}
    </p>
  );
}

function Table({ b }: { b: AutoBattle }) {
  if (!b.factions.length) return <div className="tm7-panel"><p>В этой битве пока нет команд.</p></div>;
  return (
    <ol className="tm7-list" aria-label="Таблица команд">
      {b.factions.map(t => (
        <li key={t.key} className={`tm7-row${t.is_mine ? ' me' : ''}`}>
          <span className={`tm7-no${t.place === 1 ? ' first' : ''}`}>{t.place}</span>
          <Crest emblem={t.emblem} color={t.color} small />
          <div>
            <strong>{t.label}{t.is_mine ? ' · ты здесь' : ''}</strong>
            <small>{t.count} {t.count === 1 ? 'игрок' : t.count < 5 ? 'игрока' : 'игроков'} · всего {t.score} очков{t.base_boost > 1 ? ` · база +${Math.round((t.base_boost - 1) * 100)}%` : ''}</small>
          </div>
          <b>{Math.round(t.avg_score)}<small>на игрока</small></b>
        </li>
      ))}
    </ol>
  );
}

type Tab = 'table' | 'players' | 'how';

/** compact: the card for «Моя команда» (state, table, a link to the full screen). Full: the battle screen with its sections. */
export default function TeamBattlePanel({ compact = false }: { compact?: boolean }) {
  const [data, setData] = useState<BattleNow | null>(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState<Tab>('table');
  const [, setTick] = useState(0);
  const load = () => team7.battleNow().then(d => { setData(d); setErr(''); }).catch(e => setErr(e.message));
  useEffect(() => {
    void load();
    const t = window.setInterval(() => { setTick(n => n + 1); if (document.visibilityState === 'visible') void load(); }, 30_000);
    return () => window.clearInterval(t);
  }, []);

  if (err && !data) return <><div className="tm7-msg bad" role="alert"><Info size={16} aria-hidden="true" /> {err}</div>
    <button type="button" className="tm7-btn line" onClick={() => { setErr(''); void load(); }}>Повторить загрузку</button></>;
  if (!data) return <div className="tm7-panel"><p>Загружаем битву…</p></div>;
  const b = data.battle;
  const live = !!b && b.status !== 'finished';
  const mine = b?.factions.find(t => t.is_mine);
  const noTeam = data.needs_team && (
    <div className="tm7-msg" role="note">
      <Users size={16} aria-hidden="true" />
      <span>
        {b?.archived_member ? 'Раньше ты играл за готовую сборную. Их больше нет — в битве играют команды атлетов. ' : 'В битве играют команды. '}
        {compact ? 'Создай свою команду или вступи в команду друзей — и ты в битве.' : <>Создай свою команду или вступи в команду друзей: <Link to="/team" style={{ color: '#ffd65a' }}>Моя команда</Link>.</>}
      </span>
    </div>
  );
  const next = data.next_battle_at && new Date(data.next_battle_at).getTime() > Date.now() + 60_000
    ? `Следующая битва начнётся сама: ${when(data.next_battle_at)}` : 'Следующая битва начнётся сама в течение нескольких минут';

  const hero = (
    <section className="tm7-battle" aria-label="Битва команд">
      <div className="tm7-battle-top">
        <div>
          <span className="k">Битва команд · каждую неделю</span>
          <h2>{b ? b.title : 'Битва ещё не началась'}</h2>
        </div>
        {b && <span className={`tm7-chip ${live ? 'live' : 'gold'}`}>{live ? 'Идёт' : 'Итоги'}</span>}
      </div>
      {!b && (
        <div className="tm7-clock"><CalendarClock size={18} aria-hidden="true" />
          {data.teams_count < data.need_teams
            ? <span>Нужно хотя бы {data.need_teams} команды. Сейчас: {data.teams_count}. Как только появится вторая — битва начнётся сама.</span>
            : <span>{next}</span>}
        </div>
      )}
      {b && live && <div className="tm7-clock"><CalendarClock size={18} aria-hidden="true" /> <span>До итогов<small>воскресенье, 21:00 МСК</small></span> <b>{timeLeft(b.ends_at)}</b></div>}
      {b && live && <Prize b={b} />}
      {b && !live && (
        b.winner_faction && b.winner_faction !== 'none' && b.winner_faction !== 'all' ? (
          <div className="tm7-win">
            <Trophy size={32} aria-hidden="true" />
            <div>
              <span>Победила команда</span>
              <strong>{b.winner_label}</strong>
              {b.mvp_name && <small>Лучший игрок: {b.mvp_name}</small>}
            </div>
          </div>
        ) : <div className="tm7-clock"><Info size={18} aria-hidden="true" /> <span>Победителя нет: ни одна команда не набрала очков.</span></div>
      )}
      {b && !live && !!b.my_payouts?.length && (
        <p className="tm7-prize"><CheckCircle2 size={15} color="#6fd49a" aria-hidden="true" /> Тебе начислено:
          {b.my_payouts.map(p => <b key={p.kind}>{p.kind === 'mvp' ? 'лучший игрок ' : ''}+{p.xp} XP · +{p.coins} ₳{p.crystals ? ` · +${p.crystals} ${crystalLabel(p.crystals)}` : ''}</b>)}
        </p>
      )}
      {b && !live && data.auto && <div className="tm7-clock"><CalendarClock size={18} aria-hidden="true" /> <span>{next}</span></div>}
      {b && live && mine && (
        <div className="tm7-clock"><Medal size={18} aria-hidden="true" /> <span>Мы на {mine.place} месте<small>твой вклад в команду</small></span> <b>+{b.my_gained ?? 0} XP</b></div>
      )}
    </section>
  );

  if (compact) {
    return (
      <>
        {noTeam}
        {hero}
        {b && <><div className="tm7-h"><h3>Таблица команд</h3><span>очки на игрока</span></div><Table b={b} /></>}
        <Link className="tm7-btn line" to="/battles" style={{ marginTop: 8 }}>Открыть битву <ChevronRight size={18} aria-hidden="true" /></Link>
      </>
    );
  }

  const tabs: { key: Tab; label: string; icon: typeof Table2 }[] = [
    { key: 'table', label: 'Таблица', icon: Table2 },
    { key: 'players', label: 'Игроки', icon: Medal }, { key: 'how', label: 'Правила', icon: Info },
  ];
  return (
    <>
      {noTeam}
      {hero}
      <div className="tm7-tabs" role="tablist" aria-label="Разделы битвы">
        {tabs.map(t => <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}><t.icon aria-hidden="true" /> {t.label}</button>)}
      </div>
      {tab === 'table' && (b ? <Table b={b} /> : <div className="tm7-panel"><p>Таблица появится, когда битва начнётся.</p></div>)}
      {tab === 'players' && (b?.top_contributors?.length ? (
        <>
          <ol className="tm7-list" aria-label="Лучшие игроки битвы">
            {b.top_contributors.map((c, i) => (
              <li key={c.tg_id} className={`tm7-row${c.is_me ? ' me' : ''}`}>
                <span className={`tm7-no${i === 0 ? ' first' : ''}`}>{i + 1}</span>
                <span className="tm7-ava">{(c.name || '?').charAt(0).toUpperCase()}</span>
                <div><strong>{c.name}{c.is_me ? ' · это ты' : ''}</strong><small>{(c as { team_label?: string }).team_label ?? ''}</small></div>
                <b>+{c.gained}<small>XP</small></b>
              </li>
            ))}
          </ol>
          {!!b.my_rank && b.my_rank > b.top_contributors.length && <p className="tm7-note">Твоё место: {b.my_rank} · +{b.my_gained ?? 0} XP</p>}
          {!!b.mvp_xp && live && <p className="tm7-note">Лучший игрок команды-победителя получит ещё +{b.mvp_xp} XP и +{b.mvp_coins} ₳.</p>}
        </>
      ) : <div className="tm7-panel"><p>Здесь будут игроки, которые принесли командам больше всего XP.</p></div>)}
      {tab === 'how' && (
        <>
          <div className="tm7-steps">
            <div className="tm7-step"><Swords size={18} aria-hidden="true" /><b>Понедельник</b>Битва начинается сама. Все команды уже в ней.</div>
            <div className="tm7-step"><ListChecks size={18} aria-hidden="true" /><b>Всю неделю</b>Зарабатывай XP в доступных тренировках — это вклад в команду.</div>
            <div className="tm7-step"><Trophy size={18} aria-hidden="true" /><b>Воскресенье 21:00</b>Итоги и награды приходят сами. Потом новая битва.</div>
          </div>
          <div className="tm7-panel" style={{ marginTop: 8 }}>
            <p>Побеждает команда, у которой больше очков <b style={{ color: '#fff' }}>на одного игрока</b>: большая команда не выигрывает просто числом. Основа счёта — XP, который игроки набрали за неделю. Ранее заработанные бонусные очки сохраняются. Постройки на базе команды добавляют проценты к XP.</p>
          </div>
          <div className="tm7-panel">
            <p>Новый игрок команды попадает в битву сам, его XP считается с этой минуты. Награду победителя получает тот, кто был в команде хотя бы сутки до конца битвы.</p>
          </div>
        </>
      )}
    </>
  );
}
