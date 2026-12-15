import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/blueprint.css';
import './styles/debugger.css';
import { App } from './App';
import { loadTelegramSdk } from './platform/telegram';

const rootEl = document.getElementById('root');
if (rootEl) {
  void loadTelegramSdk().then(() => {
    createRoot(rootEl).render(
      <StrictMode>
        <App />
      </StrictMode>
    );
  });
}
