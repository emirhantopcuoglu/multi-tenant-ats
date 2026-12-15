import { forwardRef, useId, type TextareaHTMLAttributes } from 'react';
import { Textarea } from '@/components/ui';
import { COVER_LETTER_MAX_LENGTH } from '../coverLetter';

interface CoverLetterTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  /* Characters typed so far, for the counter. */
  length: number;
  error?: string;
}

/* The browser stops typing at the maximum; the minimum and the other rules are checked on submit. */
export const CoverLetterTextarea = forwardRef<HTMLTextAreaElement, CoverLetterTextareaProps>(
  function CoverLetterTextarea({ length, error, id, ...rest }, ref) {
    const generatedId = useId();
    const textareaId = id ?? generatedId;
    const errorId = `${textareaId}-error`;
    const countId = `${textareaId}-count`;

    return (
      <div className="space-y-1.5">
        <Textarea
          ref={ref}
          id={textareaId}
          rows={8}
          maxLength={COVER_LETTER_MAX_LENGTH}
          invalid={Boolean(error)}
          aria-describedby={error ? `${errorId} ${countId}` : countId}
          {...rest}
        />
        <div className="flex items-start justify-between gap-3 text-xs">
          {error && (
            <p id={errorId} className="text-danger">
              {error}
            </p>
          )}
          <p id={countId} className="ml-auto shrink-0 tabular-nums text-text-muted">
            {length} / {COVER_LETTER_MAX_LENGTH}
          </p>
        </div>
      </div>
    );
  },
);
