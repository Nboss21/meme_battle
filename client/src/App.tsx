import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './app/AppContext';
import type { ServiceContainer } from './services/serviceFactory';
import { AppShell } from './components/layout/AppShell';
import { BattlePage } from './pages/BattlePage';

const LeaderboardPage = lazy(() =>
  import('./pages/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage })),
);
const BattlesPage = lazy(() =>
  import('./pages/BattlesPage').then((m) => ({ default: m.BattlesPage })),
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })),
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);

function RouteFallback() {
  return (
    <div className="py-xl text-center font-label text-label-md text-ink uppercase">
      Loading...
    </div>
  );
}

export interface AppProps {
  injectedServices?: ServiceContainer;
}

export function App({ injectedServices }: AppProps) {
  return (
    <AppProvider injectedServices={injectedServices}>
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route element={<AppShell />}>
              <Route path="/" element={<BattlePage />} />
              <Route path="/battles" element={<BattlesPage />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
