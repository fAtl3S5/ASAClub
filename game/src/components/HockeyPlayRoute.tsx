import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { clubApi, ladderApi } from '../api/hockey';
import { pvpApi, type NextExtra } from '../api/hockeyPlay';
import { PvpPanel } from './HockeyDuel';
import { LadderBlock } from './HockeyLadder';
import { PlayoffBlock } from './HockeyPlayoff';
import type { NavigateFn } from './HockeyUi';
import '../hm6-compete.css';
import '../hm7-play.css';
import '../hm8-home.css';

// What opens after «Играть» (round 7). First ONE question: against the league's teams or against other athletes. Only
// then the buttons of that mode. Every level has «Назад»: a level down, and from the choice back to the team's home.
//   choice → pve (the season: next match) → table | playoff
//          → pvp (rating match, challenge an athlete)
type Level = 'choice' | 'pve' | 'table' | 'playoff' | 'pvp';
const UP: Record<Level, Level | null> = { choice: null, pve: 'choice', pvp: 'choice', table: 'pve', playoff: 'pve' };
const TITLE: Record<Level, string> = { choice: 'Играть', pve: 'Сезон', table: 'Таблица лиги', playoff: 'Плей-офф', pvp: 'Против атлетов' };
// A level is remembered only while the player steps out to fix the squad and comes back; «Играть» always asks again.
export const PLAY_RETURN = 'asa.hm7.playReturn';
const returning = (): Level => {
  try {
    const v = sessionStorage.getItem(PLAY_RETURN) as Level | null;
    sessionStorage.removeItem(PLAY_RETURN);
    return v && v in UP ? v : 'choice';
  } catch { return 'choice'; }
};

