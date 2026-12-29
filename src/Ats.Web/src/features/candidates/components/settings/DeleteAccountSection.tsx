import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Modal } from '@/components/ui';
import { DeleteAccountForm } from './DeleteAccountForm';
import { SheetSection } from '@/components/layout/SheetSection';

export function DeleteAccountSection() {
  const { t } = useTranslation();
  const [isConfirming, setIsConfirming] = useState(false);

  return (
    <SheetSection
      title={t('candidateSettings.delete.title')}
      description={t('candidateSettings.delete.description')}
    >
      <Button variant="dangerSecondary" onClick={() => setIsConfirming(true)}>
        {t('candidateSettings.delete.submit')}
      </Button>

      <Modal
        open={isConfirming}
        onOpenChange={setIsConfirming}
        title={t('candidateSettings.delete.dialogTitle')}
        description={t('candidateSettings.delete.dialogText')}
      >
        <DeleteAccountForm onCancel={() => setIsConfirming(false)} />
      </Modal>
    </SheetSection>
  );
}
