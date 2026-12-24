import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Check, Lock, MoreHorizontal, Trash2 } from 'lucide-react';
import type { Caption } from '../../types/domain';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';

export interface CaptionCardProps {
  caption: Caption;
  isLeader: boolean;
  isHighlighted: boolean;
  isGuest: boolean;
  isAdmin: boolean;
  isVoting: boolean;
  voteNotice?: string | null;
  onVote: (captionId: string) => void;
  onGuestPrompt: () => void;
  onRequestRemove: (caption: Caption) => void;
}

export function CaptionCard({
  caption,
  isLeader,
  isHighlighted,
  isGuest,
  isAdmin,
  isVoting,
  voteNotice,
  onVote,
  onGuestPrompt,
  onRequestRemove,
}: CaptionCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const isOwn = Boolean(caption.isOwner);
  const hasVoted = caption.viewerHasVoted === true;
  const voteLabel = caption.voteCount === 1 ? '1 VOTE' : `${caption.voteCount} VOTES`;

  return (
    <article
      id={`caption-${caption.id}`}
      className={[
        'nb-shadow nb-border-3 rounded-md p-md sm:p-lg flex flex-col gap-md transition-colors',
        isHighlighted ? 'bg-primary' : 'bg-light-surface',
      ].join(' ')}
    >
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <div className="flex items-center gap-sm min-w-0">
          <Avatar
            initials={caption.authorInitials}
            color={caption.authorAvatarColor}
            size="md"
          />
          <span className="font-label text-label-lg text-ink truncate max-w-[180px] sm:max-w-[260px]">
            @{caption.authorUsername}
          </span>
          {isOwn && <Badge tone="ink">YOU</Badge>}
        </div>

        <div className="flex items-center gap-xs shrink-0">
          {isHighlighted && (
            <Badge tone="surface" mono>
              JUST DROPPED
            </Badge>
          )}
          {isLeader && !isHighlighted && (
            <Badge tone="primary" mono>
              #1 IN ARENA
            </Badge>
          )}
          {hasVoted && !isOwn && (
            <span className="nb-shadow-sm hidden sm:inline-flex bg-light-surface-muted text-ink border-2 border-ink rounded-full px-sm py-xs font-label text-label-sm">
              You already voted for this one!
            </span>
          )}
          {isAdmin && (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label={`Moderation actions for ${caption.authorUsername}'s caption`}
                onClick={() => setMenuOpen((o) => !o)}
                className="nb-btn nb-shadow-sm inline-flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 bg-light-surface text-ink border-2 border-ink rounded hover:bg-primary cursor-pointer"
              >
                <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  className="nb-shadow absolute right-0 top-full mt-xs w-48 bg-light-surface border-2 border-ink rounded-md p-xs z-30"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onRequestRemove(caption);
                    }}
                    className="w-full flex items-center gap-sm px-md py-sm min-h-[44px] rounded font-label text-label-md text-ink hover:bg-danger cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Remove Caption</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <p className="font-title text-title-lg text-ink break-words whitespace-pre-wrap">
        &ldquo;{caption.text}&rdquo;
      </p>

      {voteNotice && (
        <p role="status" className="font-label text-label-sm text-danger-ink">
          {voteNotice}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-sm pt-sm border-t-2 border-ink/15">
        <span className="font-mono text-mono-lg text-ink tabular-nums">{voteLabel}</span>

        {isOwn ? (
          <div className="flex flex-col items-end gap-xs">
            <span className="text-label-sm font-label text-ink/75 hidden sm:inline">
              Let the crowd decide.
            </span>
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="nb-border-3 min-h-[48px] inline-flex items-center gap-sm bg-light-surface-muted text-ink/75 rounded px-lg py-sm font-label text-label-md uppercase cursor-not-allowed"
            >
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>YOUR CAPTION</span>
            </button>
          </div>
        ) : hasVoted ? (
          <button
            type="button"
            disabled
            aria-disabled="true"
            aria-pressed="true"
            className="nb-shadow-sm nb-border-3 min-h-[48px] inline-flex items-center gap-sm bg-success text-on-success rounded px-lg py-sm font-label text-label-md uppercase cursor-default"
          >
            <Check className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>VOTED</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={isVoting}
            onClick={() => {
              if (isGuest) {
                onGuestPrompt();
              } else {
                onVote(caption.id);
              }
            }}
            className="nb-btn nb-shadow nb-border-3 min-h-[48px] inline-flex items-center gap-sm bg-light-surface text-ink rounded px-lg py-sm font-label text-label-md uppercase hover:bg-primary cursor-pointer disabled:opacity-60 disabled:cursor-wait"
          >
            <ArrowUp className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{isVoting ? 'VOTING...' : 'UPVOTE'}</span>
          </button>
        )}
      </div>
    </article>
  );
}
