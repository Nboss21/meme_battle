import { useAuth0 } from '@auth0/auth0-react';
import { useLocation } from 'react-router-dom';

export function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading, error, loginWithRedirect } = useAuth0();
  const location = useLocation();

  if (isLoading) {
    return (
      <section className="card" aria-busy="true">
        <p>Checking authentication...</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="card error-box" role="alert">
        <h2>Authentication Error</h2>
        <p>{error.message}</p>
        <button
          type="button"
          onClick={() => loginWithRedirect({ appState: { returnTo: location.pathname } })}
        >
          Try Signing In Again
        </button>
      </section>
    );
  }

  if (!isAuthenticated) {
    return (
      <section className="card" role="region" aria-label="Authentication required">
        <h2>Sign in required</h2>
        <p>You must be signed in with Auth0 to access this page.</p>
        <button
          type="button"
          onClick={() => loginWithRedirect({ appState: { returnTo: location.pathname } })}
        >
          Log In
        </button>
      </section>
    );
  }

  return children;
}
