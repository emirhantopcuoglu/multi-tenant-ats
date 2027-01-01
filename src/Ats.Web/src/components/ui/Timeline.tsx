import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Timeline({ children }: { children: ReactNode }) {
  return <ol className="@container">{children}</ol>;
}

interface TimelineItemProps {
  date: ReactNode;
  title: ReactNode;
  /* Where things stand now. */
  isCurrent?: boolean;
  children?: ReactNode;
}

/* Dates on the left, a line with a square for each event next to them. In a narrow list the time goes
   under the date; the column there fits a date with its year. */
export function TimelineItem({ date, title, isCurrent = false, children }: TimelineItemProps) {
  return (
    <li className="group grid grid-cols-[6.5rem_1fr] gap-x-4 @sm:grid-cols-[7.5rem_1fr] @sm:gap-x-5">
      <span className="pb-3.5 text-text-muted group-last:pb-0">{date}</span>
      <div className="relative min-w-0 border-l-2 border-border pb-5.5 pl-5.5 group-last:border-transparent group-last:pb-0">
        <span
          aria-hidden="true"
          className={cn(
            'absolute rounded-[3px]',
            isCurrent ? '-left-[9px] top-1 h-4 w-4 bg-highlight' : '-left-[7px] top-1.5 h-3 w-3 bg-field',
          )}
        />
        <p className="wrap-break-word font-bold text-text">{title}</p>
        {children && <div className="text-text-muted">{children}</div>}
      </div>
    </li>
  );
}