// The two pictures of the choice (round 8), drawn for it with thin lines; they move only by transform and opacity.
// «Сезон»: the cup on the ice sways a little, a puck slides up to it, sparks twinkle.
function SeasonArt() {
  return (
    <svg className="hm8p-art" viewBox="0 0 358 170" preserveAspectRatio="xMaxYMin meet" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="hm8p-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff1b3" /><stop offset="0.45" stopColor="#ffd65a" /><stop offset="1" stopColor="#c08a1e" /></linearGradient>
        <linearGradient id="hm8p-trail" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ffffff" stopOpacity="0" /><stop offset="1" stopColor="#ffffff" stopOpacity="0.7" /></linearGradient>
      </defs>
      <path d="M0 150Q179 112 358 150" stroke="rgba(255,255,255,0.13)" strokeWidth="1.5" />
      <path d="M0 162Q179 126 358 162" stroke="rgba(214,69,90,0.25)" strokeWidth="1.5" />
      <circle cx="150" cy="142" r="28" stroke="rgba(255,255,255,0.10)" strokeWidth="1.5" />
      <ellipse cx="287" cy="106" rx="34" ry="6" fill="rgba(3,8,20,0.35)" />
      <g transform="translate(252 22)">
        <g className="hm8p-cup">
          <path d="M8 14H1.500c0 15 6 22 15 23M62 14h6.500c0 15-6 22-15 23" stroke="#ffd65a" strokeWidth="2.400" strokeLinecap="round" />
          <path d="M8 8h54v22c0 14-12 24-27 24S8 44 8 30z" fill="url(#hm8p-gold)" stroke="#a8741c" strokeWidth="1.200" />
          <path d="M9.500 12.500h51" stroke="rgba(255,255,255,0.6)" strokeWidth="1.200" />
          <path d="M17 18c-1 11 2 20 9 26" stroke="rgba(255,255,255,0.55)" strokeWidth="1.400" strokeLinecap="round" />
          <path d="M35 21.500l2.200 4.500 5 .700-3.600 3.500.900 5-4.500-2.400-4.500 2.400.900-5-3.600-3.500 5-.700z" fill="rgba(255,255,255,0.9)" />
          <path d="M29 54h12l-2 10h-8z" fill="#e0b23b" stroke="#a8741c" strokeWidth="1" />
          <rect x="22" y="64" width="26" height="8" rx="2" fill="#ffd65a" stroke="#a8741c" strokeWidth="1" />
          <rect x="16" y="72" width="38" height="11" rx="2.500" fill="#e0b23b" stroke="#a8741c" strokeWidth="1" />
          <path d="M21 77.500h28" stroke="rgba(58,39,0,0.45)" strokeWidth="1" />
        </g>
      </g>
      <path className="hm8p-trail" d="M40 141 210 123" stroke="url(#hm8p-trail)" strokeWidth="2.500" strokeLinecap="round" />
      <g className="hm8p-puck">
        <ellipse cx="40" cy="143" rx="12" ry="4.500" fill="#0b1428" />
        <path d="M28 140.500v2.500c0 2.500 5.400 4.500 12 4.500s12-2 12-4.500v-2.500" fill="#0b1428" />
        <ellipse cx="40" cy="140.500" rx="12" ry="4.500" fill="#1b2950" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
      </g>
      <path className="hm8p-spark" d="M232 22l1.600 4.400 4.400 1.600-4.400 1.600-1.600 4.400-1.600-4.400-4.400-1.600 4.400-1.600z" fill="#fff" />
      <path className="hm8p-spark b" d="M334 54l1.200 3.300 3.300 1.200-3.300 1.200-1.200 3.300-1.200-3.300-3.300-1.200 3.300-1.200z" fill="#fff" />
      <path className="hm8p-spark c" d="M240 92l1 2.800 2.800 1-2.800 1-1 2.800-1-2.800-2.800-1 2.800-1z" fill="#ffd65a" />
    </svg>
  );
}
// «Против атлетов»: two sticks swing in and cross over a puck; a spark flashes where they meet.
function DuelArt() {
  return (
    <svg className="hm8p-art" viewBox="0 0 358 170" preserveAspectRatio="xMaxYMin meet" fill="none" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
      <path d="M0 160Q179 124 358 160" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
      <ellipse cx="280" cy="153" rx="46" ry="6" fill="rgba(3,8,20,0.35)" />
      <g className="hm8p-stick-l">
        <path d="M330 16 244 140" stroke="#ffffff" strokeWidth="4.500" />
        <path d="M326.500 21 320 30.400" stroke="#1b2950" strokeWidth="4.500" strokeLinecap="butt" />
        <path d="M246 137q-7 14-32 14h-4" stroke="#ffffff" strokeWidth="6" />
        <path d="M226 150.200l-2 .4M220 150.800h-2" stroke="#8a1f35" strokeWidth="1.400" />
      </g>
      <g className="hm8p-stick-r">
        <path d="M230 16 316 140" stroke="#ffd0d8" strokeWidth="4.500" />
        <path d="M233.500 21 240 30.400" stroke="#3d0d1b" strokeWidth="4.500" strokeLinecap="butt" />
        <path d="M314 137q7 14 32 14h4" stroke="#ffd0d8" strokeWidth="6" />
        <path d="M334 150.200l2 .4M340 150.800h2" stroke="#8a1f35" strokeWidth="1.400" />
      </g>
      <g>
        <ellipse cx="280" cy="152" rx="11" ry="4.200" fill="#0b1428" />
        <ellipse cx="280" cy="149.800" rx="11" ry="4.200" fill="#2a0a14" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
      </g>
      <path className="hm8p-flash" d="M280 72l3.500 10.500 10-4.500-6 9.200 10.500 3.300-10.500 3.300 6 9.200-10-4.500L280 109l-3.500-10.500-10 4.500 6-9.200-10.500-3.300 10.500-3.300-6-9.200 10 4.500z" fill="#ffd65a" stroke="#fff" strokeWidth="1" />
      <circle className="hm8p-spark" cx="222" cy="44" r="2.600" fill="#fff" />
      <circle className="hm8p-spark b" cx="342" cy="104" r="3.200" fill="#fff" />
      <circle className="hm8p-spark c" cx="214" cy="112" r="2.200" fill="#ffd0d8" />
    </svg>
  );
}

