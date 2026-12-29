import { createContext, useContext } from 'react';
import { cn } from '@/lib/cn';

/* True inside a Field, whose cell already draws the border and the error mark. */
export const FieldCellContext = createContext(false);

const FOCUS_CLASSES = 'focus-within:bg-accent-subtle focus-within:shadow-[inset_3px_0_var(--accent)]';

/* For a row of cells that share their lines, such as the job search. */
export const flushCellClasses = cn('h-full px-4 py-3 transition-colors md:px-4.5 lg:px-7 lg:py-3.5', FOCUS_CLASSES);

export function fieldCellClasses(invalid: boolean): string {
  return cn(
    'rounded-md border bg-bg px-4 py-2.5 transition-colors',
    invalid
      ? 'border-danger shadow-[inset_3px_0_var(--danger)]'
      : cn('border-field focus-within:border-accent', FOCUS_CLASSES),
  );
}

/* 16px text on purpose: iOS zooms into smaller inputs. */
const SHARED_CLASSES =
  'w-full text-base text-text outline-none placeholder:text-text-muted disabled:cursor-not-allowed disabled:text-text-disabled';

/* Input, Select and Textarea look the same: bare inside a Field, a box of their own elsewhere. */
export function useControlClasses(invalid: boolean, cellClasses: string, boxClasses: string): string {
  const isInFieldCell = useContext(FieldCellContext);
  if (isInFieldCell) return cn(SHARED_CLASSES, 'bg-transparent', cellClasses);

  return cn(
    SHARED_CLASSES,
    'rounded-md border bg-bg transition-shadow focus:ring-3 disabled:bg-divider',
    invalid ? 'border-danger focus:ring-danger-bg' : 'border-field focus:border-accent focus:ring-accent-subtle',
    boxClasses,
  );
}
