import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowUp, Trophy, Zap } from 'lucide-react';
import { useAppContext } from '../app/AppContext';
import { ApiError } from '../types/domain';
import type { CacheMeta, Meme, RankingEntry } from '../types/domain';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { CacheStatusStrip } from '../components/ui/CacheStatusStrip';
import {
  EmptyLeaderboardPanel,
  LeaderboardSkeleton,
  NetworkErrorPanel,
} from '../components/ui/StatusPanels';

/** The ranking for the meme in the URL, or for the current challenge. */
export function LeaderboardPage() {
  const { memeId } = useParams();
  return <Leaderboard key={memeId ?? 'current'} memeId={memeId} />;
}

function Leaderboard({ memeId }: { memeId?: string }) {
  const { api, user, dataVersion } = useAppContext();
  const navigate = useNavigate();
  const battlePath = memeId ? `/memes/${memeId}` : '/';

  const [meme, setMeme] = useState<Meme | null>(null);
  const [entries, setEntries] = useState<RankingEntry[]>([]);
  const [cache, setCache] = useState<CacheMeta | null>(null);
  const [totalCaptions, setTotalCaptions] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reqIdRef = useRef(0);
  // A ref, not state: depending on state here would fetch the board twice on every visit.
  const memeRef = useRef<Meme | null>(null);

  const fetchBoard = useCallback(
    async (options?: { bypassBrowserCache?: boolean; signal?: AbortSignal }) => {
      if (!api) return;
      const reqId = ++reqIdRef.current;
      if (options?.bypassBrowserCache) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const currentMeme =
          memeRef.current ??
          (memeId
            ? await api.getMeme(memeId, options?.signal)
            : await api.currentMeme(options?.signal));
        if (!memeRef.current && reqId === reqIdRef.current) {
          memeRef.current = currentMeme;
          setMeme(currentMeme);
        }
        const res = await api.leaderboard(currentMeme.id, options);
        if (reqId === reqIdRef.current) {
          setEntries(res.entries);
          setTotalCaptions(res.totalCaptions);
          setCache(res.cache);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (reqId === reqIdRef.current) {
          setError(
            err instanceof ApiError
              ? err.message
              : "We couldn't load the leaderboard. Give it another shot.",
          );
        }
      } finally {
        if (reqId === reqIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [api, memeId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchBoard({ signal: controller.signal });
    return () => controller.abort();
  }, [fetchBoard, dataVersion]);

  const first = entries[0] ?? null;
  const second = entries[1] ?? null;
  const third = entries[2] ?? null;
  const rest = entries.slice(3);

  return (
    <div className="flex flex-col gap-lg">
      {/* Page Header */}
      <section className="flex flex-col items-center text-center gap-xs py-xs">
        <div className="relative inline-flex items-center justify-center w-48 h-20" aria-hidden="true">
          <svg className="w-5 h-5 absolute left-2 top-2" viewBox="0 0 24 24" fill="#191919">
            <polygon points="12 2 15 9 22 9 16.5 14 18.5 21 12 17 5.5 21 7.5 14 2 9 9 9" />
          </svg>
          <svg className="w-5 h-5 absolute right-2 top-3" viewBox="0 0 24 24" fill="#191919">
            <polygon points="12 2 15 9 22 9 16.5 14 18.5 21 12 17 5.5 21 7.5 14 2 9 9 9" />
          </svg>
          <span className="absolute left-14 top-1 w-3 h-3 bg-accent-pink border-2 border-ink rotate-12" />
          <span className="absolute right-14 top-1 w-3 h-3 bg-secondary border-2 border-ink -rotate-12" />
          <svg className="w-16 h-16" viewBox="0 0 64 64" fill="none">
            <path d="M18 12h28v16a14 14 0 0 1-28 0V12z" fill="#FFDA24" stroke="#191919" strokeWidth="3.5" strokeLinejoin="round" />
            <path d="M18 16h-7v5a6 6 0 0 0 7 6" stroke="#191919" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M46 16h7v5a6 6 0 0 1-7 6" stroke="#191919" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="32" y1="42" x2="32" y2="52" stroke="#191919" strokeWidth="3.5" />
            <rect x="20" y="52" width="24" height="6" rx="2" fill="#FFDA24" stroke="#191919" strokeWidth="3" />
          </svg>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-md">
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-ink uppercase">
            THE HALL OF LOL
          </h1>
          <Badge tone="primary" shape="sticker" mono rotate="left">
            {meme?.label ?? 'BATTLE #001'}
          </Badge>
        </div>
        <p className="font-body text-body-lg text-ink">
          The funniest captions rise to the top.
        </p>
        {meme && (
          <p className="font-body text-body-md text-ink break-words max-w-[672px]">
            <strong>{meme.title}</strong>, posted by {meme.authorName ?? 'Meme Battle'}
          </p>
        )}
      </section>

      {error && entries.length > 0 && (
        <div
          role="alert"
          className="nb-shadow-sm bg-danger/20 border-2 border-ink rounded-md px-md py-sm flex flex-wrap items-center justify-between gap-sm"
        >
          <span className="font-label text-label-md text-ink">
            {error} Showing last loaded rankings.
          </span>
          <button
            type="button"
            onClick={() => void fetchBoard({ bypassBrowserCache: true })}
            className="nb-btn nb-shadow-sm min-h-[44px] bg-primary text-on-primary border-2 border-ink rounded px-md py-xs font-label text-label-sm uppercase cursor-pointer"
          >
            RETRY
          </button>
        </div>
      )}

      {loading && entries.length === 0 ? (
        <LeaderboardSkeleton />
      ) : error && entries.length === 0 ? (
        <NetworkErrorPanel message={error} onRetry={() => void fetchBoard()} />
      ) : entries.length === 0 ? (
        <EmptyLeaderboardPanel onGoToBattle={() => navigate(battlePath)} />
      ) : (
        <>
          {/* Top Three Podium — logical DOM order: 1st, 2nd, 3rd; visual desktop order: 2nd, 1st, 3rd */}
          <section aria-label="Top three podium" className="grid grid-cols-1 md:grid-cols-3 gap-lg items-end pt-md">
            {first && (
              <article className="relative nb-shadow-lg nb-border-3 bg-primary text-on-primary rounded-lg p-lg flex flex-col gap-md order-1 md:order-2">
                <div className="flex items-center justify-between gap-sm">
                  <span className="nb-shadow-sm inline-flex items-center justify-center w-10 h-10 bg-ink text-on-ink rounded-full font-display text-headline-md">
                    {first.rank}
                  </span>
                  <span className="nb-shadow-sm bg-light-surface text-ink border-2 border-ink rounded-full px-md py-xs font-mono text-mono-md tabular-nums">
                    {first.voteCount} {first.voteCount === 1 ? 'VOTE' : 'VOTES'}
                  </span>
                </div>

                <div className="flex flex-col items-center text-center gap-xs">
                  <svg className="w-10 h-8 -mb-2 z-10" viewBox="0 0 36 28" fill="#FFDA24" stroke="#191919" strokeWidth="2.5" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 24h30l-3-16-6 6-6-10-6 10-6-6-3 16z" />
                  </svg>
                  <Avatar initials={first.authorInitials} color="primary" size="xl" className="bg-light-surface" />
                  <p className="font-title text-title-lg text-ink flex items-center gap-xs">
                    <span className="truncate max-w-[200px]">{first.authorUsername}</span>
                    {(first.isOwner || first.authorId === user?.id) && <Badge tone="ink">YOU</Badge>}
                  </p>
                </div>

                <div className="nb-shadow-sm bg-light-surface border-2 border-ink rounded-md p-md">
                  <p className="font-body text-body-md text-ink text-center font-bold break-words">
                    &ldquo;{first.text}&rdquo;
                  </p>
                </div>
              </article>
            )}

            {second && (
              <article className="nb-shadow-lg nb-border-3 bg-secondary text-on-secondary rounded-lg p-md flex flex-col gap-sm order-2 md:order-1">
                <div className="flex items-center justify-between gap-sm">
                  <span className="nb-shadow-sm inline-flex items-center bg-light-surface text-ink border-2 border-ink rounded-full px-md py-xs font-mono text-mono-md">
                    #{second.rank}
                  </span>
                  <Trophy className="w-6 h-6 text-ink" aria-hidden="true" />
                </div>
                <div className="flex items-center gap-sm min-w-0">
                  <Avatar initials={second.authorInitials} color={second.authorAvatarColor} size="lg" />
                  <div className="min-w-0">
                    <p className="font-title text-title-md text-ink truncate">
                      {second.authorUsername}
                    </p>
                    <p className="font-mono text-mono-md text-ink tabular-nums">
                      {second.voteCount} {second.voteCount === 1 ? 'VOTE' : 'VOTES'}
                    </p>
                  </div>
                </div>
                <p className="font-body text-body-sm text-ink bg-light-surface border-2 border-ink rounded p-sm break-words">
                  &ldquo;{second.text}&rdquo;
                </p>
              </article>
            )}

            {third && (
              <article className="nb-shadow-lg nb-border-3 bg-danger text-on-danger rounded-lg p-md flex flex-col gap-sm order-3">
                <div className="flex items-center justify-between gap-sm">
                  <span className="nb-shadow-sm inline-flex items-center bg-light-surface text-ink border-2 border-ink rounded-full px-md py-xs font-mono text-mono-md">
                    #{third.rank}
                  </span>
                  <Trophy className="w-6 h-6 text-ink" aria-hidden="true" />
                </div>
                <div className="flex items-center gap-sm min-w-0">
                  <Avatar initials={third.authorInitials} color={third.authorAvatarColor} size="lg" />
                  <div className="min-w-0">
                    <p className="font-title text-title-md text-ink truncate">
                      {third.authorUsername}
                    </p>
                    <p className="font-mono text-mono-md text-ink tabular-nums">
                      {third.voteCount} {third.voteCount === 1 ? 'VOTE' : 'VOTES'}
                    </p>
                  </div>
                </div>
                <p className="font-body text-body-sm text-ink bg-light-surface border-2 border-ink rounded p-sm break-words">
                  &ldquo;{third.text}&rdquo;
                </p>
              </article>
            )}
          </section>

          {/* All Contenders Table */}
          <section className="nb-shadow-lg nb-border-3 bg-light-surface rounded-lg overflow-hidden">
            <div className="bg-light-surface border-b-2 border-ink px-md sm:px-lg py-md flex flex-wrap items-center justify-between gap-md">
              <div className="flex items-center gap-sm">
                <h2 className="font-headline text-headline-md text-ink uppercase">ALL CONTENDERS</h2>
                <Badge tone="ink" mono>
                  {totalCaptions} {totalCaptions === 1 ? 'CAPTION' : 'CAPTIONS'}
                </Badge>
              </div>
              <CacheStatusStrip
                cache={cache}
                isRefreshing={refreshing}
                onRefresh={() => void fetchBoard({ bypassBrowserCache: true })}
                variant="panel"
              />
            </div>

            <div className="checker-strip border-b-2 border-ink" aria-hidden="true" />

            {rest.length === 0 ? (
              <p className="px-lg py-lg font-body text-body-md text-ink text-center">
                All contenders are already on the podium!
              </p>
            ) : (
              <ol className="divide-y-2 divide-ink">
                {rest.map((entry, idx) => {
                  const isYou = Boolean(entry.isOwner || (user && entry.authorId === user.id));
                  return (
                    <li
                      key={entry.captionId}
                      className={[
                        'px-md sm:px-lg py-md flex items-center justify-between gap-md',
                        isYou
                          ? 'bg-secondary border-y-2 border-ink'
                          : idx % 2 === 0
                            ? 'bg-light-surface'
                            : 'bg-light-background',
                      ].join(' ')}
                    >
                      <div className="flex items-center gap-sm sm:gap-md min-w-0">
                        <span className="font-mono text-mono-lg text-ink w-10 shrink-0 tabular-nums">
                          #{entry.rank}
                        </span>
                        <Avatar
                          initials={entry.authorInitials}
                          color={isYou ? 'primary' : entry.authorAvatarColor}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-xs">
                            <p className="font-label text-label-lg text-ink truncate">
                              {entry.authorUsername}
                            </p>
                            {isYou && <Badge tone="ink">YOU</Badge>}
                          </div>
                          <p className="font-body text-body-sm text-ink/85 break-words sm:truncate">
                            &ldquo;{entry.text}&rdquo;
                          </p>
                        </div>
                      </div>
                      <div className="inline-flex items-center gap-xs shrink-0 bg-light-surface border-2 border-ink rounded px-sm sm:px-md py-xs">
                        <ArrowUp className="w-3.5 h-3.5 text-ink" aria-hidden="true" />
                        <span className="font-mono text-mono-md text-ink tabular-nums">
                          {entry.voteCount} {entry.voteCount === 1 ? 'vote' : 'votes'}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </>
      )}

      {/* Bottom Action */}
      <div className="flex justify-center pb-md">
        <Link
          to={battlePath}
          className="nb-btn nb-shadow-lg min-h-[52px] inline-flex items-center justify-center gap-sm bg-primary text-on-primary nb-border-3 rounded px-2xl py-md font-label text-label-lg uppercase hover:bg-secondary"
        >
          <Zap className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>BACK TO THE BATTLE</span>
        </Link>
      </div>
    </div>
  );
}
