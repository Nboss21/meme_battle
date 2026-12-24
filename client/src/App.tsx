import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './app/AppContext';
import { RequireAuth } from './auth/RequireAuth';
import { Auth0Services } from './auth/Auth0Services';
import { isAuthConfigured } from './auth/authConfig';
import { usesDevIdentity } from './services/serviceFactory';
import type { ServiceContainer } from './services/serviceFactory';
import { AppShell } from './components/layout/AppShell';
import { AdminPage } from './pages/AdminPage';
import { BattlePage } from './pages/BattlePage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { MemesPage } from './pages/MemesPage';
import { MyMemesPage } from './pages/MyMemesPage';
import { SubmitMemePage } from './pages/SubmitMemePage';

export interface AppProps {
  injectedServices?: ServiceContainer;
}

function Services({ injectedServices, children }: AppProps & { children: ReactNode }) {
  if (injectedServices || usesDevIdentity || !isAuthConfigured) {
    return <AppProvider injectedServices={injectedServices}>{children}</AppProvider>;
  }
  return (
    <Auth0Services>
      {(services) => <AppProvider injectedServices={services}>{children}</AppProvider>}
    </Auth0Services>
  );
}

export function App({ injectedServices }: AppProps) {
  return (
    <BrowserRouter>
      <Services injectedServices={injectedServices}>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<BattlePage />} />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="/memes" element={<MemesPage />} />
            <Route path="/memes/:memeId" element={<BattlePage />} />
            <Route path="/memes/:memeId/leaderboard" element={<LeaderboardPage />} />
            <Route element={<RequireAuth />}>
              <Route path="/submit" element={<SubmitMemePage />} />
              <Route path="/my-memes" element={<MyMemesPage />} />
            </Route>
            <Route element={<RequireAuth role="admin" />}>
              <Route path="/admin" element={<AdminPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Services>
    </BrowserRouter>
  );
}

export default App;
