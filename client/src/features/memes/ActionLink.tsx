import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/** A link that looks like the app's buttons. */
export function ActionLink({ to, primary = false, children }: { to: string; primary?: boolean; children: ReactNode }) {
  return (
    <Link
      to={to}
      className={[
        'nb-btn nb-shadow-sm min-h-[48px] inline-flex items-center justify-center gap-xs border-2 border-ink rounded px-md py-sm font-label text-label-md uppercase hover:bg-secondary',
        primary ? 'bg-primary text-on-primary' : 'bg-light-surface text-ink',
      ].join(' ')}
    >
      {children}
    </Link>
  );
}
