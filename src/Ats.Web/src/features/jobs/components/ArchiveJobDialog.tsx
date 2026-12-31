import { useTranslation } from 'react-i18next';
import { Button, Modal, Notice } from '@/components/ui';
import type { JobListItem } from '@/types/job';

interface ArchiveJobDialogProps {
  /* The job to archive; null keeps the dialog closed. */
  job: JobListItem | null;
  onClose: () => void;
  onConfirm: () => void;
  submitting: boolean;
}

export function ArchiveJobDialog({ job, onClose, onConfirm, submitting }: ArchiveJobDialogProps) {
  const { t } = useTranslation();
  const applicationCount = job?.applicationCount ?? 0;
  const consequences = [
    job?.status === 'Published' && t('jobs.closeDialog.description'),
    applicationCount > 0 && t('jobs.closeDialog.keptApplications', { count: applicationCount }),
  ].filter(Boolean);

  return (
    <Modal
      open={job !== null}
      onOpenChange={(open) => !open && onClose()}
      title={t('jobs.archiveDialog.title')}
      description={job?.title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={submitting}>
            {t('jobs.archiveDialog.confirm')}
          </Button>
        </>
      }
    >
      <Notice tone="warning" title={t('jobs.archiveDialog.irreversible')}>
        {consequences.join(' ')}
      </Notice>
    </Modal>
  );
}
