import { Lock, Pencil, ThumbsUp, Trophy } from 'lucide-react';
import { useAppContext } from '../../app/AppContext';
import { Dialog } from '../ui/Dialog';
import { ChompBoxer } from '../ui/Illustrations';

export function SignInModal() {
  const {
    signInModalOpen,
    closeSignInModal,
    signInWithGoogle,
    authLoading,
    authError,
    isMockMode,
  } = useAppContext();

  return (
    <Dialog
      open={signInModalOpen}
      onClose={closeSignInModal}
      titleId="auth-modal-title"
      closeLabel="Close sign-in modal"
      className="px-lg pb-lg pt-2xl"
    >
      <div className="-mt-20 flex flex-col items-center pointer-events-none select-none">
        <ChompBoxer />
      </div>

      <div className="flex flex-col gap-xs text-center">
        <h2
          id="auth-modal-title"
          className="font-headline text-headline-lg-mobile sm:text-headline-lg text-ink uppercase"
        >
          READY TO RUMBLE?
        </h2>
        <p className="font-body text-body-md text-ink">
          Sign in to drop captions, vote for your favorites, and claim your spot on the leaderboard.
        </p>
      </div>

      <ul className="bg-light-surface-muted border-2 border-ink rounded-md p-md flex flex-col gap-sm">
        <li className="flex items-center gap-sm">
          <span className="nb-shadow-sm w-8 h-8 rounded-sm bg-primary border-2 border-ink inline-flex items-center justify-center shrink-0">
            <Pencil className="w-4 h-4 text-ink" aria-hidden="true" />
          </span>
          <span className="font-body text-body-md text-ink">Write hilarious captions.</span>
        </li>
        <li className="flex items-center gap-sm">
          <span className="nb-shadow-sm w-8 h-8 rounded-sm bg-secondary border-2 border-ink inline-flex items-center justify-center shrink-0">
            <ThumbsUp className="w-4 h-4 text-ink" aria-hidden="true" />
          </span>
          <span className="font-body text-body-md text-ink">Vote for your favorites.</span>
        </li>
        <li className="flex items-center gap-sm">
          <span className="nb-shadow-sm w-8 h-8 rounded-sm bg-success border-2 border-ink inline-flex items-center justify-center shrink-0">
            <Trophy className="w-4 h-4 text-ink" aria-hidden="true" />
          </span>
          <span className="font-body text-body-md text-ink">Compete for the crown.</span>
        </li>
      </ul>

      {authError && (
        <div
          role="alert"
          className="bg-danger/20 border-2 border-ink rounded-md p-sm font-label text-label-sm text-ink text-center"
        >
          {authError}
        </div>
      )}

      <div className="flex flex-col items-center gap-sm pt-xs">
        <button
          type="button"
          disabled={authLoading}
          onClick={() => void signInWithGoogle()}
          className="nb-btn nb-shadow w-full min-h-[52px] inline-flex items-center justify-center gap-sm bg-light-surface text-ink nb-border-3 rounded px-lg py-md font-label text-label-lg hover:bg-primary cursor-pointer disabled:opacity-60"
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
          <span>{authLoading ? 'Signing in...' : isMockMode ? 'Continue with Google (Demo)' : 'Continue with Google'}</span>
        </button>

        <button
          type="button"
          onClick={closeSignInModal}
          className="font-body text-body-sm text-ink/80 underline underline-offset-4 hover:text-ink py-xs min-h-[44px] cursor-pointer"
        >
          Maybe later, just browsing.
        </button>
      </div>

      <div className="pt-sm border-t-2 border-ink/15 flex items-center justify-center gap-xs text-ink/75">
        <Lock className="w-4 h-4" aria-hidden="true" />
        <span className="font-body text-body-sm">
          {isMockMode ? 'Demo sign-in only (no real OAuth).' : 'Secure sign-in.'}
        </span>
      </div>
    </Dialog>
  );
}
