import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: ReactNode;
}

/* Hidden native checkbox for accessibility. The icon is inside the box, not a sibling, hence
   peer-checked:[&_svg]:opacity-100. */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, className, disabled, ...rest },
  ref,
) {
  return (
    <label
      className={cn(
        'inline-flex select-none items-start gap-3',
        disabled ? 'cursor-not-allowed' : 'cursor-pointer',
        className,
      )}
    >
      <span className="relative mt-px inline-flex">
        <input ref={ref} type="checkbox" className="peer sr-only" disabled={disabled} {...rest} />
        <span className="flex h-5.5 w-5.5 items-center justify-center rounded-sm border-[1.5px] border-field bg-bg text-highlight-fg transition-colors peer-aria-invalid:border-danger peer-checked:border-highlight peer-checked:bg-highlight peer-checked:[&_svg]:opacity-100 peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-bg peer-disabled:cursor-not-allowed peer-disabled:opacity-50">
          <svg className="opacity-0 transition-opacity" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </span>
      </span>
      {label != null && (
        <span className={cn('text-base', disabled ? 'text-text-disabled' : 'text-text')}>{label}</span>
      )}
    </label>
  );
});
