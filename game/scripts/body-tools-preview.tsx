// Standalone modules use a test shell because production routes render Health.
// All API requests are intercepted by verify-measurement-workspaces.cjs.
import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import '../src/App';
import BodyFat from '../src/pages/BodyFat';
import Strength from '../src/pages/Strength';

const params = new URLSearchParams(location.search);
const start = params.get('kind') === 'strength' ? '/strength' : '/bodyfat';
history.replaceState({ usr: { returnTo: params.get('returnTo') } }, '', start);
createRoot(document.getElementById('root')!).render(<React.StrictMode><BrowserRouter>
  <div className="app insignia asa-classic app-sport"><main className="main-content"><Routes>
    <Route path="/bodyfat" element={<BodyFat/>}/>
    <Route path="/strength" element={<Strength/>}/>
    <Route path="*" element={<p>Тестовый маршрут</p>}/>
  </Routes></main></div>
</BrowserRouter></React.StrictMode>);
