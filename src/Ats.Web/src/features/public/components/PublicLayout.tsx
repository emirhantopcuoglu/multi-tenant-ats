import type { ReactNode } from 'react';
import { useAuth } from '@/app/auth/auth-context';
import { cn } from '@/lib/cn';
import { CandidateTabBar } from './CandidateTabBar';
import { PublicFooter } from './PublicFooter';
import { PublicHeader } from './PublicHeader';

interface PublicLayoutProps {
  /* Shown on the frame, above the sheet. */
  title?: ReactNode;
  description?: ReactNode;
  /* The home page: a larger title, and content that reaches the sheet's edges. */
  isHome?: boolean;
  /* Shown on the frame, between the sheet and the footer. */
  belowSheet?: ReactNode;
  children: ReactNode;
}

/* A sheet in a dark frame. The frame is dark in both themes, so what sits on it uses the `.dark`
   tokens; only the sheet follows the chosen theme. */
export function PublicLayout({ title, description, isHome = false, belowSheet, children }: PublicLayoutProps) {
  const { user } = useAuth();
  const isCandidate = user?.kind === 'candidate';

  return (
    <div className="min-h-screen bg-frame">
      <div className={cn('mx-auto flex min-h-screen max-w-[90rem] flex-col', isCandidate && 'max-md:pb-18')}>
        <div className="dark text-text">
          <PublicHeader />
          {title && (
            <div className="flex flex-wrap items-end justify-between gap-x-8 px-4.5 pb-5 pt-3 md:px-7 md:pb-7.5 md:pt-5.5 lg:px-11">
              <h1
                className={cn(
                  'font-extrabold tracking-[-0.04em]',
                  isHome
                    ? 'text-[clamp(2.25rem,11vw,2.75rem)]/none md:text-[4.25rem]/none lg:text-[5.75rem]/none'
                    : 'text-[2.25rem]/tight md:text-[3.125rem]/tight lg:text-[4rem]/tight',
                )}
              >
                {title}
              </h1>
              {description && <p className="text-text-muted md:pb-2 md:text-lg">{description}</p>}
            </div>
          )}
        </div>

        <main
          className={cn(
            'mx-1.5 mb-1.5 flex-1 rounded-[10px] bg-bg text-text md:mx-4 md:mb-4',
            isHome ? 'overflow-hidden' : 'sheet-padding py-6 md:py-8',
          )}
        >
          {children}
        </main>

        {!isCandidate && (
          <div className="dark text-text">
            {belowSheet}
            <PublicFooter />
          </div>
        )}
      </div>
      {isCandidate && <CandidateTabBar />}
    </div>
  );
}
