import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/components/ui';
import type { PeriodValues } from '../../../resumeRules';
import { MonthYearPicker } from './MonthYearPicker';

/* Start, end and "still going on", shared by the education and experience forms. Read through the form
   context, so both forms only need the same three field names. */
export function PeriodFields({ ongoingLabel }: { ongoingLabel: string }) {
  const { t } = useTranslation();
  const { control, register, clearErrors } = useFormContext<PeriodValues>();
  const isOngoing = useWatch({ control, name: 'isOngoing' });

  return (
    <div className="space-y-3">
      <div className="grid gap-4 sm:grid-cols-2">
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
      </div>
      <Checkbox label={ongoingLabel} {...register('isOngoing', { onChange: () => clearErrors('endedOn') })} />
    </div>
  );
}
