import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Check, MessageSquare, Shield, X } from 'lucide-react';
import { useAppContext } from '../app/AppContext';
import { ApiError } from '../types/domain';
import type {
  CacheMeta,
  Caption,
  CaptionSort,
  Meme,
  RankingEntry,
} from '../types/domain';
import { Badge } from '../components/ui/Badge';
import { ChompMic } from '../components/ui/Illustrations';
import {
  ArenaSkeletonCaptions,
  ArenaSkeletonMeme,
  EmptyCaptionsPanel,
  NetworkErrorPanel,
} from '../components/ui/StatusPanels';
import { CaptionCard } from '../features/battle/CaptionCard';
import { CAPTION_MAX_LENGTH, CaptionComposer } from '../features/battle/CaptionComposer';
import { TopMemersCard } from '../features/battle/TopMemersCard';
import { CaptionSuccessOverlay } from '../components/modals/CaptionSuccessOverlay';
import { RemoveCaptionModal } from '../components/modals/RemoveCaptionModal';

/** The battle for the meme in the URL, or for the current challenge on the home page. */
export function BattlePage() {
  const { memeId } = useParams();
  // The key resets drafts and loaded data when moving from one meme to another.
  return <BattleArena key={memeId ?? 'current'} memeId={memeId} />;
}

