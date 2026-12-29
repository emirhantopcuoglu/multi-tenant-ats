import type { ReactNode } from 'react';

/* Fields that belong together, in one box with a single line between them. */
export function FieldGroup({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-px overflow-hidden rounded-md border border-field bg-field *:rounded-none *:border-0">
      {children}
    </div>
  );
}
