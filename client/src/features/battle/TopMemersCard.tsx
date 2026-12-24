import { Link } from 'react-router-dom';
import { ArrowUp, Flag, Trophy } from 'lucide-react';
import type { CacheMeta, RankingEntry } from '../../types/domain';
import { Avatar } from '../../components/ui/Avatar';
import { CacheStatusStrip } from '../../components/ui/CacheStatusStrip';
import { LeaderboardSkeleton } from '../../components/ui/StatusPanels';

export interface TopMemersCardProps {
  entries: RankingEntry[];
  cache: CacheMeta | null;
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  userBestRank: RankingEntry | null;
  onRefresh: () => void;
}

export function TopMemersCard({
  entries,
  cache,
  isLoading,
  isRefreshing,
  error,
  userBestRank,
  onRefresh,
}: TopMemersCardProps) {
  if (isLoading && entries.length === 0) {
    return <LeaderboardSkeleton />;
  }

  const topThree = entries.slice(0, 3);

  return (
    <div className="flex flex-col gap-lg">
      <section
        aria-labelledby="top-memers-heading"
        className="nb-shadow-lg nb-border-3 bg-light-surface rounded-lg overflow-hidden"
      >
        <div className="bg-primary border-b-2 border-ink px-md xl:px-lg py-md flex items-center justify-between gap-sm">
          <div className="flex items-center gap-sm">
            <Trophy className="w-6 h-6 text-ink shrink-0" aria-hidden="true" />
            <h2 id="top-memers-heading" className="font-headline text-headline-md text-ink uppercase">
              TOP MEMERS
            </h2>
          </div>
          <div className="flex items-center gap-xs" aria-hidden="true">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="#FFFFFF" stroke="#191919" strokeWidth="2">
              <polygon points="12 2 15 9 22 9 16.5 14 18.5 21 12 17 5.5 21 7.5 14 2 9 9 9" />
            </svg>
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#FF91AE" stroke="#191919" strokeWidth="2">
              <polygon points="12 2 15 9 22 9 16.5 14 18.5 21 12 17 5.5 21 7.5 14 2 9 9 9" />
            </svg>
          </div>
        </div>

        <div className="p-md flex flex-col gap-md">
          {error && (
            <div
              role="alert"
              className="bg-danger/20 border-2 border-ink rounded-md p-sm font-body text-body-sm text-ink"
            >
              {error}
              {entries.length > 0 && ' Showing last loaded rankings.'}
            </div>
          )}

          {topThree.length === 0 ? (
            <p className="font-body text-body-sm text-ink text-center py-md">
              The crown is up for grabs! Submit a caption and earn the first vote.
            </p>
          ) : (
            <ol className="flex flex-col gap-md">
              {topThree.map((entry, idx) => {
                const isFirst = idx === 0;
                return (
                  <li
                    key={entry.captionId}
                    className={[
                      'nb-shadow-sm border-2 border-ink rounded-md p-md flex items-center justify-between gap-sm',
                      isFirst ? 'bg-primary' : 'bg-light-surface',
                    ].join(' ')}
                  >
                    <div className="flex items-center gap-sm min-w-0">
                      <span
                        className={[
                          'inline-flex items-center justify-center w-7 h-7 rounded-full font-mono text-mono-sm shrink-0',
                          isFirst
                            ? 'nb-shadow-sm bg-ink text-on-ink'
                            : 'bg-light-surface-muted text-ink border-2 border-ink',
                        ].join(' ')}
                      >
                        {entry.rank}
                      </span>
                      <Avatar
                        initials={entry.authorInitials}
                        color={entry.authorAvatarColor}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="font-label text-label-md text-ink truncate">
                          {entry.authorUsername}
                        </p>
                        <p className="font-body text-body-sm text-ink/80 truncate">
                          &ldquo;{entry.text}&rdquo;
                        </p>
                      </div>
                    </div>
                    <div
                      className={[
                        'flex items-center gap-xs shrink-0 border-2 border-ink rounded px-sm py-xs',
                        isFirst ? 'bg-light-surface' : 'bg-light-surface-muted',
                      ].join(' ')}
                    >
                      <ArrowUp className="w-3.5 h-3.5 text-ink" aria-hidden="true" />
                      <span className="font-mono text-mono-md text-ink tabular-nums">
                        {entry.voteCount}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          <Link
            to="/leaderboard"
            className="nb-btn nb-shadow-sm w-full min-h-[48px] inline-flex items-center justify-center gap-xs bg-light-surface text-ink border-2 border-ink rounded px-md py-sm font-label text-label-md uppercase hover:bg-secondary"
          >
            VIEW FULL LEADERBOARD
          </Link>
        </div>

        <CacheStatusStrip
          cache={cache}
          isRefreshing={isRefreshing}
          onRefresh={onRefresh}
          variant="compact"
        />
      </section>

      {userBestRank && (
        <section
          aria-label="Your best rank"
          className="nb-shadow nb-border-3 bg-secondary text-on-secondary rounded-lg p-md xl:p-lg flex flex-wrap items-center justify-between gap-sm sm:gap-md"
        >
          <div className="flex items-center gap-sm sm:gap-md min-w-0">
            <div className="nb-shadow-sm inline-flex items-center justify-center w-12 h-12 bg-light-surface border-2 border-ink rounded-md shrink-0">
              <Flag className="w-6 h-6 text-ink" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-ink uppercase">YOUR BEST RANK</span>
              <span className="font-mono text-mono-xl text-ink tabular-nums">
                #{userBestRank.rank}
              </span>
            </div>
          </div>
          <div className="nb-shadow-sm bg-light-surface border-2 border-ink rounded px-md py-sm shrink-0">
            <span className="font-mono text-mono-md text-ink tabular-nums">
              {userBestRank.voteCount} {userBestRank.voteCount === 1 ? 'vote' : 'votes'}
            </span>
          </div>
        </section>
      )}
    </div>
  );
}
