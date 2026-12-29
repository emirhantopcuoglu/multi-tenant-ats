import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/* The group draws the lines, so the fields in it have no border of their own. */
const cellsClasses = 'grid gap-px *:rounded-none *:border-0';

/* Fields that belong together, in one box with a single line between them. */
export function FieldGroup({ children }: { children: ReactNode }) {
  return (
    <div className={cn(cellsClasses, 'overflow-hidden rounded-md border border-field bg-field')}>{children}</div>
  );
}

/* Two fields side by side in a group. */
export function FieldRow({ children }: { children: ReactNode }) {
  return <div className={cn(cellsClasses, 'grid-cols-2')}>{children}</div>;
}
