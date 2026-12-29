import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/* Presentational only; drag and drop lives in the applications board. */

/* The columns share the width and scroll sideways once they don't fit; on phones one at a time. */
export function KanbanBoard({ children }: { children: ReactNode }) {
  return (
    <div className="grid snap-x snap-mandatory auto-cols-[82%] grid-flow-col overflow-x-auto md:min-h-110 md:snap-none md:auto-cols-[minmax(11rem,1fr)]">
      {children}
    </div>
  );
}

interface KanbanColumnProps {
  title: ReactNode;
  count: string;
  children: ReactNode;
}

export function KanbanColumn({ title, count, children }: KanbanColumnProps) {
  return (
    <div className="h-full px-3.5 py-4.5">
      <div className="flex items-baseline justify-between gap-2 px-1 pb-3">
        <h2 className="min-w-0 wrap-break-word font-sans font-bold">{title}</h2>
        <span className="font-display text-[1.6rem]/none font-extrabold tabular-nums">{count}</span>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

export function KanbanCard({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'rounded-md border border-border bg-bg px-3.5 py-3 transition-colors hover:border-accent hover:bg-accent-subtle',
        className,
      )}
    >
      {children}
    </div>
  );
}
