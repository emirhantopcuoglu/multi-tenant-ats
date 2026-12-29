import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Field, FieldGroup, FieldRow, Modal, Select, Textarea, useToast } from '@/components/ui';
import { DEFAULT_INTERVIEW_DURATION, INTERVIEW_TYPES, type InterviewType } from '@/types/enums';
import { useInterviewErrors } from '../useInterviewErrors';
import { useScheduleInterview } from '../useInterviews';
import { InterviewerPicker } from './InterviewerPicker';
import { DurationField, readSlot, SlotFields, type SlotErrors } from './SlotFields';

interface ScheduleInterviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  applicationId: string;
  candidateName: string;
  jobTitle: string;
  onScheduled?: (id: string) => void;
}

/* Local date and time are sent as UTC. Interviewers are optional when scheduling. */
export function ScheduleInterviewModal({
  open,
  onOpenChange,
  applicationId,
  candidateName,
  jobTitle,
  onScheduled,
}: ScheduleInterviewModalProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { conflictMessage } = useInterviewErrors();
  const schedule = useScheduleInterview();

  const [type, setType] = useState<InterviewType>(INTERVIEW_TYPES[0]);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [durationMinutes, setDurationMinutes] = useState<number>(DEFAULT_INTERVIEW_DURATION);
  const [interviewerUserIds, setInterviewerUserIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<SlotErrors>({});

  // Reset when the modal opens. Done during render, not in an effect, so the old draft is never painted.
  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setType(INTERVIEW_TYPES[0]);
      setDate('');
      setTime('');
      setDurationMinutes(DEFAULT_INTERVIEW_DURATION);
      setInterviewerUserIds([]);
      setNotes('');
      setErrors({});
    }
  }

  const toggleInterviewer = (id: string) => {
    setInterviewerUserIds((current) =>
      current.includes(id) ? current.filter((existing) => existing !== id) : [...current, id],
    );
    setErrors({});
  };

  const handleSubmit = () => {
    const slot = readSlot(date, time, t);
    if ('errors' in slot) {
      setErrors(slot.errors);
      return;
    }

    schedule.mutate(
      {
        applicationId,
        type,
        scheduledAtUtc: slot.scheduledAt.toISOString(),
        durationMinutes,
        interviewerUserIds,
        notes: notes.trim() || undefined,
      },
      {
        onSuccess: (id) => {
          onOpenChange(false);
          toast({ title: t('interviews.toast.scheduled'), tone: 'success' });
          onScheduled?.(id);
        },
        onError: (error) => {
          const conflict = conflictMessage(error);
          if (conflict) setErrors({ time: conflict });
          else toast({ title: t('interviews.toast.error'), tone: 'danger' });
        },
      },
    );
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t('interviews.schedule')}
      description={`${candidateName}, ${jobTitle}`}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={schedule.isPending}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleSubmit} disabled={schedule.isPending}>
            {t('interviews.form.submit')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FieldGroup>
          <FieldRow>
            <Field label={t('interviews.form.type')}>
              {({ id }) => (
                <Select id={id} value={type} onChange={(event) => setType(event.target.value as InterviewType)}>
                  {INTERVIEW_TYPES.map((value) => (
                    <option key={value} value={value}>
                      {t(`interviewType.${value}`)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <DurationField value={durationMinutes} onChange={setDurationMinutes} />
          </FieldRow>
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
          <Field label={t('interviews.form.notes')}>
            {({ id }) => (
              <Textarea
                id={id}
                rows={2}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder={t('interviews.form.notesPlaceholder')}
              />
            )}
          </Field>
        </FieldGroup>

        <InterviewerPicker selectedIds={interviewerUserIds} onToggle={toggleInterviewer} />
      </div>
    </Modal>
  );
}