export default function HockeyPlayRoute({ onChanged, onNavigate }: { onChanged?: () => void; onNavigate?: NavigateFn }) {
  const [level, setLevel] = useState<Level>(returning);
  // null: not known yet, or the request failed. Only an answer that says «no club» shows the gate.
  const [hasClub, setHasClub] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    clubApi.get().then(c => { if (alive) setHasClub(!!c.created); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  // the live line under each big button: the season's next round and the chance, the rating and the place among athletes
  const [season, setSeason] = useState<string | null | undefined>(undefined);   // undefined: loading; null: nothing to say
  const [duel, setDuel] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (level !== 'choice' || season !== undefined) return;
    let alive = true;
    // the first ever read creates the player's ladder row; two reads at once can race there, so a failure is asked once more
    ladderApi.get().catch(() => new Promise(r => window.setTimeout(r, 400)).then(() => ladderApi.get())).then(d => {
      if (!alive) return;
      const chance = (d.next as (typeof d.next & NextExtra) | null)?.win_chance;
      setSeason(d.next ? `Тур ${d.games + 1}${chance != null ? ` · шанс ${chance}%` : ''}` : (d.leagues[d.league]?.title ?? null));
    }).catch(() => { if (alive) setSeason(null); });
    pvpApi.get().then(p => { if (alive) setDuel(`Рейтинг ${p.rating}${p.place > 0 ? ` · место ${p.place}` : ''}`); }).catch(() => { if (alive) setDuel(null); });
    return () => { alive = false; };
  }, [level, season]);
  const go = (next: Level) => { setLevel(next); window.scrollTo?.({ top: 0 }); };
  const back = () => { const up = UP[level]; if (up) go(up); else onNavigate?.('play'); };
  // stepping out to the squad: «Играть» will bring the player back to the level he left
  const leave: NavigateFn = (next, place) => {
    if (next === 'squad') { try { sessionStorage.setItem(PLAY_RETURN, level); } catch { /* fine */ } }
    onNavigate?.(next, place);
  };

  return (
    <div className="p7">
      <div className="p7-head">
        <button type="button" className="p7-back" onClick={back} aria-label={level === 'choice' ? 'Назад: моя команда' : 'Назад'}><ArrowLeft size={20} aria-hidden="true" /></button>
        <h2 className="p7-title">{TITLE[level]}</h2>
      </div>

      {hasClub === false ? (
        <section className="p7-card p7-gate" aria-label="Сначала создай клуб">
          <b className="p7-h">Сначала создай клуб</b>
          <p className="p7-dim">Без клуба играть нельзя. Он создаётся бесплатно и один раз: название, эмблема и цвета.</p>
          <button type="button" className="p7-cta" onClick={() => onNavigate?.('club')}>Создать клуб бесплатно</button>
        </section>
      ) : level === 'choice' ? (
        <div className="hm8p">
          <p className="hm8p-lead">С кем играем?</p>
          <button type="button" className="hm8p-card pve" onClick={() => go('pve')}>
            <SeasonArt />
            <b>Сезон</b>
            <span>Лига против команд компьютера. Поднимайся выше и бери Кубок в плей-офф.</span>
            {season !== null && <span className={`hm8p-live${season === undefined ? ' wait' : ''}`}><i aria-hidden="true" />{season ?? 'Загружаем…'}</span>}
          </button>
          <button type="button" className="hm8p-card pvp" onClick={() => go('pvp')}>
            <DuelArt />
            <b>Против атлетов</b>
            <span>Твой состав против составов академии. Рейтинг и вызов друга, даже если он не в сети.</span>
            {duel !== null && <span className={`hm8p-live${duel === undefined ? ' wait' : ''}`}><i aria-hidden="true" />{duel ?? 'Загружаем…'}</span>}
          </button>
        </div>
      ) : level === 'playoff' ? (
        <PlayoffBlock onChanged={onChanged} onLadder={() => go('pve')} />
      ) : level === 'pvp' ? (
        <PvpPanel onChanged={onChanged} />
      ) : (
        <LadderBlock view={level === 'table' ? 'table' : 'main'} onView={go} onChanged={onChanged} onNavigate={leave} onNoClub={() => setHasClub(v => v ?? false)} />
      )}
    </div>
  );
}
