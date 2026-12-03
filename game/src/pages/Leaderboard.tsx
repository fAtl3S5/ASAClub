import { useEffect, useState } from 'react';
import { api, LeaderboardEntry } from '../api/client';
import Icon, { RankBadge as RankEmblem } from '../components/Icon';
import SportHeader from '../components/SportHeader';

const LB_CACHE_KEY = 'asa_leaderboard_cache_v1';
const LB_CACHE_TTL_MS = 60_000;

type LeaderboardCache = {
  ts: number;
  entries: LeaderboardEntry[];
  myId: number | null;
  myAbsPos: { position: number; total: number; total_xp: number } | null;
  monthAthlete: MonthAthlete | null;
};

function readLbCache(): LeaderboardCache | null {
  try {
    const raw = sessionStorage.getItem(LB_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LeaderboardCache;
    if (!parsed?.ts || Date.now() - parsed.ts > LB_CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeLbCache(data: Omit<LeaderboardCache, 'ts'>): void {
  try {
    sessionStorage.setItem(
      LB_CACHE_KEY,
      JSON.stringify({
        ts: Date.now(),
        ...data,
      } satisfies LeaderboardCache),
    );
  } catch {
    // ignore storage failures
  }
}

/** Кастомная медаль места (золото/серебро/бронза). */
function Medal({ place, size = 26 }: { place: number; size?: number }) {
  const name = place === 1 ? 'medalGold' : place === 2 ? 'medalSilver' : 'medalBronze';
  return <Icon name={name} size={size} />;
}

/** Количество подтверждённых рефералов участника. */
function RefCount({ n, mt = 0 }: { n?: number; mt?: number }) {
  if (!n || n <= 0) return null;
  return (
    <div title="Подтверждённые рефералы" style={{ fontSize: 11, color: 'var(--text2)', marginTop: mt, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
      <Icon name="people" size={12} /> {n}
    </div>
  );
}

function stripRankEmoji(rank: string | null) {
  if (!rank) return null;
  return rank
    .replace(/<tg-emoji[^>]*>[\s\S]*?<\/tg-emoji>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{20E3}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function RankBadge({ rank }: { rank: string | null }) {
  if (!rank) return null;
  const clean = stripRankEmoji(rank);
  if (!clean) return null;
  return (
    <span className="ip-rank-label" style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '2px 8px 2px 4px',
      borderRadius: 99,
      fontSize: 10,
      fontWeight: 700,
      background: 'rgba(27,79,196,0.2)',
      color: '#7EB3FF',
    }}>
      <RankEmblem raw={rank} size={14} />
      {clean}
    </span>
  );
}

interface MonthAthlete {
  tg_id: number; profile_name: string; position: string | null; team_name: string | null;
  current_rank: string | null; total_xp: number; streak_days: number; comment: string | null;
}

/** Рейтинги дисциплины по выполнению рутины: день / неделя / месяц. */
function RoutineRankings() {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.routineRankings>> | null>(null);
  const [tab, setTab] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  useEffect(() => { api.routineRankings().then(setData).catch(() => {}); }, []);
  if (!data) return null;

  const list = data[tab] ?? [];
  const tabs: { key: 'daily' | 'weekly' | 'monthly'; label: string }[] = [
    { key: 'daily', label: 'День' },
    { key: 'weekly', label: 'Неделя' },
    { key: 'monthly', label: 'Месяц' },
  ];

  const metric = (row: any): string => {
    if (tab === 'daily') return `${row.pct}% · ${row.checkpoints} чек.`;
    if (tab === 'weekly') return `${row.avg_pct}% · ${row.days_active} дн`;
    return `${row.avg_pct}% · серия ${row.streak} дн`;
  };

  return (
    <div className="ip-ranking-section" style={{ padding: '0 14px', marginBottom: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, margin: '8px 2px 8px' }}>
        <Icon name="medal" size={18} />
        <span style={{ fontWeight: 800, fontSize: 14 }}>Рейтинг дисциплины</span>
        <span style={{ fontSize: 11, color: 'var(--text2)' }}>· по выполнению рутины</span>
      </div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
        {tabs.map(t => (
          <button key={t.key} aria-pressed={tab === t.key} onClick={() => setTab(t.key)} style={{
            flex: 1, padding: '8px', borderRadius: 10, cursor: 'pointer', fontSize: 13, fontWeight: 700,
            border: '1px solid ' + (tab === t.key ? 'var(--cyan)' : 'var(--border)'),
            background: tab === t.key ? 'rgba(0,200,240,0.15)' : 'var(--surface)',
            color: tab === t.key ? 'var(--cyan)' : 'var(--text2)',
          }}>{t.label}</button>
        ))}
      </div>

      {tab === 'monthly' && (
        <div className="ip-flat" style={{
          display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8,
          padding: '10px 12px', borderRadius: 12,
          background: 'linear-gradient(135deg, rgba(255,184,0,0.14), rgba(168,85,247,0.08))',
          border: '1px solid rgba(255,184,0,0.35)',
        }}>
          <Icon name="gift" size={22} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: 13 }}>Эксклюзивная награда месяца от Bauer</div>
            <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 1, lineHeight: 1.4 }}>
              Лучший атлет месяца получает уникальный приз от Bauer лично. Держи серию рутин — и место №1 твоё.
            </div>
          </div>
        </div>
      )}
      <div className="ip-flat" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, overflow: 'hidden' }}>
        {list.length === 0 ? (
          <div style={{ padding: '18px', textAlign: 'center', color: 'var(--text2)', fontSize: 13 }}>
            Пока нет данных за период
          </div>
        ) : list.slice(0, 10).map((row: any, i: number) => (
          <div key={row.tg_id} style={{
            display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px',
            borderBottom: i < Math.min(list.length, 10) - 1 ? '1px solid var(--border)' : 'none',
          }}>
            <span style={{ fontWeight: 800, minWidth: 26, textAlign: 'center', color: i < 3 ? 'var(--gold)' : 'var(--text2)', fontSize: 13 }}>
              {i < 3 ? <Medal place={i + 1} size={24} /> : `#${i + 1}`}
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.name}</div>
              {row.current_rank && <div style={{ marginTop: 1 }}><RankBadge rank={row.current_rank} /></div>}
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--cyan)', flexShrink: 0, whiteSpace: 'nowrap' }}>{metric(row)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Leaderboard() {
  const cached = readLbCache();
  const [entries, setEntries] = useState<LeaderboardEntry[]>(cached?.entries ?? []);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState('');
  const [myId, setMyId] = useState<number | null>(cached?.myId ?? null);
  const [myAbsPos, setMyAbsPos] = useState<{ position: number; total: number; total_xp: number } | null>(cached?.myAbsPos ?? null);
  const [showAll, setShowAll] = useState(false);
  const [view, setView] = useState<'xp' | 'routine'>('xp');
  const [monthAthlete, setMonthAthlete] = useState<MonthAthlete | null>(cached?.monthAthlete ?? null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const [lb, me, absPos, month] = await Promise.all([
          api.leaderboard(),
          api.me(),
          api.myRankPosition().catch(() => null),
          api.athleteOfMonth().catch(() => ({ athlete: null as MonthAthlete | null })),
        ]);
        if (!alive) return;
        setEntries(lb);
        setMyId(me.tg_id);
        setMyAbsPos(absPos);
        setMonthAthlete(month.athlete);
        setError('');
        writeLbCache({
          entries: lb,
          myId: me.tg_id,
          myAbsPos: absPos,
          monthAthlete: month.athlete,
        });
      } catch (e: any) {
        if (!alive) return;
        // Если есть кэш, не перекрываем экран ошибкой.
        if (!cached) setError(e.message);
      } finally {
        if (alive) setLoading(false);
      }
    };
    load();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <div className="loading"><div className="spinner" /><span>Загружаем рейтинг...</span></div>;
  if (error)   return <div className="error-box">Ошибка: {error}</div>;

  const myEntry = entries.find(e => e.tg_id === myId);
  // Prefer absolute position from dedicated endpoint for accuracy
  const myPos = myAbsPos?.position ?? (myEntry ? entries.indexOf(myEntry) + 1 : null);
  const visible = showAll ? entries : entries.slice(0, 20);

  return (
    <div className="insignia-page insignia-leaderboard asa-hut hut-home">
      <SportHeader title="Рейтинг" />
      <nav className="ip-tabs" aria-label="Рейтинги и активность">{([{ key: 'xp', label: 'Опыт' }, { key: 'routine', label: 'Рутина' }] as const).map(t => <button key={t.key} aria-pressed={view === t.key} onClick={() => setView(t.key)}>{t.label}</button>)}</nav>

      {/* Рейтинг дисциплины: день / неделя / месяц */}
      <div hidden={view !== 'routine'}><RoutineRankings /></div>
      <div hidden={view !== 'xp'}>

      {/* My position — shown whenever we have an absolute position */}
      {myPos && (
        <div className="ip-flat ip-my-position" style={{
          margin: '0 14px 6px',
          padding: '10px 14px',
          background: 'linear-gradient(135deg, rgba(255,184,0,0.12), var(--surface))',
          border: '1px solid rgba(255,184,0,0.25)',
          borderRadius: 14,
          display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <div style={{ textAlign: 'center', minWidth: 44 }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--gold)', display: 'flex', justifyContent: 'center' }}>
              {myPos <= 3 ? <Medal place={myPos} size={32} /> : `#${myPos}`}
            </div>
            {myAbsPos && (
              <div style={{ fontSize: 10, color: 'var(--text2)', marginTop: 2 }}>
                из {myAbsPos.total}
              </div>
            )}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, color: 'var(--text2)', fontWeight: 600, textTransform: 'uppercase' }}>Твоя позиция</div>
            {myEntry && (
              <>
                <div style={{ fontWeight: 800, fontSize: 17 }}>{myEntry.profile_name}</div>
                <div style={{ fontSize: 13, color: 'var(--gold)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
                  {Math.round(myEntry.total_xp)} XP
                  {myEntry.current_rank && <RankBadge rank={myEntry.current_rank} />}
                  {!!myEntry.referrals && myEntry.referrals > 0 && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: 'var(--text2)', fontWeight: 600 }}>
                      <Icon name="people" size={13} /> {myEntry.referrals}
                    </span>
                  )}
                </div>
              </>
            )}
            {!myEntry && myAbsPos && (
              <div style={{ fontSize: 13, color: 'var(--gold)', fontWeight: 700, marginTop: 2 }}>
                {Math.round(myAbsPos.total_xp ?? 0)} XP
              </div>
            )}
          </div>
        </div>
      )}

      {/* Athlete of the month — назначается админом */}
      {monthAthlete && (
        <div style={{ padding: '0 14px', marginBottom: 8 }}>
          <div className="ip-flat" style={{
            background: 'linear-gradient(135deg, rgba(168,85,247,0.16), rgba(0,200,240,0.06))',
            border: '1px solid rgba(168,85,247,0.45)',
            borderRadius: 18, padding: '14px 16px',
            boxShadow: '0 0 24px rgba(168,85,247,0.15)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <Icon name="star" size={22} />
              <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--purple)' }}>Атлет месяца</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{
                width: 52, height: 52, borderRadius: '50%', flexShrink: 0,
                background: 'rgba(168,85,247,0.18)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 800, fontSize: 20, color: 'var(--purple)',
                border: '2px solid rgba(168,85,247,0.6)',
              }}>
                {monthAthlete.profile_name.charAt(0).toUpperCase()}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 16 }}>{monthAthlete.profile_name}</div>
                <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>
                  {[monthAthlete.position, monthAthlete.team_name].filter(Boolean).join(' · ')}
                </div>
                {monthAthlete.current_rank && (
                  <div style={{ marginTop: 3 }}><RankBadge rank={monthAthlete.current_rank} /></div>
                )}
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--purple)' }}>
                  {Math.round(monthAthlete.total_xp)} XP
                </div>
                {monthAthlete.streak_days > 0 && (
                  <div style={{ fontSize: 11, color: 'var(--text2)', display: 'inline-flex', alignItems: 'center', gap: 2 }}><Icon name="fire" size={12} />{monthAthlete.streak_days}д</div>
                )}
              </div>
            </div>
            {monthAthlete.comment && (
              <div style={{
                marginTop: 10, padding: '8px 12px', borderRadius: 10,
                background: 'rgba(168,85,247,0.08)', fontSize: 13, lineHeight: 1.45,
                display: 'flex', alignItems: 'flex-start', gap: 6,
              }}>
                <Icon name="chat" size={15} style={{ marginTop: 1, flexShrink: 0 }} /> {monthAthlete.comment}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Legends section — 10 000+ XP */}
      {entries.filter(e => e.total_xp >= 10000).length > 0 && (
        <div style={{ padding: '0 14px', marginBottom: 4 }}>
          <div className="ip-flat" style={{
            background: 'linear-gradient(135deg, rgba(255,184,0,0.12), rgba(244,197,66,0.06))',
            border: '1px solid rgba(255,184,0,0.4)',
            borderRadius: 18, overflow: 'hidden',
          }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '10px 14px 8px',
              borderBottom: '1px solid rgba(255,184,0,0.2)',
            }}>
              <Icon name="star" size={22} />
              <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--gold)' }}>Легенды ASA</div>
              <span style={{
                marginLeft: 'auto', background: 'rgba(255,184,0,0.2)', borderRadius: 8,
                padding: '2px 8px', fontSize: 11, fontWeight: 700, color: 'var(--gold)',
              }}>10 000+ XP</span>
            </div>
            {entries.filter(e => e.total_xp >= 10000).map((e, idx, arr) => {
              const isMe = e.tg_id === myId;
              return (
                <div key={e.tg_id} style={{
                  display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px',
                  borderBottom: idx < arr.length - 1 ? '1px solid rgba(255,184,0,0.1)' : 'none',
                  background: isMe ? 'rgba(255,184,0,0.05)' : 'transparent',
                }}>
                  <Icon name="crown" size={20} />
                  <div style={{
                    width: 34, height: 34, borderRadius: '50%', flexShrink: 0,
                    background: isMe ? 'rgba(255,184,0,0.2)' : 'rgba(255,184,0,0.1)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontWeight: 800, fontSize: 13, color: 'var(--gold)',
                    border: isMe ? '2px solid rgba(255,184,0,0.6)' : '1px solid rgba(255,184,0,0.3)',
                  }}>
                    {e.profile_name.charAt(0).toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {e.profile_name}
                      {isMe && <span className="badge badge-gold" style={{ marginLeft: 6, fontSize: 9 }}>Ты</span>}
                    </div>
                    {e.current_rank && <RankBadge rank={e.current_rank} />}
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: 14, color: 'var(--gold)' }}>
                      {Math.round(e.total_xp)} XP
                    </div>
                    {e.streak_days > 0 && <div style={{ fontSize: 11, color: 'var(--text2)' }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}><Icon name="fire" size={12} />{e.streak_days}д</span></div>}
                    <RefCount n={e.referrals} mt={2} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {entries.length >= 3 && <section className="ip-podium" aria-label="Три лучших игрока">
        {[1, 0, 2].map(i => {
          const e = entries[i];
          return <div className="ip-podium-place" key={e.tg_id} data-place={i + 1}>
            <Medal place={i + 1} size={i === 0 ? 42 : 34} />
            <b>{e.profile_name}</b><strong>{Math.round(e.total_xp)} XP</strong>
            {e.current_rank && <RankBadge rank={e.current_rank} />}
            {e.streak_days > 0 && <small className="ip-inline"><Icon name="fire" size={14} />{e.streak_days} дн</small>}
            <RefCount n={e.referrals} />
            <span className="ip-podium-step">{i + 1}</span>
          </div>;
        })}
      </section>}

      {/* Full list */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 14px 6px' }}>
        <div className="section-title" style={{ padding: 0 }}>
          {showAll ? `Все участники (${entries.length})` : `Топ 20 из ${entries.length}`}
        </div>
        {entries.length > 20 && (
          <button
            onClick={() => setShowAll(s => !s)}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--cyan)', fontSize: 13, fontWeight: 700,
            }}
          >
            {showAll ? 'Свернуть' : `Все ${entries.length}`}
          </button>
        )}
      </div>

      <div className="ip-flat" style={{ padding: 0, overflow: 'hidden' }}>
        {visible.map((e, idx) => {
          const isMe = e.tg_id === myId;
          const rankNum = entries.indexOf(e) + 1;
          return (
            <div
              key={e.tg_id}
              className="lb-row"
              style={{
                background: isMe ? 'rgba(0,200,240,0.06)' : 'transparent',
                borderLeft: isMe ? '3px solid var(--cyan)' : '3px solid transparent',
              }}
            >
              <div className="lb-rank" style={{
                color: rankNum === 1 ? 'var(--gold)' : rankNum === 2 ? '#C0C0C0' : rankNum === 3 ? '#CD7F32' : 'var(--text2)',
                fontWeight: rankNum <= 3 ? 800 : 600,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {rankNum <= 3 ? <Medal place={rankNum} size={22} /> : rankNum}
              </div>
              <div className="lb-avatar" style={{
                background: isMe ? 'rgba(0,200,240,0.15)' : 'var(--surface2)',
                color: isMe ? 'var(--cyan)' : 'var(--text)',
                fontWeight: 800, fontSize: 14,
              }}>
                {e.profile_name.charAt(0).toUpperCase()}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: isMe ? 700 : 500, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {e.profile_name}
                  {isMe && <span className="badge badge-cyan" style={{ marginLeft: 6, fontSize: 9 }}>Ты</span>}
                </div>
                {e.current_rank && (
                  <div style={{ marginTop: 2 }}>
                    <RankBadge rank={e.current_rank} />
                  </div>
                )}
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--cyan)' }}>
                  {Math.round(e.total_xp)} XP
                </div>
                {e.streak_days > 0 && (
                  <div style={{ fontSize: 11, color: 'var(--text2)', display: 'inline-flex', alignItems: 'center', gap: 3 }}><Icon name="fire" size={12} />{e.streak_days}д</div>
                )}
                <RefCount n={e.referrals} mt={2} />
              </div>
            </div>
          );
        })}
        {entries.length === 0 && (
          <div className="empty-state" style={{ padding: '40px 20px' }}>
            <div className="empty-state-icon"><Icon name="trophy" size={48} /></div>
            <div className="empty-state-title">Рейтинг пуст</div>
            <div className="empty-state-sub">Заполни профиль и зарабатывай XP</div>
          </div>
        )}
      </div>

      </div>
    </div>
  );
}
