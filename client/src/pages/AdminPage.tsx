import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Flag, Shield, Trash2, X } from 'lucide-react';
import { useAppContext } from '../app/AppContext';
import { ApiError } from '../types/domain';
import type { CaptionReport, MemeInput, MemeSubmission, MemeSubmissionStatus, MemeSummary } from '../types/domain';
import { Badge } from '../components/ui/Badge';
import { AccessDeniedPanel, SessionExpiredPanel } from '../components/ui/StatusPanels';
import { MemeFormFields } from '../features/memes/MemeFormFields';

const STATUS_TONE = {
  PENDING: 'primary',
  APPROVED: 'success',
  REJECTED: 'danger',
} as const;

export function AdminPage() {
  const { api, user, openSignInModal, bumpDataVersion } = useAppContext();
  const navigate = useNavigate();

  const [filter, setFilter] = useState<MemeSubmissionStatus | 'ALL'>('PENDING');
  const [submissions, setSubmissions] = useState<MemeSubmission[]>([]);
  const [reports, setReports] = useState<CaptionReport[]>([]);
  const [battles, setBattles] = useState<MemeSummary[]>([]);
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);

  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const isAdmin = user?.role === 'admin';

  const loadQueue = useCallback(async () => {
    if (!api || !isAdmin) return;
    setLoading(true);
    setQueueError(null);
    try {
      const [list, memeList, reportList] = await Promise.all([
        api.listSubmissions(filter === 'ALL' ? undefined : filter),
        api.listMemes(),
        api.listReports('OPEN'),
      ]);
      setSubmissions(list);
      setBattles(memeList);
      setReports(reportList);
    } catch (err) {
      setQueueError(
        err instanceof ApiError ? err.message : 'Could not load meme submissions.',
      );
    } finally {
      setLoading(false);
    }
  }, [api, isAdmin, filter]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  if (!user) {
    return (
      <div className="max-w-lg mx-auto py-xl">
        <SessionExpiredPanel onSignIn={() => openSignInModal('admin')} />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto py-xl">
        <AccessDeniedPanel onBack={() => navigate('/')} />
      </div>
    );
  }

  const handleDirectPost = async (input: MemeInput): Promise<boolean> => {
    if (!api) return false;
    setPosting(true);
    setPostError(null);
    try {
      const meme = await api.createMemeDirect(input);
      setToast(`Published "${meme.altText}" as the active battle!`);
      bumpDataVersion();
      await loadQueue();
      return true;
    } catch (err) {
      setPostError(err instanceof ApiError ? err.message : 'Failed to publish meme.');
      return false;
    } finally {
      setPosting(false);
    }
  };

  const handleApprove = async (id: string) => {
    if (!api || actionId) return;
    setActionId(id);
    setQueueError(null);
    try {
      const res = await api.approveSubmission(id);
      setToast(`Approved "${res.meme.altText}" — now live in the Battle Arena!`);
      bumpDataVersion();
      await loadQueue();
    } catch (err) {
      setQueueError(err instanceof ApiError ? err.message : 'Could not approve submission.');
    } finally {
      setActionId(null);
    }
  };

  const handleReject = async (id: string) => {
    if (!api || actionId) return;
    setActionId(id);
    setQueueError(null);
    try {
      await api.rejectSubmission(id, rejectReasons[id]);
      setRejectReasons((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setToast('Submission rejected.');
      await loadQueue();
    } catch (err) {
      setQueueError(err instanceof ApiError ? err.message : 'Could not reject submission.');
    } finally {
      setActionId(null);
    }
  };

  const handleDeleteBattle = async (battle: MemeSummary) => {
    if (!api || actionId) return;
    if (!window.confirm(`Delete "${battle.title}" and all its captions/votes?`)) return;
    setActionId(`meme-${battle.id}`);
    setQueueError(null);
    try {
      await api.deleteMeme(battle.id);
      setToast(`Deleted "${battle.title}".`);
      bumpDataVersion();
      await loadQueue();
    } catch (err) {
      setQueueError(err instanceof ApiError ? err.message : 'Could not delete battle.');
    } finally {
      setActionId(null);
    }
  };

  const handleResolveReport = async (reportId: string, action: 'dismiss' | 'delete_caption') => {
    if (!api || actionId) return;
    setActionId(`report-${reportId}`);
    setQueueError(null);
    try {
      await api.resolveReport(reportId, action);
      setToast(action === 'delete_caption' ? 'Caption deleted and report resolved.' : 'Report dismissed.');
      bumpDataVersion();
      await loadQueue();
    } catch (err) {
      setQueueError(err instanceof ApiError ? err.message : 'Could not resolve report.');
    } finally {
      setActionId(null);
    }
  };

  const handleToggleOnePerUser = async (battle: MemeSummary) => {
    if (!api || actionId) return;
    setActionId(`limit-${battle.id}`);
    setQueueError(null);
    try {
      await api.updateMeme(battle.id, { oneCaptionPerUser: !battle.oneCaptionPerUser });
      setToast(
        !battle.oneCaptionPerUser
          ? `"${battle.title}" now limits players to 1 caption.`
          : `"${battle.title}" now allows multiple captions.`,
      );
      bumpDataVersion();
      await loadQueue();
    } catch (err) {
      setQueueError(err instanceof ApiError ? err.message : 'Could not update battle rule.');
    } finally {
      setActionId(null);
    }
  };

  const handleToggleRound = async (battle: MemeSummary) => {
    if (!api || actionId) return;
    setActionId(`toggle-${battle.id}`);
    setQueueError(null);
    try {
      const nextClosesAt = battle.isClosed ? null : new Date().toISOString();
      await api.updateMeme(battle.id, { closesAt: nextClosesAt });
      setToast(battle.isClosed ? `Reopened "${battle.title}".` : `Closed "${battle.title}".`);
      bumpDataVersion();
      await loadQueue();
    } catch (err) {
      setQueueError(err instanceof ApiError ? err.message : 'Could not update battle status.');
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="flex flex-col gap-xl">
      <section className="flex flex-col gap-xs">
        <div className="flex items-center gap-sm">
          <Badge tone="ink" shape="sticker" mono>
            <Shield className="w-3.5 h-3.5 text-primary inline mr-1" aria-hidden="true" />
            ADMIN STUDIO
          </Badge>
        </div>
        <h1 className="font-display text-display-lg-mobile md:text-display-lg text-ink uppercase">
          MANAGE BATTLES
        </h1>
        <p className="font-body text-body-lg text-ink">
          Post a new meme directly, review submissions, or remove published battles.
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
        <section
          aria-labelledby="direct-post-heading"
          className="lg:col-span-5 nb-shadow-lg nb-border-3 bg-light-surface rounded-lg overflow-hidden"
        >
          <div className="bg-primary border-b-2 border-ink px-md sm:px-lg py-md">
            <h2 id="direct-post-heading" className="font-headline text-headline-md text-ink uppercase">
              POST NEW MEME
            </h2>
          </div>
          <div className="p-md sm:p-lg">
            <MemeFormFields
              titleId="admin-meme-title-input"
              submitLabel="Publish Live Battle"
              submittingLabel="Publishing..."
              isSubmitting={posting}
              showSchedule
              error={postError}
              onClearError={() => setPostError(null)}
              onSubmit={handleDirectPost}
            />
          </div>
        </section>

        <section
          aria-labelledby="submissions-heading"
          className="lg:col-span-7 nb-shadow-lg nb-border-3 bg-light-surface rounded-lg overflow-hidden min-w-0"
        >
          <div className="bg-secondary border-b-2 border-ink px-md sm:px-lg py-md flex flex-wrap items-center justify-between gap-sm">
            <h2 id="submissions-heading" className="font-headline text-headline-md text-ink uppercase">
              USER SUBMISSIONS
            </h2>
            <div
              role="group"
              aria-label="Filter submissions by status"
              className="inline-flex flex-wrap border-2 border-ink rounded overflow-hidden nb-shadow-sm bg-light-surface"
            >
              {(['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as const).map((tab, idx, arr) => (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={filter === tab}
                  onClick={() => setFilter(tab)}
                  className={[
                    'px-sm sm:px-md py-xs min-h-[40px] font-label text-label-sm uppercase cursor-pointer',
                    idx < arr.length - 1 ? 'border-r-2 border-ink' : '',
                    filter === tab ? 'bg-primary text-on-primary' : 'bg-light-surface text-ink hover:bg-light-surface-muted',
                  ].join(' ')}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="p-md sm:p-lg flex flex-col gap-md">
            {queueError && (
              <div role="alert" className="bg-danger/20 border-2 border-ink rounded-md p-sm font-label text-label-sm text-ink">
                {queueError}
              </div>
            )}

            {loading ? (
              <p className="font-body text-body-md text-ink py-lg text-center">
                Loading submissions...
              </p>
            ) : submissions.length === 0 ? (
              <p className="font-body text-body-md text-ink py-lg text-center">
                No {filter === 'ALL' ? '' : filter.toLowerCase() + ' '}meme submissions right now.
              </p>
            ) : (
              <ul className="flex flex-col gap-md">
                {submissions.map((sub) => (
                  <li
                    key={sub.id}
                    className="nb-shadow-sm border-2 border-ink rounded-md bg-light-background p-md flex flex-col sm:flex-row gap-md"
                  >
                    <div className="w-full sm:w-36 h-36 border-2 border-ink rounded-md overflow-hidden bg-light-surface-muted shrink-0 flex items-center justify-center">
                      <img
                        src={sub.imageUrl}
                        alt={sub.title}
                        className="w-full h-full object-contain block"
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-sm">
                      <div className="flex flex-col gap-xs">
                        <div className="flex flex-wrap items-center justify-between gap-xs">
                          <span className="font-title text-title-md text-ink break-words">
                            {sub.title}
                          </span>
                          <Badge tone={STATUS_TONE[sub.status]} mono>
                            {sub.status}
                          </Badge>
                        </div>
                        <span className="font-body text-body-sm text-ink/80">
                          Sent by <strong>{sub.submitterName}</strong>
                        </span>
                        {sub.status === 'REJECTED' && sub.rejectionReason && (
                          <span className="font-body text-body-sm text-danger-ink">
                            Note: {sub.rejectionReason}
                          </span>
                        )}
                      </div>

                      {sub.status === 'PENDING' && (
                        <div className="flex flex-col gap-sm pt-xs">
                          <input
                            type="text"
                            maxLength={240}
                            placeholder="Optional note if rejecting..."
                            aria-label={`Rejection note for ${sub.title}`}
                            value={rejectReasons[sub.id] ?? ''}
                            onChange={(e) =>
                              setRejectReasons((prev) => ({ ...prev, [sub.id]: e.target.value }))
                            }
                            className="nb-border-2 w-full min-h-[40px] bg-light-surface text-ink rounded px-sm py-xs font-body text-body-sm placeholder:text-ink/50 focus:outline-none focus:ring-2 focus:ring-secondary"
                          />
                          <div className="flex flex-col sm:flex-row gap-sm">
                            <button
                              type="button"
                              disabled={actionId === sub.id}
                              onClick={() => void handleApprove(sub.id)}
                              className="nb-btn nb-shadow-sm flex-1 min-h-[44px] inline-flex items-center justify-center gap-xs bg-success text-on-success border-2 border-ink rounded px-md py-xs font-label text-label-sm uppercase hover:bg-primary cursor-pointer disabled:opacity-60"
                            >
                              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>{actionId === sub.id ? 'Working...' : 'Approve & Post'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={actionId === sub.id}
                              onClick={() => void handleReject(sub.id)}
                              className="nb-btn nb-shadow-sm flex-1 min-h-[44px] inline-flex items-center justify-center gap-xs bg-danger text-on-danger border-2 border-ink rounded px-md py-xs font-label text-label-sm uppercase hover:bg-light-surface cursor-pointer disabled:opacity-60"
                            >
                              <X className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>Reject</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Reported Captions Moderation Queue */}
      <section
        aria-labelledby="reported-captions-heading"
        className="nb-shadow-lg nb-border-3 bg-light-surface rounded-lg overflow-hidden"
      >
        <div className="bg-danger border-b-2 border-ink px-md sm:px-lg py-md flex items-center justify-between gap-sm">
          <div className="flex items-center gap-sm">
            <Flag className="w-5 h-5 text-ink shrink-0" aria-hidden="true" />
            <h2 id="reported-captions-heading" className="font-headline text-headline-md text-ink uppercase">
              REPORTED CAPTIONS ({reports.length})
            </h2>
          </div>
        </div>
        <div className="p-md sm:p-lg">
          {reports.length === 0 ? (
            <p className="font-body text-body-md text-ink text-center py-md">
              No open caption reports right now.
            </p>
          ) : (
            <ul className="flex flex-col gap-md">
              {reports.map((rep) => (
                <li
                  key={rep.id}
                  className="nb-shadow-sm border-2 border-ink rounded-md bg-light-background p-md flex flex-col sm:flex-row sm:items-center justify-between gap-md"
                >
                  <div className="min-w-0 flex-1 flex flex-col gap-xs">
                    <p className="font-title text-title-md text-ink break-words">
                      &ldquo;{rep.captionText}&rdquo;
                    </p>
                    <p className="font-body text-body-sm text-ink/80">
                      Author: <strong>{rep.authorName}</strong> · Flagged by <strong>{rep.reporterName}</strong>
                    </p>
                    <p className="font-label text-label-sm text-danger-ink">
                      Reason: {rep.reason}
                    </p>
                  </div>
                  <div className="flex gap-sm shrink-0">
                    <button
                      type="button"
                      disabled={actionId === `report-${rep.id}`}
                      onClick={() => void handleResolveReport(rep.id, 'dismiss')}
                      className="nb-btn nb-shadow-sm min-h-[40px] bg-light-surface text-ink border-2 border-ink rounded px-md py-xs font-label text-label-sm uppercase hover:bg-primary cursor-pointer disabled:opacity-60"
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      disabled={actionId === `report-${rep.id}`}
                      onClick={() => void handleResolveReport(rep.id, 'delete_caption')}
                      className="nb-btn nb-shadow-sm min-h-[40px] bg-danger text-on-danger border-2 border-ink rounded px-md py-xs font-label text-label-sm uppercase hover:bg-light-surface cursor-pointer disabled:opacity-60"
                    >
                      Delete Caption
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Published Battles Management */}
      <section
        aria-labelledby="published-battles-heading"
        className="nb-shadow-lg nb-border-3 bg-light-surface rounded-lg overflow-hidden"
      >
        <div className="bg-light-surface-muted border-b-2 border-ink px-md sm:px-lg py-md flex items-center justify-between gap-sm">
          <h2 id="published-battles-heading" className="font-headline text-headline-md text-ink uppercase">
            PUBLISHED BATTLES ({battles.length})
          </h2>
        </div>
        <div className="p-md sm:p-lg">
          {battles.length === 0 ? (
            <p className="font-body text-body-md text-ink text-center py-md">
              No published battles yet.
            </p>
          ) : (
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-md">
              {battles.map((battle) => (
                <li
                  key={battle.id}
                  className="nb-shadow-sm border-2 border-ink rounded-md bg-light-background p-sm flex items-center gap-sm"
                >
                  <img
                    src={battle.imageUrl}
                    alt={battle.title}
                    className="w-16 h-16 rounded border-2 border-ink object-contain bg-light-surface-muted shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-xs">
                      <span className="font-mono text-mono-sm text-ink">{battle.label}</span>
                      {battle.isLive && <Badge tone="success" mono>LIVE</Badge>}
                    </div>
                    <p className="font-label text-label-sm text-ink truncate">{battle.title}</p>
                    <p className="font-body text-body-sm text-ink/75">{battle.captionCount} captions</p>
                    <button
                      type="button"
                      disabled={actionId === `limit-${battle.id}`}
                      onClick={() => void handleToggleOnePerUser(battle)}
                      className={[
                        'mt-1 px-xs py-0.5 rounded border border-ink font-mono text-[11px] uppercase cursor-pointer',
                        battle.oneCaptionPerUser ? 'bg-accent-pink text-ink' : 'bg-light-surface text-ink/75 hover:bg-secondary',
                      ].join(' ')}
                    >
                      {battle.oneCaptionPerUser ? '1 Cap/User ON' : '1 Cap/User OFF'}
                    </button>
                  </div>
                  <div className="flex flex-col gap-xs shrink-0">
                    <button
                      type="button"
                      disabled={actionId === `toggle-${battle.id}`}
                      onClick={() => void handleToggleRound(battle)}
                      className="nb-btn inline-flex items-center justify-center min-h-[34px] px-xs rounded border-2 border-ink bg-light-surface text-ink hover:bg-primary font-label text-label-sm uppercase cursor-pointer disabled:opacity-60"
                    >
                      {battle.isClosed ? 'Open' : 'Close'}
                    </button>
                    <button
                      type="button"
                      disabled={actionId === `meme-${battle.id}`}
                      aria-label={`Delete ${battle.title}`}
                      onClick={() => void handleDeleteBattle(battle)}
                      className="nb-btn inline-flex items-center justify-center min-w-[40px] min-h-[34px] rounded border-2 border-ink bg-light-surface text-ink hover:bg-danger cursor-pointer disabled:opacity-60"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-md left-md right-md sm:left-auto sm:bottom-lg sm:right-lg z-40 nb-shadow nb-border-3 bg-light-surface text-ink rounded-md px-md py-sm flex items-center gap-sm"
        >
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-success border-2 border-ink shrink-0">
            <Check className="w-4 h-4 text-ink" aria-hidden="true" />
          </span>
          <span className="font-label text-label-md text-ink flex-1">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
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
