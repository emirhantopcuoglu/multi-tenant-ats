import { useId, type ReactNode } from 'react';

interface FieldRenderProps {
  id: string;
  /* For controls a <label> can't name, such as a menu button that also shows its value. */
  labelId: string;
  describedById: string | undefined;
  invalid: boolean;
}

/* The control is a render prop so callers can spread register() onto it while this component wires
   the label, error and aria attributes. */
export function Field({
  label,
  error,
  children,
}: {
  label: ReactNode;
  error?: string;
  children: (props: FieldRenderProps) => ReactNode;
}) {
  const id = useId();
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;

  return (
    <div className="space-y-1.5">
      <label id={labelId} htmlFor={id} className="block text-sm font-medium text-text">
        {label}
      </label>
      {children({ id, labelId, describedById: error ? errorId : undefined, invalid: Boolean(error) })}
      {error && (
        <p id={errorId} className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
