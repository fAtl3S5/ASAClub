import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ClubEditor } from '../src/components/HockeyClub';
import { ClubCardFrame } from '../src/components/HockeyUi';
import { PlayerCard } from '../src/components/PlayerCard';
import type { HockeyPlayer } from '../src/api/hockey';
import * as sound from '../src/components/HockeySound';
import '../src/App';
import '../src/cardgame.css';
import '../src/club-workspace.css';
import '../src/hockey-fonts.css';
import '../src/hockey.css';
import '../src/hockey-hut.css';
import '../src/hm7-shell.css';

document.documentElement.dataset.brand = 'atlant';
const club = { name: 'Северные волки', city: 'Новосибирск', emblem: 'wolf', crest: 'shield:plain',
  color1: 'navy', color2: 'ice', color1_hex: '#142744', color2_hex: '#c2eeff', created: true,
  colors: { navy: '#142744', ice: '#c2eeff', red: '#bb1938' }, emblems: ['wolf','shield'], crests: ['shield'] };
const root = createRoot(document.getElementById('root')!);
const player: HockeyPlayer = {id:'preview-player',latin_name:'Ice Captain',full_name_ru:'Алексей Морозов',birth_date:'1995-01-01',
  nationality:'RUS',number:10,position:'C',shoots:'L',height_cm:185,weight_kg:90,club_id:'NHL-EDM',league:'NHL',
  photo_status:'missing',photo_path:null,status:'active',ovr:88,attrs:{speed:88,skating:87,passing:90},owned:true,price:null};
Object.assign(window, { clubAppearanceTest: { sound, unmount: () => root.unmount() } });
root.render(<React.StrictMode><BrowserRouter><main className="hk-root hut hut-light" style={{padding:16}}>
  <div className="hm7-shell"><ClubEditor initialClub={club}/></div>
  <section aria-label="Проверка рамок" style={{display:'flex',gap:12,marginTop:24}}>
    <div id="own-card" style={{width:'30%'}}><PlayerCard p={player}/></div>
    <div id="opponent-card" style={{width:'30%'}}><ClubCardFrame.Provider value="g"><PlayerCard p={player}/></ClubCardFrame.Provider></div>
    <div id="store-card" style={{width:'30%'}}><PlayerCard p={{...player,owned:false}}/></div>
  </section>
</main></BrowserRouter></React.StrictMode>);
