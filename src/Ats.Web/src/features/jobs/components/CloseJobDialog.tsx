import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Modal, Select } from '@/components/ui';
import { MANUAL_JOB_CLOSE_REASONS, type ManualJobCloseReason } from '@/types/enums';

interface CloseJobDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (reason: ManualJobCloseReason) => void;
  submitting: boolean;
}

/* No reason is preselected, so a hurried click can't record the wrong one. */
export function CloseJobDialog({ open, onOpenChange, onConfirm, submitting }: CloseJobDialogProps) {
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
      description={t('jobs.closeDialog.description')}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" onClick={handleConfirm} disabled={submitting}>
            {t('jobs.closeDialog.confirm')}
          </Button>
        </>
      }
    >
      <div className="space-y-1.5">
        <label htmlFor="close-job-reason" className="block text-sm font-medium text-text">
          {t('jobs.closeDialog.reasonLabel')}
        </label>
        <Select
          id="close-job-reason"
          value={reason}
          invalid={error}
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
        {error && <p className="text-xs text-danger">{t('jobs.closeDialog.reasonRequired')}</p>}
      </div>
    </Modal>
  );
}
