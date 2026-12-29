import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button, Modal, useToast } from '@/components/ui';
import { endRoomForEveryone } from '../interviewRoomApi';

interface EndForEveryoneDialogProps {
  roomToken: string;
  open: boolean;
  onOpenChange(open: boolean): void;
}

/* Asks first: ending sends everyone out and the room doesn't open again. */
export function EndForEveryoneDialog({ roomToken, open, onOpenChange }: EndForEveryoneDialogProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const end = useMutation({
    mutationFn: () => endRoomForEveryone(roomToken),
    onSuccess: () => onOpenChange(false),
    onError: () => toast({ title: t('interviewRoom.call.endDialog.failed'), tone: 'danger' }),
  });

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t('interviewRoom.call.endDialog.title')}
      description={t('interviewRoom.call.endDialog.description')}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={end.isPending}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" onClick={() => end.mutate()} disabled={end.isPending}>
            {t('interviewRoom.call.endDialog.confirm')}
          </Button>
        </>
      }
    />
  );
}
