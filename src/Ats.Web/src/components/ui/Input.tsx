import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { useControlClasses } from './controlClasses';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /* Pair with a message via aria-describedby. */
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { invalid = false, className, ...rest },
  ref,
) {
  const controlClasses = useControlClasses(invalid, 'py-0.5', 'h-11 px-3');

  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(controlClasses, className)}
      {...rest}
    />
  );
});
