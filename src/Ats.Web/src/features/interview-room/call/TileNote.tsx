import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

const toneClasses = {
  neutral: 'bg-frame/85 text-text',
  warning: 'bg-warning-bg text-warning',
  danger: 'bg-danger-bg text-danger',
};

interface TileNoteProps {
  tone?: keyof typeof toneClasses;
  children: ReactNode;
}

/* A short line over a picture. */
export function TileNote({ tone = 'neutral', children }: TileNoteProps) {
  return (
    <p className={cn('rounded-sm px-2.5 py-1 text-sm/5 font-semibold', toneClasses[tone])}>{children}</p>
  );
}
