import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Modal, Select, Field } from '@/components/ui';
import { MANUAL_JOB_CLOSE_REASONS, type ManualJobCloseReason } from '@/types/enums';

interface CloseJobDialogProps {
  open: boolean;
  applicationCount: number;
  onOpenChange: (open: boolean) => void;
  onConfirm: (reason: ManualJobCloseReason) => void;
  submitting: boolean;
}

/* No reason is preselected, so a hurried click can't record the wrong one. */
export function CloseJobDialog({
  open,
  applicationCount,
  onOpenChange,
  onConfirm,
  submitting,
}: CloseJobDialogProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState<ManualJobCloseReason | ''>('');
  const [error, setError] = useState(false);

  // Reset when the dialog opens. Done during render, not in an effect, so the old choice is never painted.
  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setReason('');
      setError(false);
    }
  }

  const handleConfirm = () => {
    if (!reason) {
      setError(true);
      return;
    }
    onConfirm(reason);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t('jobs.closeDialog.title')}
      description={
        <>
          {t('jobs.closeDialog.description')}
          {applicationCount > 0 && ` ${t('jobs.closeDialog.keptApplications', { count: applicationCount })}`}
        </>
      }
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" onClick={handleConfirm} disabled={submitting}>
            {t('jobs.closeDialog.confirm')}
          </Button>
        </>
      }
    >
      <Field
        label={t('jobs.closeDialog.reasonLabel')}
        error={error ? t('jobs.closeDialog.reasonRequired') : undefined}
      >
        {({ id, describedById, invalid }) => (
          <Select
            id={id}
            value={reason}
            aria-describedby={describedById}
            invalid={invalid}
            onChange={(event) => {
              setReason(event.target.value as ManualJobCloseReason | '');
              if (error) setError(false);
            }}
          >
            <option value="" disabled>
              {t('jobs.closeDialog.reasonPlaceholder')}
            </option>
            {MANUAL_JOB_CLOSE_REASONS.map((value) => (
              <option key={value} value={value}>
                {t(`jobs.closeReason.${value}`)}
              </option>
            ))}
          </Select>
        )}
      </Field>
    </Modal>
  );
}
