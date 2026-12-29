import type { ReactNode } from 'react';
import { useAuth } from '@/app/auth/auth-context';
import { cn } from '@/lib/cn';
import { CandidateTabBar } from './CandidateTabBar';
import { PublicFooter } from './PublicFooter';
import { PublicHeader } from './PublicHeader';
import { largeTitleClasses, titleClasses } from './titleClasses';

interface PublicLayoutProps {
  /* Shown on the frame, above the sheet. */
  title?: ReactNode;
  description?: ReactNode;
  hasLargeTitle?: boolean;
  /* Takes the place of the title, for more than one line of text. */
  heading?: ReactNode;
  /* The content reaches the sheet's edges and brings its own padding. */
  isFlush?: boolean;
  /* Shown on the frame, between the sheet and the footer. */
  belowSheet?: ReactNode;
  children: ReactNode;
}

/* A sheet in a dark frame. The frame is dark in both themes, so what sits on it uses the `.dark`
   tokens; only the sheet follows the chosen theme. */
export function PublicLayout({
  title,
  description,
  hasLargeTitle = false,
  heading,
  isFlush = false,
  belowSheet,
  children,
}: PublicLayoutProps) {
  const { user } = useAuth();
  const isCandidate = user?.kind === 'candidate';

  return (
    <div className="min-h-screen bg-frame">
      <div className={cn('mx-auto flex min-h-screen max-w-[90rem] flex-col', isCandidate && 'max-md:pb-18')}>
        <div className="dark text-text">
          <PublicHeader />
          {heading && <div className="px-4.5 pb-5 pt-2 md:px-7 md:pb-6.5 md:pt-3.5 lg:px-11">{heading}</div>}
          {title && (
            <div className="flex flex-wrap items-end justify-between gap-x-8 px-4.5 pb-5 pt-3 md:px-7 md:pb-7.5 md:pt-5.5 lg:px-11">
              <h1 className={hasLargeTitle ? largeTitleClasses : titleClasses}>{title}</h1>
              {description && <p className="text-text-muted md:pb-2 md:text-lg">{description}</p>}
            </div>
          )}
        </div>

        <main
          className={cn(
            'mx-1.5 mb-1.5 flex-1 rounded-[10px] bg-bg text-text md:mx-4 md:mb-4',
            isFlush ? 'overflow-hidden' : 'sheet-padding py-6 md:py-8',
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
