import type { ReactNode } from 'react';

/* The resume on the left and personal details on the right, one under the other on phones. */
export function ProfileColumns({ side, children }: { side: ReactNode; children: ReactNode }) {
  return (
    <div className="md:grid md:grid-cols-[1.3fr_1fr] lg:grid-cols-[1.75fr_1fr]">
      <div className="sheet-padding min-w-0 py-5 md:py-6.5">{children}</div>
      <div className="sheet-padding min-w-0 border-border py-5 max-md:border-t md:border-l md:py-6.5">{side}</div>
    </div>
  );
}
