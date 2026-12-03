import React, { useLayoutEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './club-embedded.css';
import ErrorBoundary from './ErrorBoundary';
import { finishBootstrap } from './bootstrap';
import { startOnHome } from './startRoute';
import { markDeviceClass } from './lib/devicePerf';

startOnHome();
markDeviceClass();
document.documentElement.dataset.brand = 'atlant';

function StartupCommit() {
  useLayoutEffect(finishBootstrap, []);
  return null;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter basename="/game">
      <StartupCommit />
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </BrowserRouter>
  </React.StrictMode>,
);
