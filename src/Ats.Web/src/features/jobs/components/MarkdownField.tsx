import { useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Field, Textarea, textLinkClasses } from '@/components/ui';
import { Markdown } from '@/components/Markdown';

interface MarkdownFieldProps {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  ref?: Ref<HTMLTextAreaElement>;
}

/* A textarea with a preview that renders like the public job page. */
export function MarkdownField({ label, placeholder, value, onChange, error, ref }: MarkdownFieldProps) {
  const { t } = useTranslation();
  const [isPreviewing, setIsPreviewing] = useState(false);

  return (
    <Field label={label} error={error}>
      {({ id, describedById, invalid }) => (
        <>
          {isPreviewing ? (
            <Markdown className="min-h-48 py-0.5 [&>:first-child]:mt-0">{value}</Markdown>
          ) : (
            <Textarea
              ref={ref}
              id={id}
              rows={8}
              value={value}
              onChange={(event) => onChange(event.target.value)}
              invalid={invalid}
              aria-describedby={describedById}
              placeholder={placeholder}
            />
          )}
          <p className="mt-1 flex flex-wrap items-baseline justify-between gap-x-4 text-sm text-text-muted">
            {t('jobForm.markdownHint')}
            {value.trim() && (
              <button type="button" className={textLinkClasses} onClick={() => setIsPreviewing(!isPreviewing)}>
                {t(isPreviewing ? 'jobForm.backToWriting' : 'jobForm.preview')}
              </button>
            )}
          </p>
        </>
      )}
    </Field>
  );
}
