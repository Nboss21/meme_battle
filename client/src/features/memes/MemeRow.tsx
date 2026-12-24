import type { ReactNode } from 'react';
import { Badge } from '../../components/ui/Badge';
import type { BadgeTone } from '../../components/ui/Badge';
import type { Meme, MemeStatus } from '../../types/domain';
import { MemeImage } from './MemeImage';

const STATUS: Record<MemeStatus, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'Waiting for review', tone: 'primary' },
  APPROVED: { label: 'Approved', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { dateStyle: 'medium' });
}

export interface MemeRowProps {
  meme: Meme;
  showAuthor?: boolean;
  /** Buttons or links for this meme. */
  children?: ReactNode;
}

export function MemeRow({ meme, showAuthor = false, children }: MemeRowProps) {
  const status = STATUS[meme.status];
  return (
    <li className="nb-shadow nb-border-3 bg-light-surface rounded-lg overflow-hidden flex flex-col sm:flex-row">
      <a
        href={meme.imageUrl || undefined}
        target="_blank"
        rel="noreferrer"
        aria-label={`Open the full image of ${meme.title}`}
        className="sm:w-64 shrink-0 border-b-2 sm:border-b-0 sm:border-r-2 border-ink"
      >
        <MemeImage src={meme.imageUrl} alt={meme.title} className="aspect-[4/3] sm:h-full" />
      </a>
      <div className="p-md flex-1 min-w-0 flex flex-col gap-sm">
        <Badge tone={status.tone} className="self-start">
          {status.label}
        </Badge>
        <h2 className="font-title text-title-lg text-ink break-words">{meme.title}</h2>
        <p className="font-body text-body-sm text-ink break-words">
          {showAuthor && (
            <>
              Sent by <strong>{meme.authorName ?? 'Meme Battle'}</strong>
              {meme.createdAt && ' · '}
            </>
          )}
          {formatDate(meme.createdAt)}
        </p>
        {children && <div className="mt-auto pt-sm flex flex-wrap gap-sm">{children}</div>}
      </div>
    </li>
  );
}
