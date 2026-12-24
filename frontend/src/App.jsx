import { useAuth0 } from '@auth0/auth0-react';
import { useEffect, useMemo, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { createAuthenticatedApi } from './api/apiClient.js';
import { Navbar } from './components/Navbar.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { AdminPage } from './pages/AdminPage.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { LeaderboardPage } from './pages/LeaderboardPage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { SubmitCaptionPage } from './pages/SubmitCaptionPage.jsx';

export function App() {
  const { isAuthenticated, getAccessTokenSilently } = useAuth0();
  const [me, setMe] = useState(null);
  const [meError, setMeError] = useState('');

  const api = useMemo(
    () => createAuthenticatedApi(getAccessTokenSilently),
    [getAccessTokenSilently],
  );

  useEffect(() => {
    let cancelled = false;
    if (!isAuthenticated) {
      setMe(null);
      setMeError('');
      return;
    }

    api
      .getMe()
      .then((profile) => {
        if (!cancelled) {
          setMe(profile);
          setMeError('');
        }
      })
      .catch((err) => {
        if (!cancelled) setMeError(err.message);
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, api]);

  return (
    <div className="app-shell">
      <Navbar me={me} />
      <main className="container">
        <Routes>
          <Route path="/" element={<HomePage api={api} me={me} />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route
            path="/submit"
            element={
              <ProtectedRoute>
                <SubmitCaptionPage api={api} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage me={me} meError={meError} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <AdminPage api={api} me={me} />
              </ProtectedRoute>
            }
          />
        </Routes>
      </main>
    </div>
  );
}

export default App;
