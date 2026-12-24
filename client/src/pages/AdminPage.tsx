import { useCallback, useState } from 'react';
import { Check, Flame, Send, X } from 'lucide-react';
import { useAppContext } from '../app/AppContext';
import { useApiData } from '../app/useApiData';
import { Button } from '../components/ui/Button';
import { LeaderboardSkeleton, NetworkErrorPanel } from '../components/ui/StatusPanels';
import { ActionLink } from '../features/memes/ActionLink';
import { EmptyPanel } from '../features/memes/EmptyPanel';
import { MemeRow } from '../features/memes/MemeRow';
import { PageHeader } from '../features/memes/PageHeader';
import { ApiError } from '../types/domain';
import type { Meme, MemeBattleApi, MemeStatus } from '../types/domain';

const TABS: { status: MemeStatus; label: string; empty: string }[] = [
  { status: 'PENDING', label: 'Pending', empty: 'No memes are waiting for review.' },
  { status: 'APPROVED', label: 'Approved', empty: 'No memes have been published yet.' },
  { status: 'REJECTED', label: 'Rejected', empty: 'No memes have been rejected.' },
];

function MemeQueue({ status, empty }: { status: MemeStatus; empty: string }) {
  const { api, markSessionExpired } = useAppContext();
  const load = useCallback(
    (client: MemeBattleApi, signal: AbortSignal) => client.memesByStatus(status, signal),
    [status],
  );
  const { data: memes, setData, error, reload } = useApiData(load);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; failed: boolean } | null>(null);

  const review = async (meme: Meme, decision: 'approve' | 'reject') => {
    if (!api || busyId) return;
    setBusyId(meme.id);
    setNotice(null);
    try {
      await api.reviewMeme(meme.id, decision);
      setData((current) => current?.filter((item) => item.id !== meme.id) ?? null);
      setNotice({ text: `“${meme.title}” was ${decision === 'approve' ? 'published' : 'rejected'}.`, failed: false });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) markSessionExpired();
      setNotice({ text: err instanceof ApiError ? err.message : 'That did not work. Please try again.', failed: true });
      reload(); // another admin may have decided already
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div role="status" aria-live="polite">
        {notice && (
          <p
            className={[
              'nb-shadow-sm border-2 border-ink rounded-md px-md py-sm font-label text-label-md text-ink break-words',
              notice.failed ? 'bg-danger/20' : 'bg-success',
            ].join(' ')}
          >
            {notice.text}
          </p>
        )}
      </div>

      {error && !memes ? (
        <NetworkErrorPanel message={error} onRetry={reload} />
      ) : !memes ? (
        <LeaderboardSkeleton label="Loading memes" />
      ) : memes.length === 0 ? (
        <EmptyPanel title="All clear" text={empty} />
      ) : (
        <ul className="flex flex-col gap-md">
          {memes.map((meme) => (
            <MemeRow key={meme.id} meme={meme} showAuthor>
              {meme.status === 'PENDING' && (
                <>
                  <Button
                    variant="success"
                    shadow="sm"
                    disabled={busyId !== null}
                    aria-label={`Approve ${meme.title}`}
                    onClick={() => void review(meme, 'approve')}
                  >
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Approve</span>
                  </Button>
                  <Button
                    variant="danger"
                    shadow="sm"
                    disabled={busyId !== null}
                    aria-label={`Reject ${meme.title}`}
                    onClick={() => void review(meme, 'reject')}
                  >
                    <X className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Reject</span>
                  </Button>
                </>
              )}
              {meme.status === 'APPROVED' && (
                <ActionLink to={`/memes/${meme.id}`}>
                  <Flame className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Open battle</span>
                </ActionLink>
              )}
            </MemeRow>
          ))}
        </ul>
      )}
    </>
  );
}

export function AdminPage() {
  const [status, setStatus] = useState<MemeStatus>('PENDING');
  const tab = TABS.find((item) => item.status === status) ?? TABS[0];

  return (
    <div className="flex flex-col gap-lg">
      <PageHeader
        title="Admin desk"
        intro="Approve the good ones. Captions are moderated from each battle."
        action={
          <ActionLink to="/submit" primary>
            <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Publish a meme</span>
          </ActionLink>
        }
      />

      <div
        role="group"
        aria-label="Filter memes by status"
        className="self-start inline-flex border-2 border-ink rounded overflow-hidden nb-shadow-sm divide-x-2 divide-ink"
      >
        {TABS.map((item) => (
          <button
            key={item.status}
            type="button"
            aria-pressed={item.status === status}
            onClick={() => setStatus(item.status)}
            className={[
              'px-md py-xs min-h-[44px] font-label text-label-sm uppercase cursor-pointer',
              item.status === status
                ? 'bg-primary text-on-primary'
                : 'bg-light-surface text-ink hover:bg-light-surface-muted',
            ].join(' ')}
          >
            {item.label}
          </button>
        ))}
      </div>

      <MemeQueue key={tab.status} status={tab.status} empty={tab.empty} />
    </div>
  );
}
