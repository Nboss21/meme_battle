import type { ReactNode } from 'react';

export type BadgeTone = 'primary' | 'secondary' | 'success' | 'danger' | 'pink' | 'accent-pink' | 'ink' | 'surface' | 'muted';

const TONE_MAP: Record<BadgeTone, string> = {
  primary: 'bg-primary text-on-primary border-2 border-ink',
  secondary: 'bg-secondary text-on-secondary border-2 border-ink',
  success: 'bg-success text-on-success border-2 border-ink',
  danger: 'bg-danger text-on-danger border-2 border-ink',
  pink: 'bg-accent-pink text-on-accent-pink border-2 border-ink',
  'accent-pink': 'bg-accent-pink text-on-accent-pink border-2 border-ink',
  ink: 'bg-ink text-on-ink border-2 border-ink',
  surface: 'bg-light-surface text-ink border-2 border-ink',
  muted: 'bg-light-surface-muted text-ink border-2 border-ink',
};

export interface BadgeProps {
  tone?: BadgeTone;
  shape?: 'pill' | 'sticker';
  mono?: boolean;
  rotate?: 'left' | 'right' | 'none';
  className?: string;
  children: ReactNode;
}

export function Badge({
  tone = 'primary',
  shape = 'pill',
  mono = false,
  rotate = 'none',
  className = '',
  children,
}: BadgeProps) {
  const rotateClass = rotate === 'left' ? '-rotate-2' : rotate === 'right' ? 'rotate-2' : '';
  return (
    <span
      className={[
        'nb-shadow-sm inline-flex items-center gap-xs px-sm py-xs uppercase shrink-0',
        shape === 'pill' ? 'rounded-full' : 'rounded-sm',
        mono ? 'font-mono text-mono-sm' : 'font-label text-label-sm',
        TONE_MAP[tone],
        rotateClass,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </span>
  );
}
