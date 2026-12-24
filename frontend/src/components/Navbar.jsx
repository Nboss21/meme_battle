import { useAuth0 } from '@auth0/auth0-react';
import { Link } from 'react-router-dom';

export function Navbar({ me }) {
  const { isAuthenticated, isLoading, error, user, loginWithRedirect, logout } = useAuth0();

  return (
    <header className="navbar">
      <div className="nav-links">
        <Link to="/" className="brand">
          Meme Battle
        </Link>
        <Link to="/">Arena</Link>
        <Link to="/leaderboard">Leaderboard</Link>
        <Link to="/submit">Submit Caption</Link>
        <Link to="/profile">Profile</Link>
        {me?.role === 'ADMIN' && <Link to="/admin">Admin</Link>}
      </div>

      <div className="nav-auth">
        {isLoading && <span className="status-pill">Loading auth...</span>}
        {error && (
          <span className="status-pill error-pill" role="alert">
            Auth error: {error.message}
          </span>
        )}
        {!isLoading && !isAuthenticated && (
          <button
            type="button"
            onClick={() => loginWithRedirect({ appState: { returnTo: window.location.pathname } })}
          >
            Log In
          </button>
        )}
        {!isLoading && isAuthenticated && (
          <>
            <span className="user-badge">
              {user?.name || user?.email || 'Authenticated User'}
              {me?.role ? ` (${me.role})` : ''}
            </span>
            <button
              type="button"
              onClick={() => logout({ logoutParams: { returnTo: window.location.origin } })}
            >
              Log Out
            </button>
          </>
        )}
      </div>
    </header>
  );
}
