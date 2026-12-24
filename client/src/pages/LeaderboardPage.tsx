import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUp, Trophy, Zap } from 'lucide-react';
import { useAppContext } from '../app/AppContext';
import { ApiError } from '../types/domain';
import type { CacheMeta, GlobalLeaderboardEntry, Meme, RankingEntry } from '../types/domain';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { CacheStatusStrip } from '../components/ui/CacheStatusStrip';
import {
  EmptyLeaderboardPanel,
  LeaderboardSkeleton,
  NetworkErrorPanel,
} from '../components/ui/StatusPanels';

export function LeaderboardPage() {
  const { api, user, dataVersion } = useAppContext();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'battle' | 'global'>('battle');
  const [meme, setMeme] = useState<Meme | null>(null);
  const [entries, setEntries] = useState<RankingEntry[]>([]);
  const [globalEntries, setGlobalEntries] = useState<GlobalLeaderboardEntry[]>([]);
  const [cache, setCache] = useState<CacheMeta | null>(null);
  const [totalCaptions, setTotalCaptions] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reqIdRef = useRef(0);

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
        const currentMeme = meme ?? (await api.currentMeme(options?.signal));
        if (!meme && reqId === reqIdRef.current) {
          setMeme(currentMeme);
        }
        const [res, globalRes] = await Promise.all([
          api.leaderboard(currentMeme.id, options),
          api.globalLeaderboard(options?.signal).catch(() => null),
        ]);
        if (reqId === reqIdRef.current) {
          setEntries(res.entries);
          setTotalCaptions(res.totalCaptions);
          setCache(res.cache);
          if (globalRes) setGlobalEntries(globalRes.entries);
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
    [api, meme],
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

        <div
          role="tablist"
          aria-label="Leaderboard scope"
          className="mt-sm inline-flex border-2 border-ink rounded overflow-hidden nb-shadow-sm bg-light-surface"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'battle'}
            onClick={() => setTab('battle')}
            className={[
              'px-md py-xs min-h-[42px] font-label text-label-sm uppercase border-r-2 border-ink cursor-pointer',
              tab === 'battle' ? 'bg-primary text-on-primary' : 'bg-light-surface text-ink hover:bg-light-surface-muted',
            ].join(' ')}
          >
            This Battle
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'global'}
            onClick={() => setTab('global')}
            className={[
              'px-md py-xs min-h-[42px] font-label text-label-sm uppercase cursor-pointer',
              tab === 'global' ? 'bg-primary text-on-primary' : 'bg-light-surface text-ink hover:bg-light-surface-muted',
            ].join(' ')}
          >
            Global Hall of Fame
          </button>
        </div>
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

      {tab === 'global' ? (
        <section className="nb-shadow-lg nb-border-3 bg-light-surface rounded-lg overflow-hidden">
          <div className="bg-primary border-b-2 border-ink px-md sm:px-lg py-md flex items-center justify-between gap-sm">
            <h2 className="font-headline text-headline-md text-ink uppercase">
              ALL-TIME CHAMPIONS
            </h2>
            <Badge tone="ink" mono>{globalEntries.length} PLAYERS</Badge>
          </div>
          {globalEntries.length === 0 ? (
            <p className="p-lg font-body text-body-md text-ink text-center">
              No champions yet. Start submitting and voting!
            </p>
          ) : (
            <ol className="divide-y-2 divide-ink">
              {globalEntries.map((player, idx) => (
                <li
                  key={player.userId}
                  className={[
                    'px-md sm:px-lg py-md flex flex-col sm:flex-row sm:items-center justify-between gap-sm',
                    player.isOwner ? 'bg-secondary' : idx % 2 === 0 ? 'bg-light-surface' : 'bg-light-background',
                  ].join(' ')}
                >
                  <div className="flex items-start sm:items-center gap-sm min-w-0 flex-1">
                    <span className="font-mono text-mono-lg text-ink w-10 shrink-0 tabular-nums">
                      #{player.rank}
                    </span>
                    <Avatar initials={player.initials} color={player.avatarColor} size="md" />
                    <div className="min-w-0 flex-1 flex flex-col gap-xs">
                      <div className="flex flex-wrap items-center gap-xs">
                        <span className="font-label text-label-lg text-ink truncate">
                          {player.displayName}
                        </span>
                        {player.isOwner && <Badge tone="ink">YOU</Badge>}
                      </div>
                      <span className="font-body text-body-sm text-ink/80">
                        {player.battleWins} {player.battleWins === 1 ? 'win' : 'wins'} · {player.captionCount} captions
                      </span>
                      {player.badges.length > 0 && (
                        <div className="flex flex-wrap gap-xs">
                          {player.badges.map((b) => (
                            <Badge key={b.id} tone={b.tone} shape="sticker">
                              {b.label}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-xs shrink-0 self-end sm:self-center bg-light-surface border-2 border-ink rounded px-sm sm:px-md py-xs">
                    <ArrowUp className="w-3.5 h-3.5 text-ink" aria-hidden="true" />
                    <span className="font-mono text-mono-md text-ink tabular-nums">
                      {player.votesReceived} {player.votesReceived === 1 ? 'vote' : 'votes'}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      ) : loading && entries.length === 0 ? (
        <LeaderboardSkeleton />
      ) : error && entries.length === 0 ? (
        <NetworkErrorPanel message={error} onRetry={() => void fetchBoard()} />
      ) : entries.length === 0 ? (
        <EmptyLeaderboardPanel onGoToBattle={() => navigate('/')} />
      ) : (
        <>
          {/* Top Three Podium — logical DOM order: 1st, 2nd, 3rd; visual desktop order: 2nd, 1st, 3rd */}
          <section aria-label="Top three podium" className="grid grid-cols-1 lg:grid-cols-3 gap-lg items-end pt-md">
            {first && (
              <article className="relative nb-shadow-lg nb-border-3 bg-primary text-on-primary rounded-lg p-md xl:p-lg flex flex-col gap-md order-1 lg:order-2 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-sm">
                  <span className="nb-shadow-sm inline-flex items-center justify-center w-10 h-10 bg-ink text-on-ink rounded-full font-display text-headline-md shrink-0">
                    {first.rank}
                  </span>
                  <span className="nb-shadow-sm bg-light-surface text-ink border-2 border-ink rounded-full px-md py-xs font-mono text-mono-md tabular-nums">
                    {first.voteCount} {first.voteCount === 1 ? 'VOTE' : 'VOTES'}
                  </span>
                </div>

                <div className="flex flex-col items-center text-center gap-xs min-w-0">
                  <svg className="w-10 h-8 -mb-2 z-10" viewBox="0 0 36 28" fill="#FFDA24" stroke="#191919" strokeWidth="2.5" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 24h30l-3-16-6 6-6-10-6 10-6-6-3 16z" />
                  </svg>
                  <Avatar initials={first.authorInitials} color="primary" size="xl" className="bg-light-surface" />
                  <p className="font-title text-title-lg text-ink flex flex-wrap items-center justify-center gap-xs max-w-full">
                    <span className="truncate max-w-full">{first.authorUsername}</span>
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
              <article className="nb-shadow-lg nb-border-3 bg-secondary text-on-secondary rounded-lg p-md flex flex-col gap-sm order-2 lg:order-1 min-w-0">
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
                        'px-md sm:px-lg py-md flex flex-col sm:flex-row sm:items-center justify-between gap-sm sm:gap-md',
                        isYou
                          ? 'bg-secondary border-y-2 border-ink'
                          : idx % 2 === 0
                            ? 'bg-light-surface'
                            : 'bg-light-background',
                      ].join(' ')}
                    >
                      <div className="flex items-start sm:items-center gap-sm sm:gap-md min-w-0 flex-1">
                        <span className="font-mono text-mono-lg text-ink w-10 shrink-0 tabular-nums">
                          #{entry.rank}
                        </span>
                        <Avatar
                          initials={entry.authorInitials}
                          color={isYou ? 'primary' : entry.authorAvatarColor}
                          size="md"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-xs">
                            <p className="font-label text-label-lg text-ink truncate max-w-full">
                              {entry.authorUsername}
                            </p>
                            {isYou && <Badge tone="ink">YOU</Badge>}
                          </div>
                          <p className="font-body text-body-sm text-ink/85 break-words sm:truncate">
                            &ldquo;{entry.text}&rdquo;
                          </p>
                        </div>
                      </div>
                      <div className="inline-flex items-center gap-xs shrink-0 self-end sm:self-center bg-light-surface border-2 border-ink rounded px-sm sm:px-md py-xs">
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
          to="/"
          className="nb-btn nb-shadow-lg min-h-[52px] w-full sm:w-auto inline-flex items-center justify-center gap-sm bg-primary text-on-primary nb-border-3 rounded px-lg sm:px-2xl py-md font-label text-label-lg uppercase hover:bg-secondary"
        >
          <Zap className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>BACK TO THE BATTLE</span>
        </Link>
      </div>
    </div>
  );
}
