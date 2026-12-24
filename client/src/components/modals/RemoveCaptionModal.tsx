import { useRef } from 'react';
import { Trash2 } from 'lucide-react';
import type { Caption } from '../../types/domain';
import { Avatar } from '../ui/Avatar';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { ChompTrash } from '../ui/Illustrations';

export interface RemoveCaptionModalProps {
  caption: Caption | null;
  isRemoving: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function RemoveCaptionModal({
  caption,
  isRemoving,
  error,
  onCancel,
  onConfirm,
}: RemoveCaptionModalProps) {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  return (
    <Dialog
      open={caption !== null}
      onClose={isRemoving ? () => undefined : onCancel}
      titleId="delete-modal-title"
      maxWidthClass="max-w-[420px]"
      closeLabel="Close confirmation dialog"
      initialFocusRef={cancelBtnRef}
      className="p-lg"
    >
      {caption && (
        <>
          <div className="flex flex-col items-center gap-xs pt-xs">
            <Badge tone="danger" shape="sticker" mono rotate="left">
              MODERATION
            </Badge>
            <ChompTrash />
          </div>

          <div className="flex flex-col gap-xs text-center">
            <h2
              id="delete-modal-title"
              className="font-headline text-headline-md text-ink uppercase"
            >
              REMOVE THIS CAPTION?
            </h2>
            <p className="font-body text-body-md text-ink">
              This caption and all its votes will be permanently removed.
            </p>
          </div>

          <div className="nb-shadow-sm bg-light-background border-2 border-ink rounded-md p-md flex flex-col gap-sm">
            <div className="flex items-center justify-between gap-sm">
              <div className="flex items-center gap-sm min-w-0">
                <Avatar
                  initials={caption.authorInitials}
                  color={caption.authorAvatarColor}
                  size="sm"
                />
                <span className="font-label text-label-md text-ink truncate">
                  {caption.authorUsername}
                </span>
              </div>
              <span className="font-mono text-mono-sm text-ink bg-light-surface border-2 border-ink rounded px-sm py-xs tabular-nums shrink-0">
                {caption.voteCount} {caption.voteCount === 1 ? 'vote' : 'votes'}
              </span>
            </div>
            <p className="font-body text-body-md text-ink break-words">
              &ldquo;{caption.text}&rdquo;
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="bg-danger/20 border-2 border-ink rounded-md p-sm font-label text-label-sm text-ink text-center"
            >
              {error}
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-sm sm:gap-md pt-xs">
            <button
              ref={cancelBtnRef}
              type="button"
              disabled={isRemoving}
              onClick={onCancel}
              className="nb-btn nb-shadow-sm flex-1 min-h-[48px] inline-flex items-center justify-center bg-light-surface text-ink border-2 border-ink rounded px-md py-sm font-label text-label-md uppercase hover:bg-light-surface-muted cursor-pointer disabled:opacity-60"
            >
              KEEP IT
            </button>
            <Button
              variant="danger"
              thickBorder
              disabled={isRemoving}
              onClick={onConfirm}
              className="flex-[1.3]"
            >
              <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isRemoving ? 'REMOVING...' : 'REMOVE'}</span>
            </Button>
          </div>
        </>
      )}
    </Dialog>
  );
}
