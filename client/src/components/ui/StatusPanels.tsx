import { Button } from './Button';
import {
  ChompClock,
  ChompEmptySpeech,
  ChompNetworkError,
  ChompStop,
  TrophyHero,
} from './Illustrations';

export function EmptyCaptionsPanel({ onWriteFirst }: { onWriteFirst?: () => void }) {
  return (
    <article className="nb-shadow-lg nb-border-3 bg-light-surface rounded-lg p-xl flex flex-col items-center text-center gap-md">
      <ChompEmptySpeech />
      <div className="flex flex-col gap-xs">
        <h3 className="font-headline text-headline-md text-ink uppercase">AWKWARD SILENCE...</h3>
        <p className="font-body text-body-md text-ink">Be the first to make everyone laugh.</p>
      </div>
      {onWriteFirst && (
        <Button variant="primary" thickBorder onClick={onWriteFirst}>
          WRITE THE FIRST CAPTION
        </Button>
      )}
    </article>
  );
}

export function EmptyLeaderboardPanel({ onGoToBattle }: { onGoToBattle?: () => void }) {
  return (
    <article className="nb-shadow-lg nb-border-3 bg-light-surface rounded-lg p-xl flex flex-col items-center text-center gap-md">
      <TrophyHero />
      <div className="flex flex-col gap-xs">
        <h3 className="font-headline text-headline-md text-ink uppercase">THE CROWN IS UP FOR GRABS!</h3>
        <p className="font-body text-body-md text-ink">Submit a caption and earn the first vote.</p>
      </div>
      {onGoToBattle && (
        <Button variant="primary" thickBorder onClick={onGoToBattle}>
          BACK TO THE BATTLE
        </Button>
      )}
    </article>
  );
}

export function NetworkErrorPanel({
  message = "We couldn't load the battle. Give it another shot.",
  onRetry,
}: {
  message?: string;
  onRetry: () => void;
}) {
  return (
    <article className="nb-shadow-lg nb-border-3 bg-light-surface rounded-lg p-lg flex flex-col items-center text-center gap-md">
      <ChompNetworkError />
      <div className="flex flex-col gap-xs">
        <h3 className="font-headline text-headline-md text-ink uppercase">OOPS. THE INTERNET TRIPPED.</h3>
        <p className="font-body text-body-sm text-ink">{message}</p>
      </div>
      <Button variant="primary" thickBorder fullWidth onClick={onRetry}>
        TRY AGAIN
      </Button>
    </article>
  );
}

export function SessionExpiredPanel({ onSignIn }: { onSignIn: () => void }) {
  return (
    <article className="nb-shadow-lg nb-border-3 bg-light-surface rounded-lg p-lg flex flex-col items-center text-center gap-md">
      <ChompClock />
      <div className="flex flex-col gap-xs">
        <h3 className="font-headline text-headline-md text-ink uppercase">TIME FOR A QUICK SIGN-IN.</h3>
        <p className="font-body text-body-sm text-ink">Sign in again to continue the battle.</p>
      </div>
      <Button variant="primary" thickBorder fullWidth onClick={onSignIn}>
        SIGN IN AGAIN
      </Button>
    </article>
  );
}

export function SignInRequiredPanel({ onSignIn }: { onSignIn: () => void }) {
  return (
    <article className="nb-shadow-lg nb-border-3 bg-light-surface rounded-lg p-lg flex flex-col items-center text-center gap-md">
      <ChompStop />
      <div className="flex flex-col gap-xs">
        <h3 className="font-headline text-headline-md text-ink uppercase">MEMBERS ONLY.</h3>
        <p className="font-body text-body-sm text-ink">Sign in to send memes and follow their status.</p>
      </div>
      <Button variant="primary" thickBorder fullWidth onClick={onSignIn}>
        SIGN IN
      </Button>
    </article>
  );
}

export function AccessDeniedPanel({ onBack }: { onBack?: () => void }) {
  return (
    <article className="nb-shadow-lg nb-border-3 bg-light-surface rounded-lg p-lg flex flex-col items-center text-center gap-md">
      <ChompStop />
      <div className="flex flex-col gap-xs">
        <h3 className="font-headline text-headline-md text-ink uppercase">NICE TRY, CHAMP.</h3>
        <p className="font-body text-body-sm text-ink">You don&apos;t have permission to perform this action.</p>
      </div>
      {onBack && (
        <Button variant="surface" thickBorder fullWidth onClick={onBack}>
          BACK TO BATTLE
        </Button>
      )}
    </article>
  );
}

export function ArenaSkeletonMeme() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading current meme challenge"
      className="nb-shadow nb-border-3 bg-light-surface rounded-lg p-lg flex flex-col gap-md"
    >
      <div className="flex items-center justify-between">
        <div className="w-28 h-7 bg-light-surface-muted border-2 border-ink/20 rounded-sm" />
        <div className="w-24 h-7 bg-light-surface-muted border-2 border-ink/20 rounded-full" />
      </div>
      <div className="w-full aspect-[4/3] bg-light-surface-muted border-2 border-ink/20 rounded-md" />
      <div className="w-full h-24 bg-light-surface-muted border-2 border-ink/20 rounded" />
      <div className="w-full h-12 bg-light-surface-muted border-2 border-ink/20 rounded" />
    </div>
  );
}

export function ArenaSkeletonCaptions() {
  return (
    <div aria-busy="true" aria-label="Loading the laughs" className="flex flex-col gap-md">
      <div className="nb-shadow-sm self-start bg-light-surface border-2 border-ink rounded-full px-md py-xs inline-flex items-center gap-sm">
        <span className="font-label text-label-md text-ink">Loading the laughs...</span>
      </div>
      {[0, 1].map((idx) => (
        <div
          key={idx}
          className="nb-shadow nb-border-3 bg-light-surface rounded-md p-lg flex flex-col gap-md"
        >
          <div className="flex items-center gap-sm">
            <div className="w-10 h-10 bg-light-surface-muted border-2 border-ink/20 rounded-full shrink-0" />
            <div className="w-28 h-5 bg-light-surface-muted border-2 border-ink/20 rounded-sm" />
          </div>
          <div className="flex flex-col gap-xs">
            <div className="w-full h-4 bg-light-surface-muted rounded-sm" />
            <div className="w-3/4 h-4 bg-light-surface-muted rounded-sm" />
          </div>
          <div className="flex items-center justify-between pt-sm border-t-2 border-ink/10">
            <div className="w-20 h-6 bg-light-surface-muted rounded-sm" />
            <div className="w-28 h-11 bg-light-surface-muted border-2 border-ink/20 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function LeaderboardSkeleton({ label = 'Loading leaderboard' }: { label?: string }) {
  return (
    <div
      aria-busy="true"
      aria-label={label}
      className="nb-shadow nb-border-3 bg-light-surface rounded-lg overflow-hidden"
    >
      <div className="bg-light-surface-muted border-b-2 border-ink/20 p-md">
        <div className="w-36 h-6 bg-light-surface border-2 border-ink/20 rounded-sm" />
      </div>
      <div className="p-md flex flex-col gap-sm">
        <div className="h-16 bg-light-surface-muted border-2 border-ink/20 rounded-md" />
        <div className="h-16 bg-light-surface-muted border-2 border-ink/20 rounded-md" />
        <div className="h-16 bg-light-surface-muted border-2 border-ink/20 rounded-md" />
      </div>
    </div>
  );
}
