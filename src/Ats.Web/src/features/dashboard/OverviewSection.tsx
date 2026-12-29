import type { ReactNode } from 'react';

interface OverviewSectionProps {
  title: ReactNode;
  /* At the end of the title's line. */
  aside?: ReactNode;
  children: ReactNode;
}

export function OverviewSection({ title, aside, children }: OverviewSectionProps) {
  return (
    <section className="py-5.5 md:py-6.5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="flex items-center gap-1.5 text-xl font-bold tracking-tight">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
