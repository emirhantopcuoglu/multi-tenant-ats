import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { StatusTone } from '@/lib/statusColors';

/* Screens pick a tone through lib/statusColors, so colour decisions stay in one place. */
const toneClasses: Record<StatusTone, string> = {
  neutral: 'text-text-muted',
  accent: 'text-accent',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
};

interface StatusProps {
  tone: StatusTone;
  children: ReactNode;
}

export function Status({ tone, children }: StatusProps) {
  return <span className={cn('whitespace-nowrap text-sm font-bold', toneClasses[tone])}>{children}</span>;
}
