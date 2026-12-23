/** Top-level Sentry.ErrorBoundary fallback. */
export function Fallback() {
  return (
    <main id="main" className="stack">
      <h1>S3T Pulse hit an unexpected error</h1>
      <p>It was reported automatically. Reload the page to continue.</p>
      <button type="button" onClick={() => window.location.reload()}>
        Reload
      </button>
    </main>
  );
}
