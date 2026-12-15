import '@mantine/core/styles.css';
import '@mantine/charts/styles.css';
import '@mantine/notifications/styles.css'; // must come after core styles
import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { LocalizedModalsProvider } from './components/LocalizedModalsProvider';
import { startErrorTracking } from './errors/errorTracking';
import './i18n';
import { theme } from './theme';

startErrorTracking();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider theme={theme}>
      <LocalizedModalsProvider>
        <Notifications position="top-right" />
        <App />
      </LocalizedModalsProvider>
    </MantineProvider>
  </StrictMode>,
);
