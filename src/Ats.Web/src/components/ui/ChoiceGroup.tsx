import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface ChoiceGroupProps<Value extends string | number> {
  legend: ReactNode;
  /* When a dialog title already asks the question. */
  isLegendHidden?: boolean;
  value: Value | null;
  onChange: (value: Value) => void;
  choices: { value: Value; label: string }[];
  error?: string;
  /* The columns, such as "grid-cols-5". */
  className: string;
}

/* A few short choices next to each other. Real radio inputs, so the arrow keys work. */
export function ChoiceGroup<Value extends string | number>({
  legend,
  isLegendHidden = false,
  value,
  onChange,
  choices,
  error,
  className,
}: ChoiceGroupProps<Value>) {
  const name = useId();
  const errorId = `${name}-error`;

  return (
    <fieldset aria-describedby={error ? errorId : undefined}>
      <legend className={isLegendHidden ? 'sr-only' : 'mb-2 font-semibold'}>{legend}</legend>
      <div
        className={cn(
          'grid gap-px overflow-hidden rounded-md border',
          error ? 'border-danger bg-danger' : 'border-field bg-field',
          className,
        )}
      >
        {choices.map((choice) => {
          const isChosen = choice.value === value;
          return (
            <label
              key={choice.value}
              className={cn(
                'flex min-h-12 cursor-pointer items-center justify-center px-1.5 text-center font-bold transition-colors',
                'has-focus-visible:shadow-[inset_0_0_0_3px_var(--accent)]',
                isChosen ? 'bg-highlight text-highlight-fg' : 'bg-bg hover:bg-accent-subtle',
              )}
            >
              <input
                type="radio"
                name={name}
                className="sr-only"
                checked={isChosen}
                onChange={() => onChange(choice.value)}
              />
              {choice.label}
            </label>
          );
        })}
      </div>
      {error && (
        <p id={errorId} className="mt-1.5 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
