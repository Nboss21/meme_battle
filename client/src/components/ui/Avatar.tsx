import type { AvatarColor } from '../../types/domain';

const COLOR_MAP: Record<AvatarColor, string> = {
  primary: 'bg-primary text-on-primary',
  secondary: 'bg-secondary text-on-secondary',
  success: 'bg-success text-on-success',
  danger: 'bg-danger text-on-danger',
  'accent-pink': 'bg-accent-pink text-on-accent-pink',
};

const SIZE_MAP = {
  sm: 'w-8 h-8 text-label-sm',
  md: 'w-10 h-10 text-label-md',
  lg: 'w-11 h-11 text-label-md',
  xl: 'w-16 h-16 text-title-lg',
};

export interface AvatarProps {
  initials: string;
  color: AvatarColor;
  size?: keyof typeof SIZE_MAP;
  className?: string;
}

export function Avatar({ initials, color, size = 'md', className = '' }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={[
        'nb-shadow-sm inline-flex items-center justify-center rounded-full border-2 border-ink font-headline shrink-0 select-none',
        COLOR_MAP[color],
        SIZE_MAP[size],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {initials.slice(0, 2).toUpperCase()}
    </span>
  );
}
