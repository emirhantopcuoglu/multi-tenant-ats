import { forwardRef, type TextareaHTMLAttributes } from 'react';
import { Field, Textarea } from '@/components/ui';
import { cn } from '@/lib/cn';
import { COVER_LETTER_MAX_LENGTH } from '../coverLetter';

interface CoverLetterFieldProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> {
  label: string;
  /* Characters typed so far, for the counter. */
  length: number;
  error?: string;
}

/* The browser stops typing at the maximum; the minimum and the other rules are checked on submit. */
export const CoverLetterField = forwardRef<HTMLTextAreaElement, CoverLetterFieldProps>(function CoverLetterField(
  { label, length, error, ...rest },
  ref,
) {
  return (
    <Field label={label} error={error}>
      {({ id, describedById, invalid }) => (
        <>
          <Textarea
            ref={ref}
            id={id}
            rows={8}
            maxLength={COVER_LETTER_MAX_LENGTH}
            invalid={invalid}
            aria-describedby={cn(describedById, `${id}-count`)}
            {...rest}
          />
          <p id={`${id}-count`} className="text-right text-sm tabular-nums text-text-muted">
            {length} / {COVER_LETTER_MAX_LENGTH}
          </p>
        </>
      )}
    </Field>
  );
});
