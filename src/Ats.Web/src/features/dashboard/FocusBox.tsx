import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface FocusBoxProps {
  kicker?: ReactNode;
  title?: ReactNode;
  /* A time of day is short, so it can be bigger. */
  hasLargeTitle?: boolean;
  /* Lilac is for something to act on. */
  isHighlighted?: boolean;
  action?: ReactNode;
  children?: ReactNode;
}

/* The widest box of the overview. */
export function FocusBox({
  kicker,
  title,
  hasLargeTitle = false,
  isHighlighted = false,
  action,
  children,
}: FocusBoxProps) {
  return (
    <section
      className={cn(
        'sheet-padding flex min-w-0 flex-col justify-between gap-4 py-4 md:py-6 xl:min-h-49',
        isHighlighted ? 'bg-highlight text-highlight-fg' : 'bg-accent-subtle',
      )}
    >
      {kicker && <p className="wrap-break-word">{kicker}</p>}
      <div
        className={cn('flex flex-wrap items-end justify-between gap-x-5 gap-y-3.5', hasLargeTitle && 'md:flex-nowrap')}
      >
        <div className={hasLargeTitle ? undefined : 'min-w-0'}>
          {title && (
            <h2
              className={cn(
                'font-extrabold',
                hasLargeTitle
                  ? 'mb-1.5 whitespace-nowrap text-6xl/none tracking-[-0.045em] md:text-[4rem]/none'
                  : 'mb-1 wrap-break-word text-[2rem]/tight tracking-[-0.035em] md:text-[2.25rem]/tight',
              )}
            >
              {title}
            </h2>
          )}
          {children}
        </div>
        {action}
      </div>
    </section>
  );
}
