import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './app/AppContext';
import type { ServiceContainer } from './services/serviceFactory';
import { AppShell } from './components/layout/AppShell';
import { BattlePage } from './pages/BattlePage';
import { LeaderboardPage } from './pages/LeaderboardPage';

export interface AppProps {
  injectedServices?: ServiceContainer;
}

export function App({ injectedServices }: AppProps) {
  return (
    <AppProvider injectedServices={injectedServices}>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<BattlePage />} />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
