import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Field, FieldGroup, Modal, Select, Textarea } from '@/components/ui';
import {
  INTERVIEW_CANCELLATION_REASONS,
  type CancelInterviewRequest,
  type SelectableInterviewCancellationReason,
} from '@/types/interview';

interface CancelInterviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  submitting: boolean;
  onConfirm: (body: CancelInterviewRequest) => void;
}

const MAX_NOTE_LENGTH = 500;

/* The reason decides what the candidate's email says, so the form tells it. The note stays in the company. */
export function CancelInterviewModal({ open, onOpenChange, submitting, onConfirm }: CancelInterviewModalProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState<SelectableInterviewCancellationReason | ''>('');
  const [note, setNote] = useState('');
  const [hasError, setHasError] = useState(false);

  // Reset when the dialog opens. Done during render, not in an effect, so the old draft is never painted.
  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setReason('');
      setNote('');
      setHasError(false);
    }
  }

  const handleConfirm = () => {
    if (reason) onConfirm({ reason, note: note.trim() || undefined });
    else setHasError(true);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t('interviews.cancel.title')}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" onClick={handleConfirm} disabled={submitting}>
            {t('interviews.cancel.confirm')}
          </Button>
        </>
      }
    >
      <FieldGroup>
        <Field
          label={t('interviews.cancel.reason')}
          hint={reason ? t(`interviews.cancel.effect.${reason}`) : t('interviews.cancel.emailHint')}
          error={hasError ? t('interviews.cancel.reasonRequired') : undefined}
        >
          {({ id, describedById, invalid }) => (
            <Select
              id={id}
              aria-describedby={describedById}
              invalid={invalid}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value as SelectableInterviewCancellationReason);
                setHasError(false);
              }}
            >
              <option value="">{t('interviews.cancel.reasonPlaceholder')}</option>
              {INTERVIEW_CANCELLATION_REASONS.map((value) => (
                <option key={value} value={value}>
                  {t(`cancellationReason.${value}`)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t('interviews.cancel.note')}>
          {({ id }) => (
            <Textarea
              id={id}
              rows={2}
              maxLength={MAX_NOTE_LENGTH}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={t('interviews.cancel.notePlaceholder')}
            />
          )}
        </Field>
      </FieldGroup>
    </Modal>
  );
}
