import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button, useToast } from '@/components/ui';
import { downloadCandidateData } from '../../candidateAccountApi';
import { SheetSection } from '@/components/layout/SheetSection';

export function DownloadDataSection() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const download = useMutation({
    mutationFn: downloadCandidateData,
    onError: () =>
      toast({
        title: t('candidateSettings.download.failed'),
        description: t('authError.tryLater.candidate'),
        tone: 'danger',
      }),
  });

  return (
    <SheetSection
      title={t('candidateSettings.download.title')}
      description={t('candidateSettings.download.description')}
    >
      <Button variant="secondary" disabled={download.isPending} onClick={() => download.mutate()}>
        {t('candidateSettings.download.submit')}
      </Button>
    </SheetSection>
  );
}
