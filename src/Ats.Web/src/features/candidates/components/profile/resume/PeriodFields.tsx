import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Checkbox, FieldRow } from '@/components/ui';
import type { PeriodValues } from '../../../resumeRules';
import { MonthYearPicker } from './MonthYearPicker';

/* Start and end, shared by the education and experience forms. Read through the form context, so both
   forms only need the same three field names. */
export function PeriodFields() {
  const { t } = useTranslation();
  const { control } = useFormContext<PeriodValues>();
  const isOngoing = useWatch({ control, name: 'isOngoing' });

  return (
    <FieldRow isStackedOnPhones>
      <Controller
        control={control}
        name="startedOn"
        render={({ field, fieldState }) => (
          <MonthYearPicker
            legend={t('candidateProfile.resume.start')}
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="endedOn"
        render={({ field, fieldState }) => (
          <MonthYearPicker
            legend={t('candidateProfile.resume.end')}
            value={field.value}
            onChange={field.onChange}
            error={isOngoing ? undefined : fieldState.error?.message}
            disabled={isOngoing}
          />
        )}
      />
    </FieldRow>
  );
}

/* "Still going on", which turns the end date off. */
export function OngoingField({ label }: { label: string }) {
  const { register, clearErrors } = useFormContext<PeriodValues>();

  return <Checkbox label={label} {...register('isOngoing', { onChange: () => clearErrors('endedOn') })} />;
}
