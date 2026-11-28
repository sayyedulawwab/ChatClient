/** Shown while the app restores the session from the refresh cookie on start. */
export const AuthLoading = () => (
  <main className="auth-page">
    <div className="auth-card center" role="status">
      <p className="muted">Loading…</p>
    </div>
  </main>
);
