import { forwardRef, useContext, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { FieldCellContext, useControlClasses } from './controlClasses';

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
}

/* Native <select> for accessibility and mobile pickers; appearance-none so our own chevron shows. */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { invalid = false, className, children, ...rest },
  ref,
) {
  const isInFieldCell = useContext(FieldCellContext);
  const controlClasses = useControlClasses(invalid, 'py-0.5 pr-6', 'h-11 pl-3 pr-9');

  return (
    <div className="relative">
      <select
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(controlClasses, 'cursor-pointer appearance-none truncate [&>option]:bg-elevated', className)}
        {...rest}
      >
        {children}
      </select>
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute top-1/2 -translate-y-1/2 text-text-muted',
          isInFieldCell ? 'right-0' : 'right-3',
        )}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </span>
    </div>
  );
});
