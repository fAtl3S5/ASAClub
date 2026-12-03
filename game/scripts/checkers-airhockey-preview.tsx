// Isolated preview. Checkers requests must be intercepted by the verification script.
import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import Checkers from '../src/pages/Checkers';
import AirHockey from '../src/pages/AirHockey';
import '../src/app.css';

createRoot(document.getElementById('root')!).render(<React.StrictMode><BrowserRouter>
  <div style={{ height: '100dvh', overflow: 'auto' }}>
    {new URLSearchParams(location.search).get('game') === 'hockey' ? <AirHockey /> : <Checkers />}
  </div>
</BrowserRouter></React.StrictMode>);
