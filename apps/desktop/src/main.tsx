import React from 'react';
import ReactDOM from 'react-dom/client';
import { HudApp } from './hud/HudApp';
import { OverlayApp } from './overlay/OverlayApp';
import { SettingsApp } from './settings/SettingsApp';
import './styles.css';

const hash = window.location.hash.replace('#', '');

function Root() {
  if (hash === 'overlay') return <OverlayApp />;
  if (hash === 'settings') return <SettingsApp />;
  return <HudApp />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
);
