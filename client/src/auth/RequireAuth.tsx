import { Outlet, useNavigate } from 'react-router-dom';
import { useAppContext } from '../app/AppContext';
import {
  AccessDeniedPanel,
  LeaderboardSkeleton,
  SessionExpiredPanel,
  SignInRequiredPanel,
} from '../components/ui/StatusPanels';

/** Hides pages from people who cannot use them. The API enforces the same rules itself. */
export function RequireAuth({ role = 'user' }: { role?: 'user' | 'admin' }) {
  const { user, authLoading, sessionExpired, openSignInModal } = useAppContext();
  const navigate = useNavigate();

  if (!user) {
    if (authLoading) return <LeaderboardSkeleton label="Checking your sign-in" />;
    return (
      <div className="max-w-[460px] w-full mx-auto">
        {sessionExpired ? (
          <SessionExpiredPanel onSignIn={() => openSignInModal('protected-page')} />
        ) : (
          <SignInRequiredPanel onSignIn={() => openSignInModal('protected-page')} />
        )}
      </div>
    );
  }
  if (role === 'admin' && user.role !== 'admin') {
    return (
      <div className="max-w-[460px] w-full mx-auto">
        <AccessDeniedPanel onBack={() => navigate('/')} />
      </div>
    );
  }
  return <Outlet />;
}
