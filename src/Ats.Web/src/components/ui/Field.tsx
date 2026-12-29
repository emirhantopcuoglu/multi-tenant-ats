import { useId, type ReactNode } from 'react';
import { FieldCellContext, fieldCellClasses, flushCellClasses } from './controlClasses';

interface FieldRenderProps {
  id: string;
  /* For controls a <label> can't name, such as a menu button that also shows its value. */
  labelId: string;
  describedById: string | undefined;
  invalid: boolean;
}

/* A bordered cell with the label inside. The control is a render prop so callers can spread register() onto it while this component wires
   the label, error and aria attributes. */
export function Field({
  label,
  error,
  isFlush = false,
  children,
}: {
  label: ReactNode;
  error?: string;
  /* No border of its own; the row around it draws the lines. */
  isFlush?: boolean;
  children: (props: FieldRenderProps) => ReactNode;
}) {
  const id = useId();
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;

  return (
    <div className={isFlush ? flushCellClasses : fieldCellClasses(Boolean(error))}>
      <label id={labelId} htmlFor={id} className="block text-sm font-semibold text-text">
        {label}
      </label>
      <FieldCellContext value={true}>
        {children({ id, labelId, describedById: error ? errorId : undefined, invalid: Boolean(error) })}
      </FieldCellContext>
      {error && (
        <p id={errorId} className="mt-1 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
