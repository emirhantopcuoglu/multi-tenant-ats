import type { ReactNode } from 'react';
import type { EntrySummary } from '../../resumeFormat';

/* One job, school or certificate. The dates go under the text until there is room beside it. */
export function EntryRow({ summary, menu }: { summary: EntrySummary; menu?: ReactNode }) {
  return (
    <li className="flex items-center gap-1 border-t border-border py-3.5 last:pb-0">
      <div className="min-w-0 flex-1 items-center justify-between gap-5 lg:flex">
        <div className="min-w-0">
          <p className="wrap-break-word font-bold">{summary.title}</p>
          <p className="wrap-break-word text-text-muted">{summary.subtitle}</p>
        </div>
        <p className="shrink-0 text-text-muted">{summary.meta}</p>
      </div>
      {menu}
    </li>
  );
}
