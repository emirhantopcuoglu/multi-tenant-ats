import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn, focusRing } from '@/lib/cn';

interface PanelPageProps {
  title: ReactNode;
  back?: { to: string; label: string };
  action?: ReactNode;
  /* Reaches the edges of the sheet and brings its own padding. */
  children: ReactNode;
}

/* A panel page inside AppShell: a heading, a line across the sheet and the content under it. */
export function PanelPage({ title, back, action, children }: PanelPageProps) {
  return (
    <>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-2.5">
        <div className="min-w-0">
          {back && (
            <Link to={back.to} className={cn('rounded-sm text-text-muted hover:text-text', focusRing)}>
              {back.label}
            </Link>
          )}
          <h1 className="wrap-break-word text-[1.75rem]/tight font-extrabold tracking-[-0.035em] md:text-4xl/tight">
            {title}
          </h1>
        </div>
        {action}
      </div>
      <div className="mx-[calc(var(--sheet-padding)*-1)] mt-4.5 border-t border-border md:mt-6">{children}</div>
    </>
  );
}
