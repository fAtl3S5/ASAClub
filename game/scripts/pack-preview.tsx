// Focused shell for the pack opening; API requests are intercepted by verify-pack-opening.cjs.
import React from 'react';
import { createRoot } from 'react-dom/client';
import { PackOpening, type PackTone } from '../src/components/PackOpening';
import '../src/app.css';
import '../src/hockey.css';
import '../src/hockey-hut.css';

const q = new URLSearchParams(location.search);
const tone = (q.get('tone') || undefined) as PackTone | undefined;
createRoot(document.getElementById('root')!).render(
  <div className="hk-root hut">
    <PackOpening packId={q.get('pack') || 'premium'} packName={q.get('name') || 'Премиум пак'} premium={q.get('premium') !== '0'} tone={tone}
      perks={q.get('perks') === '1'} cards={Number(q.get('cards')) || 5} price={3500} onClose={() => { document.title = 'closed'; }} />
  </div>,
);
