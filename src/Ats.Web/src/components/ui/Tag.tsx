import type { ReactNode } from 'react';

/* A plain fact, such as a skill or a job type. States use Status. */
export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-[5px] border border-border px-2.5 py-0.5 text-sm text-text">
      {children}
    </span>
  );
}
