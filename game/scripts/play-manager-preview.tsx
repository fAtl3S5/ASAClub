// Focused fallback shell; API requests are intercepted by verify-play-manager.cjs.
import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Play from '../src/pages/Play';
import Manager from '../src/pages/Manager';
import Navigation from '../src/components/Navigation';
import '../src/app.css';
import '../src/sport.css';

const start = new URLSearchParams(location.search).get('path') === '/manager' ? '/manager' : '/play';
history.replaceState(null, '', start);
createRoot(document.getElementById('root')!).render(<React.StrictMode><BrowserRouter>
  <div className="app app-sport"><main className="main-content"><Routes>
    <Route path="/play" element={<Play />} /><Route path="/manager" element={<Manager />} />
    <Route path="*" element={<p>Тестовый маршрут</p>} />
  </Routes></main><Navigation /></div>
</BrowserRouter></React.StrictMode>);
