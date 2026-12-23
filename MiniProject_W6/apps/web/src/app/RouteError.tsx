import { useEffect } from 'react';
import * as Sentry from '@sentry/react';
import { Link, useRouteError } from 'react-router';

/** Route-level error element: reports to Sentry and keeps the user oriented. */
export function RouteError() {
  const error = useRouteError();
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);
  return (
    <main id="main" className="stack" tabIndex={-1}>
      <h1>Something went wrong</h1>
      <p>The error was reported. You can go back and try again.</p>
      <Link to="/">Back to the overview</Link>
    </main>
  );
}
