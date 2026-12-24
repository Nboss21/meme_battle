import { useState } from 'react';
import { Lock, Mail, User as UserIcon } from 'lucide-react';
import { useAppContext } from '../../app/AppContext';
import { Dialog } from '../ui/Dialog';
import { ChompBoxer } from '../ui/Illustrations';

export function SignInModal() {
  const {
    auth,
    signInModalOpen,
    closeSignInModal,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    authLoading,
    authError,
    clearAuthError,
    isMockMode,
  } = useAppContext();

  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const supportsEmail = Boolean(auth?.supportsEmailAuth && auth.signInWithEmail && auth.registerWithEmail);
  const shownError = localError || authError;

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setLocalError('Enter a valid email address.');
      return;
    }
    if (tab === 'register') {
      if (!name.trim()) {
        setLocalError('Enter a display name.');
        return;
      }
      if (password.length < 8) {
        setLocalError('Password must be at least 8 characters.');
        return;
      }
      setLocalError(null);
      await registerWithEmail(name.trim(), trimmedEmail, password);
    } else {
      if (!password) {
        setLocalError('Enter your password.');
        return;
      }
      setLocalError(null);
      await signInWithEmail(trimmedEmail, password);
    }
  };

  return (
    <Dialog
      open={signInModalOpen}
      onClose={closeSignInModal}
      titleId="auth-modal-title"
      closeLabel="Close sign-in modal"
      className="px-md sm:px-lg pb-lg pt-xl sm:pt-2xl mt-8 sm:mt-0 max-h-[calc(100vh-2rem)] overflow-y-auto"
    >
      <div className="-mt-12 sm:-mt-20 flex flex-col items-center pointer-events-none select-none">
        <ChompBoxer />
      </div>

      <div className="flex flex-col gap-xs text-center">
        <h2
          id="auth-modal-title"
          className="font-headline text-headline-lg-mobile sm:text-headline-lg text-ink uppercase"
        >
          READY TO RUMBLE?
        </h2>
        <p className="font-body text-body-sm sm:text-body-md text-ink">
          Sign in to drop captions, vote, and submit memes to the arena.
        </p>
      </div>

      {supportsEmail && (
        <>
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 border-2 border-ink rounded overflow-hidden nb-shadow-sm"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              onClick={() => {
                setTab('login');
                setLocalError(null);
                clearAuthError();
              }}
              className={[
                'min-h-[44px] font-label text-label-sm uppercase border-r-2 border-ink cursor-pointer',
                tab === 'login' ? 'bg-primary text-on-primary' : 'bg-light-surface text-ink hover:bg-light-surface-muted',
              ].join(' ')}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'register'}
              onClick={() => {
                setTab('register');
                setLocalError(null);
                clearAuthError();
              }}
              className={[
                'min-h-[44px] font-label text-label-sm uppercase cursor-pointer',
                tab === 'register' ? 'bg-primary text-on-primary' : 'bg-light-surface text-ink hover:bg-light-surface-muted',
              ].join(' ')}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={(e) => void handleEmailSubmit(e)} noValidate className="flex flex-col gap-sm">
            {tab === 'register' && (
              <div className="relative">
                <UserIcon className="w-4 h-4 text-ink/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  type="text"
                  aria-label="Display name"
                  placeholder="Display name"
                  autoComplete="name"
                  value={name}
                  disabled={authLoading}
                  onChange={(e) => {
                    setName(e.target.value);
                    setLocalError(null);
                    clearAuthError();
                  }}
                  className="nb-shadow-sm nb-border-2 w-full min-h-[46px] bg-light-surface text-ink rounded pl-10 pr-md py-xs font-body text-body-md placeholder:text-ink/50 focus:outline-none focus:ring-2 focus:ring-secondary"
                />
              </div>
            )}
            <div className="relative">
              <Mail className="w-4 h-4 text-ink/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="email"
                aria-label="Email address"
                placeholder="Email address"
                autoComplete="email"
                value={email}
                disabled={authLoading}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setLocalError(null);
                  clearAuthError();
                }}
                className="nb-shadow-sm nb-border-2 w-full min-h-[46px] bg-light-surface text-ink rounded pl-10 pr-md py-xs font-body text-body-md placeholder:text-ink/50 focus:outline-none focus:ring-2 focus:ring-secondary"
              />
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-ink/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="password"
                aria-label="Password"
                placeholder={tab === 'register' ? 'Password (min 8 characters)' : 'Password'}
                autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
                value={password}
                disabled={authLoading}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setLocalError(null);
                  clearAuthError();
                }}
                className="nb-shadow-sm nb-border-2 w-full min-h-[46px] bg-light-surface text-ink rounded pl-10 pr-md py-xs font-body text-body-md placeholder:text-ink/50 focus:outline-none focus:ring-2 focus:ring-secondary"
              />
            </div>
            <button
              type="submit"
              disabled={authLoading}
              className="nb-btn nb-shadow nb-border-3 w-full min-h-[48px] bg-primary text-on-primary rounded px-lg py-sm font-label text-label-md uppercase hover:bg-secondary cursor-pointer disabled:opacity-60"
            >
              {authLoading
                ? tab === 'register'
                  ? 'Creating account...'
                  : 'Signing in...'
                : tab === 'register'
                  ? 'Create Account'
                  : 'Sign In with Email'}
            </button>
          </form>

          <div className="flex items-center gap-sm text-ink/60" aria-hidden="true">
            <span className="h-[2px] flex-1 bg-ink/15" />
            <span className="font-mono text-mono-sm uppercase">OR</span>
            <span className="h-[2px] flex-1 bg-ink/15" />
          </div>
        </>
      )}

      {shownError && (
        <div
          role="alert"
          className="bg-danger/20 border-2 border-ink rounded-md p-sm font-label text-label-sm text-ink text-center"
        >
          {shownError}
        </div>
      )}

      <div className="flex flex-col items-center gap-sm">
        <button
          type="button"
          disabled={authLoading}
          onClick={() => {
            setLocalError(null);
            void signInWithGoogle();
          }}
          className="nb-btn nb-shadow w-full min-h-[50px] inline-flex items-center justify-center gap-sm bg-light-surface text-ink nb-border-3 rounded px-lg py-sm font-label text-label-lg hover:bg-secondary cursor-pointer disabled:opacity-60"
        >
          <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          <span>{isMockMode ? 'Continue with Google (Demo)' : 'Continue with Google'}</span>
        </button>

        <button
          type="button"
          onClick={closeSignInModal}
          className="font-body text-body-sm text-ink/80 underline underline-offset-4 hover:text-ink py-xs min-h-[44px] cursor-pointer"
        >
          Maybe later, just browsing.
        </button>
      </div>
    </Dialog>
  );
}
