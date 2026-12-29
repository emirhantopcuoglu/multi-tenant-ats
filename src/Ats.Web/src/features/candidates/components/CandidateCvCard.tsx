import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileText } from 'lucide-react';
import { Button, useToast } from '@/components/ui';
import { CvDropZone } from '@/features/public/components/CvField';
import { cvErrorKeyFrom, CV_ERROR_KEYS, validateCvFile } from '@/features/public/cvFile';
import { getCandidateCvDownloadUrl, type CandidateCv } from '../candidateProfileApi';
import { useRemoveCandidateCv, useUploadCandidateCv } from '../useCandidateProfile';
import { ProfileSection } from './profile/ProfileSection';

/* Choosing a file uploads it right away; there's no form to submit. */
export function CandidateCvCard({ cv }: { cv: CandidateCv | null }) {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const upload = useUploadCandidateCv();
  const remove = useRemoveCandidateCv();

  const [error, setError] = useState<string | undefined>(undefined);
  const [isPreparingDownload, setIsPreparingDownload] = useState(false);

  const dateFormatter = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' });

  const select = (file: File) => {
    const code = validateCvFile(file);
    if (code) {
      setError(t(CV_ERROR_KEYS[code]));
      return;
    }
    setError(undefined);

    upload.mutate(file, {
      onSuccess: () => toast({ title: t('candidateSettings.cv.uploaded'), tone: 'success' }),
      onError: (failure) => setError(t(cvErrorKeyFrom(failure) ?? 'candidateSettings.cv.uploadError')),
    });
  };

  /* Fetched at click time: the link expires after five minutes. */
  const download = async () => {
    setIsPreparingDownload(true);
    try {
      const { url } = await getCandidateCvDownloadUrl();
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      toast({ title: t('candidateSettings.cv.downloadError'), tone: 'danger' });
    } finally {
      setIsPreparingDownload(false);
    }
  };

  const removeCv = () => {
    remove.mutate(undefined, {
      onSuccess: () => {
        setError(undefined);
        toast({ title: t('candidateSettings.cv.removed'), tone: 'success' });
      },
      onError: () => toast({ title: t('candidateSettings.cv.removeError'), tone: 'danger' }),
    });
  };

  return (
    <ProfileSection
      icon={FileText}
      title={t('candidateSettings.cv.heading')}
      description={t('candidateSettings.cv.description')}
    >
      {cv ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-text">{cv.fileName}</p>
              <p className="text-xs text-text-muted">
                {t('candidateSettings.cv.uploadedOn', {
                  date: dateFormatter.format(new Date(cv.uploadedAtUtc)),
                })}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={download}
                disabled={isPreparingDownload}
              >
                {t('candidateSettings.cv.download')}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={removeCv}
                disabled={remove.isPending || upload.isPending}
              >
                {t('common.remove')}
              </Button>
            </div>
          </div>

          <p className="text-xs text-text-muted">{t('candidateSettings.cv.replaceHint')}</p>
          <CvDropZone label={t('public.apply.uploadNewCv')} onSelect={select} error={error} disabled={upload.isPending} />
        </div>
      ) : (
        <CvDropZone label={t('public.apply.uploadCv')} onSelect={select} error={error} disabled={upload.isPending} />
      )}
    </ProfileSection>
  );
}
