import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface ProgressBannerProps {
  title: string;
  /* For a time of day, which is short. */
  hasLargeTitle?: boolean;
  /* A line above the title. */
  kicker?: string;
  children?: ReactNode;
  action?: ReactNode;
  /* Lilac is for something to act on, or good news. */
  isHighlighted?: boolean;
}

/* Across the top of the sheet: the one thing to know right now. */
export function ProgressBanner({
  title,
  hasLargeTitle = false,
  kicker,
  children,
  action,
  isHighlighted = false,
}: ProgressBannerProps) {
  const titleSize = kicker ? 'my-1 text-[2.125rem]/tight' : 'mb-1 text-[1.625rem]/tight md:text-[1.75rem]/tight';

  return (
    <section
      className={cn(
        'sheet-padding flex flex-wrap items-center justify-between gap-x-6 gap-y-4 py-5 md:py-6.5',
        isHighlighted ? 'bg-highlight text-highlight-fg' : 'bg-accent-subtle',
      )}
    >
      <div className="min-w-0">
        {kicker && <p className="wrap-break-word">{kicker}</p>}
        <h2
          className={cn(
            'wrap-break-word font-extrabold tracking-[-0.035em]',
            hasLargeTitle ? 'my-1.5 text-6xl/none md:text-[4rem]/none' : titleSize,
          )}
        >
          {title}
        </h2>
        {children && <p className="wrap-break-word">{children}</p>}
      </div>
      {action}
    </section>
  );
}
