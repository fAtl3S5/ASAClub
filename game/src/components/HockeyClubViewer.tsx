import { useEffect, useState } from 'react';
import { Gem } from 'lucide-react';
import { clubApi, type HockeyPlayer, type PublicClub } from '../api/hockey';
import { prestigeMetal } from './HockeyPrestige';
import { ClubCampus, type CampusSpot } from './ClubCampus';
import { ClubBadge } from './HockeyClub';
import { LineupBoard } from './HockeyLineup';
import { PlayerDialog } from './HockeyPlayerDialog';
import { ClubCardFrame, buildLineup, money } from './HockeyUi';
import { PlayerCard } from './PlayerCard';
import { crestCardFrame } from './HockeyCrest';

type ViewTab = 'squad' | 'collection' | 'club';
const TABS: [ViewTab, string][] = [['squad', 'Состав'], ['collection', 'Коллекция'], ['club', 'Клуб']];
const NO_COUNTS = { G: 0, D: 0, F: 0, RES: 0 };
const errText = (e: unknown) => (e as Error).message || 'Не удалось открыть клуб. Попробуйте ещё раз.';

// Another athlete's club, full screen: its lineup on the ice, its collection and its arena. View only, no coins.
export function ClubViewer({ userId, onClose }: { userId: number; onClose: () => void }) {
  const [club, setClub] = useState<PublicClub | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<ViewTab>('squad');
  const [card, setCard] = useState<HockeyPlayer | null>(null);
  const [spot, setSpot] = useState<CampusSpot | null>(null);

  useEffect(() => {
    let alive = true;
    clubApi.publicClub(userId).then(c => { if (alive) setClub(c); }).catch(e => { if (alive) setError(errText(e)); });
    return () => { alive = false; };
  }, [userId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !card) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card, onClose]);

  return (
    <div className="hut-viewer-overlay" role="dialog" aria-modal="true" aria-label={club ? `Клуб ${club.name}` : 'Клуб'}>
      <div className="hut-viewer">
        <header className="hut-viewer-head">
          <button type="button" className="hut-crumb" onClick={onClose}>‹ Лига</button>
          {club && (
            <>
              <div className="hut-viewer-id">
                <ClubBadge emblem={club.emblem} crest={club.crest} bg={club.color1_hex} fg={club.color2_hex} size={58} />
                <div>
                  <h2 className="hut-viewer-name">{club.name}</h2>
                  <p className="hut-viewer-city">{club.city || 'Город не указан'}{club.is_me ? '. Ваш клуб' : ''}</p>
                  {club.prestige && <p className={`hut-prestige-tag metal-${prestigeMetal(club.prestige.tier)}`}><Gem size={13} aria-hidden="true" /> {club.prestige.title}</p>}
                </div>
              </div>
              <dl className="hut-viewer-stats">
                <div><dt>Сила</dt><dd className="hk-num">{club.strength}</dd></div>
                <div><dt>Титулы</dt><dd className="hk-num">{club.titles}</dd></div>
                <div><dt>Сезоны</dt><dd className="hk-num">{club.seasons}</dd></div>
                <div><dt>Игроки</dt><dd className="hk-num">{club.collection.total}</dd></div>
              </dl>
            </>
          )}
        </header>

        {error && <p className="hk-error" role="alert">{error}</p>}
        {!club && !error && <p className="hut-loading">Загружаем клуб…</p>}

        {club && (
          <>
            <nav className="hut-viewer-tabs" aria-label="Разделы клуба">
              {TABS.map(([key, label]) => (
                <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>
              ))}
            </nav>

            {/* The visiting club's frame applies even to cards the viewer also owns. */}
            <ClubCardFrame.Provider value={crestCardFrame(club.crest)}>
            <div className="hut-viewer-body">
              {tab === 'squad' && (club.squad.length
                ? <LineupBoard lineup={buildLineup(club.squad)} onOpen={setCard} />
                : <p className="hk-empty">Состав ещё не собран.</p>)}

              {tab === 'collection' && (club.collection.items.length
                ? (
                  <>
                    <p className="hk-meta">
                      {club.collection.total > club.collection.items.length
                        ? `Лучшие ${club.collection.items.length} из ${money(club.collection.total)} игроков`
                        : `Игроков: ${club.collection.total}`}
                    </p>
                    <div className="hk-grid" style={{ marginTop: 10 }}>
                      {club.collection.items.map(p => (
                        <PlayerCard key={p.id} p={p} onOpen={() => setCard(p)} footer={p.owned ? 'Есть у вас' : `${money(p.price ?? 0)} ₳`} />
                      ))}
                    </div>
                  </>
                )
                : <p className="hk-empty">В коллекции пока нет игроков.</p>)}

              {tab === 'club' && (
                <div className="hut-viewer-club">
                  <div className="hut-campus-stage hut-viewer-campus">
                    <ClubCampus arenaName={club.arena.name} arenaLevel={club.arena.level}
                      levels={{ sponsor: club.buildings.sponsor, training: club.buildings.training, bar: club.buildings.bar ?? 0 }}
                      house={club.cosmetic_ids?.house ?? null} car={club.cosmetic_ids?.car ?? null}
                      objects={(club.base_objects ?? []).filter(o => o.cx != null && o.cz != null) as { id: number; item_id: string; cx: number; cz: number; rot: number }[]}
                      decor={club.cosmetic_ids ?? undefined}
                      cleared={club.base_cleared}
                      color1={club.color1_hex} color2={club.color2_hex} selected={spot} focus={spot}
                      onSelect={s => setSpot(prev => (prev === s ? null : s))} label={`Клуб ${club.name} в 3D`} />
                  </div>
                  <div className="hut-viewer-tile">
                    <span className="hut-viewer-kicker">Арена</span>
                    <strong>{club.arena.name}</strong>
                    <span className="hk-meta">Уровень {club.arena.level}, {club.arena.capacity.toLocaleString('ru-RU')} мест</span>
                  </div>
                  <div className="hut-viewer-tile">
                    <span className="hut-viewer-kicker">Спонсорский офис</span>
                    <strong className="hk-num">Уровень {club.buildings.sponsor}</strong>
                  </div>
                  <div className="hut-viewer-tile">
                    <span className="hut-viewer-kicker">Тренировочная база</span>
                    <strong className="hk-num">Уровень {club.buildings.training}</strong>
                  </div>
                  <div className="hut-viewer-tile">
                    <span className="hut-viewer-kicker">Бар для болельщиков</span>
                    <strong className="hk-num">Уровень {club.buildings.bar ?? 0}</strong>
                  </div>
                  <div className="hut-viewer-tile">
                    <span className="hut-viewer-kicker">Дом и машина</span>
                    <strong>{club.cosmetics.house ?? 'Дома нет'}</strong>
                    <span className="hk-meta">{club.cosmetics.car ?? 'Машины нет'}</span>
                  </div>
                </div>
              )}
            </div>
            </ClubCardFrame.Provider>
          </>
        )}
      </div>

      {card && <ClubCardFrame.Provider value={crestCardFrame(club?.crest)}>
        <PlayerDialog player={card} coins={0} busy={false} squadSlot={null} counts={NO_COUNTS}
          level={null} maxLevel={0} readOnly onClose={() => setCard(null)} />
      </ClubCardFrame.Provider>}
    </div>
  );
}
