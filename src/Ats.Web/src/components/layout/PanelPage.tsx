import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn, focusRing } from '@/lib/cn';

interface PanelPageProps {
  title: ReactNode;
  /* A line under the title. */
  description?: ReactNode;
  back?: { to: string; label: string };
  action?: ReactNode;
  /* Keeps the action in view on a long page. On phones only the action stays, to leave room for the page. */
  isActionSticky?: boolean;
  /* Reaches the edges of the sheet and brings its own padding. */
  children: ReactNode;
}

/* A panel page inside AppShell: a heading, a line across the sheet and the content under it. */
export function PanelPage({ title, description, back, action, isActionSticky = false, children }: PanelPageProps) {
  return (
    <>
      <div
        className={cn(
          'sheet-bleed -mt-4.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5 border-b border-border py-4.5 md:-mt-6 md:py-6',
          isActionSticky && 'max-md:contents md:sticky md:top-0 md:z-10 md:bg-bg',
        )}
      >
        <div className="flex min-h-11 min-w-0 flex-col justify-center">
          {back && (
            <Link to={back.to} className={cn('self-start rounded-sm text-text-muted hover:text-text', focusRing)}>
              {back.label}
            </Link>
          )}
          <h1 className="wrap-break-word text-[1.75rem]/tight font-extrabold tracking-[-0.035em] md:text-4xl/tight">
            {title}
          </h1>
          {description && <p className="mt-1 wrap-break-word text-text-muted">{description}</p>}
        </div>
        {action && (
          <div
            className={cn(
              'flex gap-2.5 empty:hidden max-md:w-full max-md:*:flex-1',
              isActionSticky && 'max-md:sheet-bleed max-md:sticky max-md:top-0 max-md:z-10 max-md:w-auto! max-md:border-b max-md:border-border max-md:bg-bg max-md:py-2.5',
            )}
          >
            {action}
          </div>
        )}
      </div>
      <div className="mx-[calc(var(--sheet-padding)*-1)]">{children}</div>
    </>
  );
}
