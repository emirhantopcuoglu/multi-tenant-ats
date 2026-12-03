import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Field } from '@/components/ui';
import { ExpandableText } from '@/components/ExpandableText';
import { CoverLetterTextarea } from '@/features/candidates/components/CoverLetterTextarea';

export type CoverLetterSource = 'profile' | 'custom';

interface ApplyCoverLetterFieldProps {
  profileLetter: string | null;
  source: CoverLetterSource;
  onSourceChange: (source: CoverLetterSource) => void;
  registration: UseFormRegisterReturn<'coverLetter'>;
  length: number;
  error?: string;
}

/* Like the CV field: the profile's letter is picked by default, and the candidate can write one for this job. */
export function ApplyCoverLetterField({
  profileLetter,
  source,
  onSourceChange,
  registration,
  length,
  error,
}: ApplyCoverLetterFieldProps) {
  const { t } = useTranslation();

  if (!profileLetter) {
    return (
      <Field label={t('public.apply.coverLetter')}>
        {({ id }) => (
          <CoverLetterTextarea
            id={id}
            placeholder={t('public.apply.coverLetterPlaceholder')}
            length={length}
            error={error}
            {...registration}
          />
        )}
      </Field>
    );
  }

  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 block text-sm font-medium text-text">{t('public.apply.coverLetter')}</legend>

      <div className="rounded-lg border border-border bg-card px-3 py-2.5">
        <label className="flex cursor-pointer items-center gap-3">
          <input
            type="radio"
            name="coverLetterSource"
            checked={source === 'profile'}
            onChange={() => onSourceChange('profile')}
          />
          <span className="text-sm font-medium text-text">{t('public.apply.coverLetterUseProfile')}</span>
        </label>
        {source === 'profile' && (
          <div className="mt-2 pl-7">
            <ExpandableText text={profileLetter} lines={3} className="text-text-muted" />
          </div>
        )}
      </div>

      <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5">
        <input
          type="radio"
          name="coverLetterSource"
          checked={source === 'custom'}
          onChange={() => onSourceChange('custom')}
        />
        <span className="text-sm font-medium text-text">{t('public.apply.coverLetterWriteNew')}</span>
      </label>

      {source === 'custom' && (
        <CoverLetterTextarea
          aria-label={t('public.apply.coverLetterWriteNew')}
          placeholder={t('public.apply.coverLetterPlaceholder')}
          length={length}
          error={error}
          {...registration}
        />
      )}
    </fieldset>
  );
}
