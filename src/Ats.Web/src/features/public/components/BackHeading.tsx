import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn, focusRing } from '@/lib/cn';
import { titleClasses } from './titleClasses';

interface BackHeadingProps {
  to: string;
  label: string;
  children: ReactNode;
}

/* A page title with the way back above it. */
export function BackHeading({ to, label, children }: BackHeadingProps) {
  return (
    <>
      <Link to={to} className={cn('rounded-sm text-text-muted hover:text-text', focusRing)}>
        {label}
      </Link>
      <h1 className={cn(titleClasses, 'mt-2 wrap-break-word md:mt-4')}>{children}</h1>
    </>
  );
}
