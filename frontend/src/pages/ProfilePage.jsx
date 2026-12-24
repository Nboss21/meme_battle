import { useAuth0 } from '@auth0/auth0-react';

export function ProfilePage({ me, meError }) {
  const { user } = useAuth0();

  return (
    <section className="card stack">
      <h1>Authenticated Profile</h1>
      <p>
        <strong>Auth0 Name:</strong> {user?.name || 'N/A'}
      </p>
      <p>
        <strong>Email:</strong> {user?.email || 'N/A'}
      </p>
      <p>
        <strong>Auth0 Subject (sub):</strong> <code>{me?.id || user?.sub || 'N/A'}</code>
      </p>
      <p>
        <strong>Server-Verified Role:</strong>{' '}
        <span className="status-pill">{me?.role || 'Loading...'}</span>
      </p>
      {meError && (
        <p className="error-box" role="alert">
          Could not verify backend profile: {meError}
        </p>
      )}
    </section>
  );
}
