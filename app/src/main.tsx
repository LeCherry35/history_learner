import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import '@fontsource-variable/inter';
import '@mantine/core/styles.css';
import './styles.css';
import App from './App';
import { LangProvider } from './i18n';
import { theme } from './theme';
import { levelVars } from './progress';

for (const [k, v] of Object.entries(levelVars())) document.documentElement.style.setProperty(k, v);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider theme={theme} defaultColorScheme="auto">
      <LangProvider>
        <App />
      </LangProvider>
    </MantineProvider>
  </StrictMode>,
);
