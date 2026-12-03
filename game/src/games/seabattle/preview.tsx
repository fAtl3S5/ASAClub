// Local verification entry only. Production routes are owned by App.tsx.
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import Navigation from '../../components/Navigation';
import DurakPage from '../../pages/Durak';
import SeaBattlePage from '../../pages/SeaBattle';
import '../../app.css';
import '../../sport.css';

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><BrowserRouter>
  <div className="app app-sport"><main className="main-content">
    {location.pathname.includes('durak') ? <DurakPage /> : <SeaBattlePage />}
  </main><Navigation /></div>
</BrowserRouter></React.StrictMode>);
