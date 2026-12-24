import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'surface' | 'success' | 'danger' | 'muted';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-secondary',
  secondary: 'bg-secondary text-on-secondary hover:bg-primary',
  surface: 'bg-light-surface text-ink hover:bg-primary',
  success: 'bg-success text-on-success',
  danger: 'bg-danger text-on-danger hover:bg-primary',
  muted: 'bg-light-surface-muted text-ink/75',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] px-sm py-xs text-label-sm',
  md: 'min-h-[48px] px-md py-sm text-label-md',
  lg: 'min-h-[52px] px-lg py-md text-label-lg',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  shadow?: 'sm' | 'md' | 'lg' | 'none';
  thickBorder?: boolean;
  fullWidth?: boolean;
  children: ReactNode;
}

const SHADOW_CLASSES: Record<NonNullable<ButtonProps['shadow']>, string> = {
  none: '',
  sm: 'nb-shadow-sm',
  md: 'nb-shadow',
  lg: 'nb-shadow-lg',
};

export function Button({
  variant = 'primary',
  size = 'md',
  shadow = 'md',
  thickBorder = false,
  fullWidth = false,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={[
        'nb-btn inline-flex items-center justify-center gap-sm rounded font-label uppercase cursor-pointer disabled:cursor-not-allowed disabled:opacity-75',
        thickBorder ? 'nb-border-3' : 'nb-border-2',
        SHADOW_CLASSES[shadow],
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </button>
  );
}
