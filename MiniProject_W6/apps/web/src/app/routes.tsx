import type { RouteObject } from 'react-router';
import { HomePage } from '../features/home/HomePage';
import { Layout } from './Layout';
import { NotFound } from './NotFound';
import { RouteError } from './RouteError';

/** Route-level code splitting: only the overview ships in the first bundle (better LCP). */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'tracker', lazy: async () => ({ Component: (await import('../features/tracker/TrackerPage')).TrackerPage }) },
      { path: 'reels', lazy: async () => ({ Component: (await import('../features/reels/ReelsPage')).ReelsPage }) },
      { path: 'dossiers', lazy: async () => ({ Component: (await import('../features/dossiers/DossiersPage')).DossiersPage }) },
      { path: 'dossier/:id', lazy: async () => ({ Component: (await import('../features/dossiers/DossierPage')).DossierPage }) },
      { path: '*', element: <NotFound /> }
    ]
  }
];
