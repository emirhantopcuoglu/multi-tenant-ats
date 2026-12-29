import { useTranslation } from 'react-i18next';
import { Button, Modal } from '@/components/ui';

interface RemoveDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  isRemoving: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function RemoveDialog({
  open,
  title,
  description,
  confirmLabel,
  isRemoving,
  onConfirm,
  onClose,
}: RemoveDialogProps) {
  const { t } = useTranslation();

  return (
    <Modal
      open={open}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isRemoving}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={isRemoving}>
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}
