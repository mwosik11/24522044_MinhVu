import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import * as Sentry from '@sentry/react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { Fallback } from './app/Fallback';
import { routes } from './app/routes';
import { AuthProvider } from './auth/AuthProvider';
import { initSentry } from './observability/sentry';
import { PulseProvider } from './state/PulseStore';
// Self-hosted type (no third-party font request): Barlow for reading, Barlow Condensed for signage and numbers.
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import './styles/global.css';

const sentryEnabled = initSentry();
const router = (sentryEnabled ? Sentry.wrapCreateBrowserRouterV7(createBrowserRouter) : createBrowserRouter)(routes);

const container = document.getElementById('root');
if (!container) throw new Error('#root is missing from index.html');

// React 19 createRoot with root-level error hooks wired to Sentry.
createRoot(container, {
  onUncaughtError: Sentry.reactErrorHandler(),
  onCaughtError: Sentry.reactErrorHandler(),
  onRecoverableError: Sentry.reactErrorHandler()
}).render(
  <StrictMode>
    <Sentry.ErrorBoundary fallback={<Fallback />}>
      <AuthProvider>
        <PulseProvider>
          <RouterProvider router={router} />
        </PulseProvider>
      </AuthProvider>
    </Sentry.ErrorBoundary>
  </StrictMode>
);
