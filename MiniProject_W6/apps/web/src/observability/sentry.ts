import { useEffect } from 'react';
import * as Sentry from '@sentry/react';
import { createRoutesFromChildren, matchRoutes, useLocation, useNavigationType } from 'react-router';
import { config } from '../lib/config';

/**
 * Sentry: errors (React 19 root hooks + ErrorBoundary + route errorElement) and performance.
 * browserTracingIntegration records the Core Web Vitals (LCP, CLS, INP) of every page load and
 * navigation; the React Router v7 integration names transactions by route (/dossier/:id).
 */
export function initSentry(): boolean {
  if (!config.sentry) return false;
  Sentry.init({
    dsn: config.sentry.dsn,
    environment: config.sentry.environment,
    integrations: [Sentry.reactRouterV7BrowserTracingIntegration({ useEffect, useLocation, useNavigationType, createRoutesFromChildren, matchRoutes })],
    tracesSampleRate: 1.0,
    // Only same-origin API calls get trace headers; third parties (Firebase, Pusher, R2) never do.
    tracePropagationTargets: config.apiBaseUrl ? [config.apiBaseUrl] : [/^\/api\//]
  });
  return true;
}
