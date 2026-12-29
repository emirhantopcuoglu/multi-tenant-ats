import { useTranslation } from 'react-i18next';
import { Button, Modal, Notice } from '@/components/ui';

interface WithdrawApplicationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  submitting: boolean;
  jobTitle: string;
  companyName: string;
  hasPlannedInterview: boolean;
}

/* Names the job and says that re-applying stays allowed. A plain click is enough: nothing is destroyed. */
export function WithdrawApplicationDialog({
  open,
  onOpenChange,
  onConfirm,
  submitting,
  jobTitle,
  companyName,
  hasPlannedInterview,
}: WithdrawApplicationDialogProps) {
  const { t } = useTranslation();

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t('candidatePortal.withdraw.dialogTitle')}
      description={t('candidatePortal.withdraw.dialogDescription', { job: jobTitle, company: companyName })}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={submitting}>
            {t('candidatePortal.withdraw.dialogCancel')}
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={submitting}>
            {t('candidatePortal.withdraw.dialogConfirm')}
          </Button>
        </>
      }
    >
      <Notice tone="warning" title={t('candidatePortal.withdraw.irreversible')}>
        {hasPlannedInterview && t('candidatePortal.withdraw.interviewsCancelled')}{' '}
        {t('candidatePortal.tracking.withdrawnNote')}
      </Notice>
    </Modal>
  );
}
