import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Field, Input } from '@/components/ui';

interface CandidateSearchFormProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
}

export function CandidateSearchForm({ value, onChange, onSubmit }: CandidateSearchFormProps) {
  const { t } = useTranslation();

  return (
    <form role="search" onSubmit={onSubmit} className="grid grid-cols-[1fr_auto] border-b border-border">
      {/* In line with the page heading. */}
      <div className="min-w-0 *:pl-(--sheet-padding)!">
        <Field label={t('candidateSearch.searchLabel')} isFlush>
          {({ id }) => (
            <Input
              id={id}
              type="search"
              autoFocus
              value={value}
              placeholder={t('candidateSearch.searchPlaceholder')}
              onChange={(event) => onChange(event.target.value)}
            />
          )}
        </Field>
      </div>
      <button
        type="submit"
        className="cursor-pointer bg-highlight px-5.5 text-lg font-bold text-highlight-fg outline-none transition hover:brightness-105 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-highlight-fg lg:px-11"
      >
        {t('candidateSearch.submit')}
      </button>
    </form>
  );
}
