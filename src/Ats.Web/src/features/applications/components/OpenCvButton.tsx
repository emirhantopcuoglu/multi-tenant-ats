import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, useToast } from '@/components/ui';
import { getCvDownloadUrl } from '../applicationsApi';

export function OpenCvButton({ applicationId }: { applicationId: string }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [isOpening, setIsOpening] = useState(false);

  const openCv = async () => {
    try {
      setIsOpening(true);
      const { url } = await getCvDownloadUrl(applicationId);
      window.open(url, '_blank', 'noopener');
    } catch {
      toast({ title: t('applicationDetail.cv.openError'), tone: 'danger' });
    } finally {
      setIsOpening(false);
    }
  };

  return (
    <Button variant="secondary" onClick={() => void openCv()} disabled={isOpening}>
      {t('applicationDetail.cv.open')}
    </Button>
  );
}
