import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, FieldGroup, Modal } from '@/components/ui';
import { DEFAULT_INTERVIEW_DURATION, INTERVIEW_DURATION_OPTIONS } from '@/types/enums';
import type { RescheduleRequest } from '@/types/interview';
import { toLocalParts } from '../scheduleValidation';
import { DurationField, readSlot, SlotFields, type SlotErrors } from './SlotFields';

interface RescheduleModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scheduledAtUtc: string;
  durationMinutes: number;
  submitting: boolean;
  /* showConflict puts the message next to the time. */
  onConfirm: (body: RescheduleRequest, showConflict: (message: string) => void) => void;
}

const isPreset = (minutes: number): boolean =>
  (INTERVIEW_DURATION_OPTIONS as readonly number[]).includes(minutes);

export function RescheduleModal({
  open,
  onOpenChange,
  scheduledAtUtc,
  durationMinutes,
  submitting,
  onConfirm,
}: RescheduleModalProps) {
  const { t } = useTranslation();
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [duration, setDuration] = useState<number>(DEFAULT_INTERVIEW_DURATION);
  const [errors, setErrors] = useState<SlotErrors>({});

  // Re-seed only when the modal opens (during render), so a refetch doesn't reset the form mid-edit.
  // An old off-preset duration falls back to the default.
  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      const parts = toLocalParts(new Date(scheduledAtUtc));
      setDate(parts.date);
      setTime(parts.time);
      setDuration(isPreset(durationMinutes) ? durationMinutes : DEFAULT_INTERVIEW_DURATION);
      setErrors({});
    }
  }

  const handleConfirm = () => {
    const slot = readSlot(date, time, t);
    if ('errors' in slot) {
      setErrors(slot.errors);
      return;
    }
    onConfirm(
      { scheduledAtUtc: slot.scheduledAt.toISOString(), durationMinutes: duration },
      (message) => setErrors({ time: message }),
    );
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t('interviews.reschedule.title')}
      description={t('interviews.reschedule.description')}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleConfirm} disabled={submitting}>
            {t('interviews.reschedule.confirm')}
          </Button>
        </>
      }
    >
      <FieldGroup>
        <SlotFields
          date={date}
          time={time}
          errors={errors}
          onDateChange={(value) => {
            setDate(value);
            setErrors({});
          }}
          onTimeChange={(value) => {
            setTime(value);
            setErrors({});
          }}
        />
        <DurationField value={duration} onChange={setDuration} />
      </FieldGroup>
    </Modal>
  );
}
