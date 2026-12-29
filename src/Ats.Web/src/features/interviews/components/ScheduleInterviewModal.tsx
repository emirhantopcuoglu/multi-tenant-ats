import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Field, FieldGroup, FieldRow, Input, Modal, Select, Textarea, useToast } from '@/components/ui';
import { toApiError } from '@/lib/problemDetails';
import {
  DEFAULT_INTERVIEW_DURATION,
  INTERVIEW_DURATION_OPTIONS,
  INTERVIEW_TYPES,
  type InterviewType,
} from '@/types/enums';
import { useScheduleInterview } from '../useInterviews';
import { MINIMUM_LEAD_MINUTES, isSlotTooSoon, toScheduledAt } from '../scheduleValidation';
import { InterviewerPicker } from './InterviewerPicker';

interface ScheduleInterviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  applicationId: string;
  candidateName: string;
  jobTitle: string;
  onScheduled?: (id: string) => void;
}

interface FormErrors {
  date?: string;
  time?: string;
}

/* Local date, so it doesn't slip a day near midnight. The future-time check covers past times today. */
function localDateInputValue(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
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
  const schedule = useScheduleInterview();

  const [type, setType] = useState<InterviewType>(INTERVIEW_TYPES[0]);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [durationMinutes, setDurationMinutes] = useState<number>(DEFAULT_INTERVIEW_DURATION);
  const [interviewerUserIds, setInterviewerUserIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});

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
    const nextErrors: FormErrors = {};
    if (!date) nextErrors.date = t('interviews.form.dateRequired');
    if (!time) nextErrors.time = t('interviews.form.timeRequired');

    const scheduledAt = toScheduledAt(date, time);
    if (scheduledAt && isSlotTooSoon(scheduledAt))
      nextErrors.time = t('interviews.form.whenTooSoon', { count: MINIMUM_LEAD_MINUTES });

    if (Object.keys(nextErrors).length > 0 || !scheduledAt) {
      setErrors(nextErrors);
      return;
    }

    schedule.mutate(
      {
        applicationId,
        type,
        scheduledAtUtc: scheduledAt.toISOString(),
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

  const conflictMessage = (error: unknown): string | null => {
    const { code } = toApiError(error);
    if (code === 'interview.interviewer_conflict') return t('interviews.conflict.interviewer');
    if (code === 'interview.candidate_conflict') return t('interviews.conflict.candidate');
    return null;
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
            <Field label={t('interviews.form.duration')}>
              {({ id }) => (
                <Select
                  id={id}
                  value={durationMinutes}
                  onChange={(event) => setDurationMinutes(Number(event.target.value))}
                >
                  {INTERVIEW_DURATION_OPTIONS.map((value) => (
                    <option key={value} value={value}>
                      {t('interviews.minutesShort', { count: value })}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </FieldRow>
          <FieldRow>
            <Field label={t('interviews.form.date')} error={errors.date}>
              {({ id, describedById, invalid }) => (
                <Input
                  id={id}
                  type="date"
                  min={localDateInputValue(new Date())}
                  aria-describedby={describedById}
                  invalid={invalid}
                  value={date}
                  onChange={(event) => {
                    setDate(event.target.value);
                    setErrors({});
                  }}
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
                  onChange={(event) => {
                    setTime(event.target.value);
                    setErrors({});
                  }}
                />
              )}
            </Field>
          </FieldRow>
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
