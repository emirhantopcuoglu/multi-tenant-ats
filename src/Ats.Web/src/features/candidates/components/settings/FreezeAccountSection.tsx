import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Modal, useToast } from '@/components/ui';
import { useFreezeCandidateAccount } from '../../useCandidateAccount';
import { SheetSection } from '@/components/layout/SheetSection';

/* Freezing can be undone, so a plain confirmation is enough. The route guard then shows the reactivate page. */
export function FreezeAccountSection() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const freeze = useFreezeCandidateAccount();
  const [isConfirming, setIsConfirming] = useState(false);

  const handleFreeze = () =>
    freeze.mutate(undefined, {
      onError: () =>
        toast({
          title: t('candidateSettings.freeze.failed'),
          description: t('authError.tryLater.candidate'),
          tone: 'danger',
        }),
    });

  return (
    <SheetSection
      title={t('candidateSettings.freeze.title')}
      description={t('candidateSettings.freeze.description')}
    >
      <Button variant="secondary" onClick={() => setIsConfirming(true)}>
        {t('candidateSettings.freeze.title')}
      </Button>

      <Modal
        open={isConfirming}
        onOpenChange={setIsConfirming}
        title={t('candidateSettings.freeze.dialogTitle')}
        description={t('candidateSettings.freeze.description')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsConfirming(false)} disabled={freeze.isPending}>
              {t('common.cancel')}
            </Button>
            <Button onClick={handleFreeze} disabled={freeze.isPending}>
              {t('candidateSettings.freeze.confirm')}
            </Button>
          </>
        }
      />
    </SheetSection>
  );
}
