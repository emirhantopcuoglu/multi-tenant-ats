import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn, focusRing } from '@/lib/cn';

export type IconButtonTone = 'default' | 'danger';

const toneClasses: Record<IconButtonTone, string> = {
  default: 'text-text hover:bg-accent-subtle',
  danger: 'text-danger hover:bg-danger-bg',
};

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /* Required: there is no visible text to name the button. */
  'aria-label': string;
  icon: ReactNode;
  tone?: IconButtonTone;
}

export function IconButton({
  icon,
  tone = 'default',
  className,
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex h-10 w-10 items-center justify-center rounded-md transition-colors disabled:cursor-not-allowed disabled:text-text-disabled',
        toneClasses[tone],
        focusRing,
        className,
      )}
      {...rest}
    >
      {icon}
    </button>
  );
}
