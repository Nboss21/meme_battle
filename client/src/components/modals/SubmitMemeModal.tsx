import { useCallback, useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useAppContext } from '../../app/AppContext';
import { ApiError } from '../../types/domain';
import type { MemeInput, MemeSubmission } from '../../types/domain';
import { Badge } from '../ui/Badge';
import { Dialog } from '../ui/Dialog';
import { MemeFormFields } from '../../features/memes/MemeFormFields';

export interface SubmitMemeModalProps {
  open: boolean;
  onClose: () => void;
}

const STATUS_TONE = {
  PENDING: 'primary',
  APPROVED: 'success',
  REJECTED: 'danger',
} as const;

export function SubmitMemeModal({ open, onClose }: SubmitMemeModalProps) {
  const { api, user } = useAppContext();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [mine, setMine] = useState<MemeSubmission[]>([]);
  const [loadingMine, setLoadingMine] = useState(false);

  const loadMine = useCallback(async () => {
    if (!api || !user) return;
    setLoadingMine(true);
    try {
      setMine(await api.listMySubmissions());
    } catch {
      // Keep previous list on transient error
    } finally {
      setLoadingMine(false);
    }
  }, [api, user]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSuccessMsg(null);
    void loadMine();
  }, [open, loadMine]);

  const handleSubmit = async (input: MemeInput): Promise<boolean> => {
    if (!api) return false;
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const created = await api.submitMeme(input);
      setMine((prev) => [created, ...prev]);
      setSuccessMsg('Sent to admin for review! It will go live once approved.');
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit your meme. Try again.');
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      titleId="submit-meme-title"
      maxWidthClass="max-w-[540px]"
      closeLabel="Close submit meme modal"
      className="p-md sm:p-lg max-h-[calc(100vh-2rem)] overflow-y-auto"
    >
      <div className="flex flex-col gap-xs pr-10">
        <Badge tone="secondary" shape="sticker" rotate="left">
          COMMUNITY PICK
        </Badge>
        <h2 id="submit-meme-title" className="font-headline text-headline-md text-ink uppercase">
          SEND A MEME TO ADMIN
        </h2>
        <p className="font-body text-body-sm text-ink">
          Upload an image or paste a URL. Once an admin approves it, it becomes the live battle!
        </p>
      </div>

      {successMsg && (
        <div
          role="status"
          className="nb-shadow-sm bg-success border-2 border-ink rounded-md p-sm flex items-center gap-sm font-label text-label-sm text-ink"
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      <MemeFormFields
        titleId="submit-meme-title-input"
        submitLabel="Send for Approval"
        submittingLabel="Sending..."
        isSubmitting={submitting}
        error={error}
        onClearError={() => setError(null)}
        onSubmit={handleSubmit}
      />

      <div className="pt-md border-t-2 border-ink/15 flex flex-col gap-sm">
        <h3 className="font-label text-label-md text-ink uppercase">
          My Submissions ({mine.length})
        </h3>
        {loadingMine && mine.length === 0 ? (
          <p className="font-body text-body-sm text-ink/75">Loading submissions...</p>
        ) : mine.length === 0 ? (
          <p className="font-body text-body-sm text-ink/75">
            You haven&apos;t sent any memes yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-sm max-h-[200px] overflow-y-auto pr-xs">
            {mine.map((sub) => (
              <li
                key={sub.id}
                className="bg-light-background border-2 border-ink rounded-md p-sm flex items-center gap-sm"
              >
                <img
                  src={sub.imageUrl}
                  alt={sub.title}
                  className="w-12 h-12 rounded-sm border-2 border-ink object-cover shrink-0 bg-light-surface-muted"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-label text-label-sm text-ink truncate">{sub.title}</p>
                  {sub.status === 'REJECTED' && sub.rejectionReason && (
                    <p className="font-body text-body-sm text-danger-ink break-words">
                      Note: {sub.rejectionReason}
                    </p>
                  )}
                </div>
                <Badge tone={STATUS_TONE[sub.status]} mono>
                  {sub.status}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
