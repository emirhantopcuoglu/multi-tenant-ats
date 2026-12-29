import { cn, focusRing } from '@/lib/cn';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'dangerSecondary'
  | 'onHighlight'
  | 'onHighlightSecondary';
export type ButtonSize = 'sm' | 'md';

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'border-transparent bg-primary text-primary-fg hover:bg-primary-hover',
  secondary: 'border-field bg-transparent text-text hover:bg-accent-subtle',
  ghost: 'border-transparent bg-transparent text-text hover:bg-accent-subtle',
  danger: 'border-transparent bg-danger text-status-fg hover:brightness-110',
  dangerSecondary: 'border-danger bg-transparent text-danger hover:bg-danger-bg',
  /* On a lilac area, which looks the same in both themes. */
  onHighlight: 'border-transparent bg-highlight-fg text-white hover:opacity-90',
  onHighlightSecondary: 'border-highlight-fg bg-transparent text-highlight-fg hover:bg-highlight-fg/10',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3 text-sm',
  md: 'min-h-11 px-4.5 text-base',
};

/* Separate from Button so a router Link can look like one. */
export function buttonClasses(variant: ButtonVariant = 'primary', size: ButtonSize = 'md'): string {
  return cn(
    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border font-bold transition-colors',
    'disabled:cursor-not-allowed disabled:border-border disabled:bg-divider disabled:text-text-disabled disabled:hover:bg-divider',
    variantClasses[variant],
    sizeClasses[size],
    focusRing,
  );
}
