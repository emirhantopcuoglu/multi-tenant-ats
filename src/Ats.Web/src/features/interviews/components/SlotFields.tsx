import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Field, FieldRow, Input, Select } from '@/components/ui';
import { INTERVIEW_DURATION_OPTIONS } from '@/types/enums';
import { isSlotTooSoon, MINIMUM_LEAD_MINUTES, toLocalParts, toScheduledAt } from '../scheduleValidation';

export interface SlotErrors {
  date?: string;
  time?: string;
}

/* The chosen moment, or what is wrong with it. */
export function readSlot(date: string, time: string, t: TFunction): { scheduledAt: Date } | { errors: SlotErrors } {
  const scheduledAt = toScheduledAt(date, time);
  if (!scheduledAt) {
    return {
      errors: {
        date: date ? undefined : t('interviews.form.dateRequired'),
        time: time ? undefined : t('interviews.form.timeRequired'),
      },
    };
  }
  if (isSlotTooSoon(scheduledAt)) {
    return { errors: { time: t('interviews.form.whenTooSoon', { count: MINIMUM_LEAD_MINUTES }) } };
  }
  return { scheduledAt };
}

interface SlotFieldsProps {
  date: string;
  time: string;
  errors: SlotErrors;
  onDateChange: (value: string) => void;
  onTimeChange: (value: string) => void;
}

export function SlotFields({ date, time, errors, onDateChange, onTimeChange }: SlotFieldsProps) {
  const { t } = useTranslation();

  return (
    <FieldRow>
      <Field label={t('interviews.form.date')} error={errors.date}>
        {({ id, describedById, invalid }) => (
          <Input
            id={id}
            type="date"
            min={toLocalParts(new Date()).date}
            aria-describedby={describedById}
            invalid={invalid}
            value={date}
            onChange={(event) => onDateChange(event.target.value)}
          />
        )}
      </Field>
      <Field label={t('interviews.form.time')} error={errors.time}>
        {({ id, describedById, invalid }) => (
          <Input
            id={id}
            type="time"
            aria-describedby={describedById}
            invalid={invalid}
            value={time}
            onChange={(event) => onTimeChange(event.target.value)}
          />
        )}
      </Field>
    </FieldRow>
  );
}

export function DurationField({ value, onChange }: { value: number; onChange: (minutes: number) => void }) {
  const { t } = useTranslation();

  return (
    <Field label={t('interviews.form.duration')}>
      {({ id }) => (
        <Select id={id} value={value} onChange={(event) => onChange(Number(event.target.value))}>
          {INTERVIEW_DURATION_OPTIONS.map((minutes) => (
            <option key={minutes} value={minutes}>
              {t('interviews.minutesShort', { count: minutes })}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}