function BattleArena({ memeId }: { memeId?: string }) {
  const {
    api,
    user,
    dataVersion,
    openSignInModal,
    markSessionExpired,
    refreshMe,
  } = useAppContext();

  const [meme, setMeme] = useState<Meme | null>(null);
  const [memeLoading, setMemeLoading] = useState(true);
  const [memeError, setMemeError] = useState<string | null>(null);
  const [imageBroken, setImageBroken] = useState(false);

  const [sort, setSort] = useState<CaptionSort>('most-votes');
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [captionsLoading, setCaptionsLoading] = useState(true);
  const [captionsError, setCaptionsError] = useState<string | null>(null);

  const [rankings, setRankings] = useState<RankingEntry[]>([]);
  const [cache, setCache] = useState<CacheMeta | null>(null);
  const [lbLoading, setLbLoading] = useState(true);
  const [lbRefreshing, setLbRefreshing] = useState(false);
  const [lbError, setLbError] = useState<string | null>(null);

  const [draft, setDraft] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [votingIds, setVotingIds] = useState<Set<string>>(() => new Set());
  const [sessionVotedIds, setSessionVotedIds] = useState<Set<string>>(() => new Set());
  const [voteNotices, setVoteNotices] = useState<Record<string, string>>({});

  const [successCaption, setSuccessCaption] = useState<Caption | null>(null);
  const [highlightCaptionId, setHighlightCaptionId] = useState<string | null>(null);

  const [pendingRemove, setPendingRemove] = useState<Caption | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const lbRequestIdRef = useRef(0);
  const captionsRequestIdRef = useRef(0);

  const isGuest = !user;
  const isAdmin = user?.role === 'admin';
  const currentUserId = user?.id ?? null;

  // Clear viewer-specific ephemeral state whenever identity changes or signs out.
  useEffect(() => {
    setSessionVotedIds(new Set());
    setVoteNotices({});
    setHighlightCaptionId(null);
    setSuccessCaption(null);
    setPendingRemove(null);
    setRemoveError(null);
    if (!currentUserId) {
      setDraft('');
      setValidationError(null);
      setSubmitError(null);
    }
  }, [currentUserId]);

  const loadMeme = useCallback(
    async (signal?: AbortSignal) => {
      if (!api) return;
      setMemeLoading(true);
      setMemeError(null);
      setImageBroken(false);
      try {
        const nextMeme = memeId ? await api.getMeme(memeId, signal) : await api.currentMeme(signal);
        setMeme(nextMeme);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setMemeError(
          err instanceof ApiError ? err.message : "We couldn't load the battle. Give it another shot.",
        );
      } finally {
        setMemeLoading(false);
      }
    },
    [api, memeId],
  );

  const loadCaptions = useCallback(
    async (memeId: string, nextSort: CaptionSort, signal?: AbortSignal) => {
      if (!api) return;
      const reqId = ++captionsRequestIdRef.current;
      setCaptionsLoading(true);
      setCaptionsError(null);
      try {
        const list = await api.listCaptions(memeId, nextSort, signal);
        if (reqId === captionsRequestIdRef.current) {
          setCaptions(list);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (reqId === captionsRequestIdRef.current) {
          setCaptionsError(
            err instanceof ApiError ? err.message : "We couldn't load captions. Try again.",
          );
        }
      } finally {
        if (reqId === captionsRequestIdRef.current) {
          setCaptionsLoading(false);
        }
      }
    },
    [api],
  );

  const loadLeaderboard = useCallback(
    async (memeId: string, options?: { bypassBrowserCache?: boolean; signal?: AbortSignal }) => {
      if (!api) return;
      const reqId = ++lbRequestIdRef.current;
      if (options?.bypassBrowserCache) {
        setLbRefreshing(true);
      } else {
        setLbLoading(true);
      }
      setLbError(null);
      try {
        const res = await api.leaderboard(memeId, options);
        if (reqId === lbRequestIdRef.current) {
          setRankings(res.entries);
          setCache(res.cache);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (reqId === lbRequestIdRef.current) {
          setLbError(
            err instanceof ApiError ? err.message : "We couldn't load the leaderboard.",
          );
        }
      } finally {
        if (reqId === lbRequestIdRef.current) {
          setLbLoading(false);
          setLbRefreshing(false);
        }
      }
    },
    [api],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadMeme(controller.signal);
    return () => controller.abort();
  }, [loadMeme, dataVersion]);

  useEffect(() => {
    if (!meme) return;
    const controller = new AbortController();
    void loadCaptions(meme.id, sort, controller.signal);
    return () => controller.abort();
  }, [meme, sort, loadCaptions, dataVersion]);

  useEffect(() => {
    if (!meme) return;
    const controller = new AbortController();
    void loadLeaderboard(meme.id, { signal: controller.signal });
    return () => controller.abort();
  }, [meme, loadLeaderboard, dataVersion]);

  useEffect(() => {
    if (!statusToast) return;
    const timer = window.setTimeout(() => setStatusToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [statusToast]);

  const leaderCaptionId = useMemo(() => {
    if (rankings.length > 0) return rankings[0].captionId;
    return null;
  }, [rankings]);

  const userBestRank = useMemo(() => {
    if (!user) return null;
    return rankings.find((r) => r.isOwner || r.authorId === user.id) ?? null;
  }, [rankings, user]);

  const handleSubmitCaption = async () => {
    if (!api || !meme || isSubmitting) return;
    const trimmed = draft.trim();
    if (trimmed.length < 1 || trimmed.length > CAPTION_MAX_LENGTH) {
      setValidationError('Keep your caption between 1 and 150 characters.');
      return;
    }

    setValidationError(null);
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const created = await api.submitCaption(meme.id, trimmed);
      setDraft('');
      setSuccessCaption(created);
      setHighlightCaptionId(created.id);
      setMeme((prev) => (prev ? { ...prev, captionCount: prev.captionCount + 1 } : prev));
      await Promise.all([
        loadCaptions(meme.id, sort),
        loadLeaderboard(meme.id),
      ]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        markSessionExpired();
        openSignInModal('submit-caption');
      } else {
        setSubmitError(
          err instanceof ApiError ? err.message : 'Could not submit your caption. Please try again.',
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVote = async (captionId: string) => {
    if (!api || !meme || votingIds.has(captionId)) return;

    setVotingIds((prev) => new Set(prev).add(captionId));
    setVoteNotices((prev) => {
      const next = { ...prev };
      delete next[captionId];
      return next;
    });

    try {
      const result = await api.vote(captionId);
      setSessionVotedIds((prev) => new Set(prev).add(captionId));
      setCaptions((prev) =>
        prev.map((c) =>
          c.id === captionId
            ? { ...c, voteCount: result.voteCount, viewerHasVoted: true }
            : c,
        ),
      );
      await loadLeaderboard(meme.id);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setSessionVotedIds((prev) => new Set(prev).add(captionId));
        setCaptions((prev) =>
          prev.map((c) => (c.id === captionId ? { ...c, viewerHasVoted: true } : c)),
        );
        setVoteNotices((prev) => ({
          ...prev,
          [captionId]: err.message || 'You already voted for this one!',
        }));
      } else if (err instanceof ApiError && err.status === 401) {
        markSessionExpired();
        openSignInModal('vote');
      } else {
        setVoteNotices((prev) => ({
          ...prev,
          [captionId]: err instanceof ApiError ? err.message : 'Vote failed. Try again.',
        }));
      }
    } finally {
      setVotingIds((prev) => {
        const next = new Set(prev);
        next.delete(captionId);
        return next;
      });
    }
  };

  const handleConfirmRemove = async () => {
    if (!api || !meme || !pendingRemove || isRemoving) return;
    setIsRemoving(true);
    setRemoveError(null);
    const targetId = pendingRemove.id;
    try {
      await api.removeCaption(targetId);
      setPendingRemove(null);
      setCaptions((prev) => prev.filter((c) => c.id !== targetId));
      setMeme((prev) => (prev ? { ...prev, captionCount: Math.max(0, prev.captionCount - 1) } : prev));
      setStatusToast('Caption removed.');
      await Promise.all([
        loadCaptions(meme.id, sort),
        loadLeaderboard(meme.id),
      ]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setRemoveError("You don't have permission to perform this action.");
        void refreshMe();
      } else if (err instanceof ApiError && err.status === 404) {
        setPendingRemove(null);
        await Promise.all([
          loadCaptions(meme.id, sort),
          loadLeaderboard(meme.id),
        ]);
      } else {
        setRemoveError(
          err instanceof ApiError ? err.message : 'Failed to remove caption. Please try again.',
        );
      }
    } finally {
      setIsRemoving(false);
    }
  };

  const handleSeeMyCaption = () => {
    const id = successCaption?.id;
    setSuccessCaption(null);
    if (!id) return;
    setSort('newest');
    window.setTimeout(() => {
      const el = document.getElementById(`caption-${id}`);
      el?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    }, 100);
  };

  return (
    <div className="flex flex-col gap-lg">
      {/* Compact Hero Area */}
      <section className="flex flex-wrap items-center justify-between gap-lg py-xs">
        <div className="flex flex-col gap-xs max-w-[672px]">
          <div className="flex items-center gap-sm">
            <Badge tone="danger" shape="sticker" rotate="left">
              {memeId ? 'MEME BATTLE' : <>TODAY&apos;S CHALLENGE</>}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-md">
            <h1 className="font-display text-display-lg-mobile md:text-display-lg text-ink uppercase">
              {isGuest ? 'MAKE US LAUGH.' : 'BRING THE FUNNY.'}
            </h1>
            <svg
              className="w-16 h-10 text-ink hidden sm:block translate-y-2"
              viewBox="0 0 80 48"
              fill="none"
              aria-hidden="true"
            >
              <path d="M4 10 C28 6, 52 16, 62 38" stroke="#191919" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M51 34 L63 40 L67 27" stroke="#191919" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <p className="font-body text-body-lg text-ink">
            {isGuest
              ? 'One meme. Your best caption. Let the internet decide.'
              : 'Drop your best caption and let the votes roll in.'}
          </p>
        </div>

        <div className="nb-shadow bg-light-surface border-2 border-ink rounded-lg px-md py-sm hidden sm:flex items-center gap-md rotate-1">
          <ChompMic />
          <div className="flex flex-col">
            <span className="font-label text-label-sm text-ink uppercase">HOST CHOMP SAYS:</span>
            <span className="font-label text-label-md text-ink">
              {user ? `"Show them who's boss, ${user.displayName}!"` : '"Drop your best roast!"'}
            </span>
          </div>
        </div>
      </section>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
        {/* Left Column: Meme Challenge + Community Captions */}
        <div className="lg:col-span-8 flex flex-col gap-xl min-w-0">
          {memeLoading && !meme ? (
            <ArenaSkeletonMeme />
          ) : memeError && !meme ? (
            <NetworkErrorPanel message={memeError} onRetry={() => void loadMeme()} />
          ) : meme ? (
            <article className="nb-shadow-lg nb-border-3 bg-light-surface rounded-lg overflow-hidden">
              <div className="px-md sm:px-lg py-md flex flex-wrap items-center justify-between gap-md">
                <div className="flex items-center gap-md">
                  <Badge tone="primary" shape="sticker" mono>
                    {meme.label}
                  </Badge>
                  <span className="inline-flex items-center gap-xs font-label text-label-md text-ink">
                    <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="tabular-nums">
                      {captions.length} {captions.length === 1 ? 'caption' : 'captions'}
                    </span>
                  </span>
                </div>
                {meme.isLive && (
                  <Badge tone="success" mono>
                    LIVE ROUND
                  </Badge>
                )}
              </div>

              <div className="px-md sm:px-lg pb-md">
                <h2 className="font-title text-title-lg text-ink break-words">{meme.title}</h2>
                <p className="font-body text-body-sm text-ink break-words">
                  Posted by <strong>{meme.authorName ?? 'Meme Battle'}</strong>
                </p>
              </div>

              <div className="checker-strip border-y-2 border-ink" aria-hidden="true" />

              <div className="p-md sm:p-lg flex flex-col gap-lg">
                <div className="relative">
                  <div className="absolute -top-3 -right-2 z-10 nb-shadow-sm bg-secondary text-on-secondary border-2 border-ink rounded px-md py-xs font-headline text-label-md uppercase rotate-3">
                    CAPTION THIS!
                  </div>
                  <div className="nb-border-3 rounded-md overflow-hidden bg-light-surface-muted aspect-[4/3] flex items-center justify-center">
                    {imageBroken || !meme.imageUrl ? (
                      <div className="p-lg text-center flex flex-col gap-xs">
                        <span className="font-headline text-headline-md text-ink uppercase">
                          IMAGE UNAVAILABLE
                        </span>
                        <span className="font-body text-body-sm text-ink/80">
                          {meme.altText}
                        </span>
                      </div>
                    ) : (
                      <img
                        src={meme.imageUrl}
                        alt={meme.altText}
                        onError={() => setImageBroken(true)}
                        className="w-full h-full object-contain block"
                      />
                    )}
                  </div>
                </div>

                <CaptionComposer
                  draft={draft}
                  onDraftChange={(val) => {
                    setDraft(val);
                    if (validationError) setValidationError(null);
                    if (submitError) setSubmitError(null);
                  }}
                  isGuest={isGuest}
                  isSubmitting={isSubmitting}
                  validationError={validationError}
                  submitError={submitError}
                  onSubmit={() => void handleSubmitCaption()}
                  onGuestPrompt={() => openSignInModal('composer')}
                  inputRef={composerRef}
                />
              </div>
            </article>
          ) : null}

          {/* Community Captions Feed */}
          <section aria-labelledby="chaos-heading" className="flex flex-col gap-md">
            {isAdmin && (
              <div className="nb-shadow-sm bg-primary text-on-primary border-2 border-ink rounded-md px-md py-sm flex flex-wrap items-center justify-between gap-sm">
                <div className="flex items-center gap-sm">
                  <Shield className="w-4 h-4 text-ink shrink-0" aria-hidden="true" />
                  <span className="font-label text-label-md text-ink">Admin controls enabled.</span>
                </div>
                <span className="font-body text-body-sm text-ink/80">
                  Use ••• on any card to moderate
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-md">
              <div className="flex items-center gap-sm">
                <h2
                  id="chaos-heading"
                  className="font-headline text-headline-lg-mobile md:text-headline-lg text-ink uppercase"
                >
                  {isGuest ? 'THE COMMENT CHAOS' : 'PICK YOUR FAVORITE'}
                </h2>
                <span className="nb-shadow-sm inline-flex items-center justify-center bg-accent-pink text-on-accent-pink border-2 border-ink rounded-full px-md py-xs font-mono text-mono-md tabular-nums">
                  {captions.length}
                </span>
              </div>

              <div
                role="group"
                aria-label="Sort captions"
                className="inline-flex border-2 border-ink rounded overflow-hidden nb-shadow-sm"
              >
                <button
                  type="button"
                  aria-pressed={sort === 'most-votes'}
                  onClick={() => setSort('most-votes')}
                  className={[
                    'px-md py-xs min-h-[44px] font-label text-label-sm uppercase border-r-2 border-ink cursor-pointer',
                    sort === 'most-votes'
                      ? 'bg-primary text-on-primary'
                      : 'bg-light-surface text-ink hover:bg-light-surface-muted',
                  ].join(' ')}
                >
                  Most Votes
                </button>
                <button
                  type="button"
                  aria-pressed={sort === 'newest'}
                  onClick={() => setSort('newest')}
                  className={[
                    'px-md py-xs min-h-[44px] font-label text-label-sm uppercase cursor-pointer',
                    sort === 'newest'
                      ? 'bg-primary text-on-primary'
                      : 'bg-light-surface text-ink hover:bg-light-surface-muted',
                  ].join(' ')}
                >
                  Newest
                </button>
              </div>
            </div>

            {captionsLoading && captions.length === 0 ? (
              <ArenaSkeletonCaptions />
            ) : captionsError && captions.length === 0 ? (
              <NetworkErrorPanel
                message={captionsError}
                onRetry={() => {
                  if (meme) void loadCaptions(meme.id, sort);
                }}
              />
            ) : captions.length === 0 ? (
              <EmptyCaptionsPanel
                onWriteFirst={() => {
                  if (isGuest) {
                    openSignInModal('empty-state');
                  } else {
                    composerRef.current?.focus();
                  }
                }}
              />
            ) : (
              <div className="flex flex-col gap-md">
                {captions.map((caption) => {
                  const effectiveCaption =
                    sessionVotedIds.has(caption.id) && caption.viewerHasVoted !== true
                      ? { ...caption, viewerHasVoted: true }
                      : caption;
                  return (
                    <CaptionCard
                      key={caption.id}
                      caption={effectiveCaption}
                      isLeader={caption.id === leaderCaptionId}
                      isHighlighted={caption.id === highlightCaptionId}
                      isGuest={isGuest}
                      isAdmin={isAdmin}
                      isVoting={votingIds.has(caption.id)}
                      voteNotice={voteNotices[caption.id]}
                      onVote={(id) => void handleVote(id)}
                      onGuestPrompt={() => openSignInModal('vote')}
                      onRequestRemove={(target) => {
                        setRemoveError(null);
                        setPendingRemove(target);
                      }}
                    />
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Sidebar: Top Memers + Your Best Rank */}
        <aside className="lg:col-span-4 lg:sticky lg:top-28 min-w-0">
          <TopMemersCard
            leaderboardPath={memeId ? `/memes/${memeId}/leaderboard` : '/leaderboard'}
            entries={rankings}
            cache={cache}
            isLoading={lbLoading}
            isRefreshing={lbRefreshing}
            error={lbError}
            userBestRank={userBestRank}
            onRefresh={() => {
              if (meme) void loadLeaderboard(meme.id, { bypassBrowserCache: true });
            }}
          />
        </aside>
      </div>

      {/* Caption Dropped Celebration Overlay / Mobile Toast */}
      <CaptionSuccessOverlay
        captionText={successCaption?.text ?? null}
        onDismiss={() => setSuccessCaption(null)}
        onSeeCaption={handleSeeMyCaption}
      />

      {/* Admin Delete Confirmation Modal */}
      <RemoveCaptionModal
        caption={pendingRemove}
        isRemoving={isRemoving}
        error={removeError}
        onCancel={() => {
          setPendingRemove(null);
          setRemoveError(null);
        }}
        onConfirm={() => void handleConfirmRemove()}
      />

      {/* Subtle Admin Success Toast */}
      {statusToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-lg right-lg z-40 nb-shadow nb-border-3 bg-light-surface text-ink rounded-md px-md py-sm flex items-center gap-sm"
        >
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-success border-2 border-ink shrink-0">
            <Check className="w-4 h-4 text-ink" aria-hidden="true" />
          </span>
          <span className="font-label text-label-md text-ink">{statusToast}</span>
          <button
            type="button"
            onClick={() => setStatusToast(null)}
            aria-label="Dismiss toast"
            className="inline-flex items-center justify-center min-w-[32px] min-h-[32px] rounded-full hover:bg-light-surface-muted text-ink cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
