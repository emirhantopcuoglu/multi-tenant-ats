import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileText } from 'lucide-react';
import { Button, useToast } from '@/components/ui';
import { CvDropZone, CvFileInput } from '@/features/public/components/CvField';
import { formatDay } from '@/lib/formatDay';
import { cvErrorKeyFrom, CV_ERROR_KEYS, validateCvFile } from '@/features/public/cvFile';
import { getCandidateCvDownloadUrl, type CandidateCv } from '../candidateProfileApi';
import { useRemoveCandidateCv, useUploadCandidateCv } from '../useCandidateProfile';
import { ColumnSection } from '@/components/layout/ColumnSection';
import { RemoveDialog } from './profile/RemoveDialog';

/* Choosing a file uploads it right away; there's no form to submit. */
export function CandidateCvCard({ cv }: { cv: CandidateCv | null }) {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const upload = useUploadCandidateCv();
  const remove = useRemoveCandidateCv();

  const [error, setError] = useState<string | undefined>(undefined);
  const [isPreparingDownload, setIsPreparingDownload] = useState(false);

  const [isRemoving, setIsRemoving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
      onSettled: () => setIsRemoving(false),
    });
  };

  if (!cv) {
    return (
      <ColumnSection title={t('candidateSettings.cv.uploadTitle')}>
        <p className="mb-3 text-text-muted">{t('candidateSettings.cv.uploadHint')}</p>
        <CvDropZone
          label={t('candidateSettings.cv.dropLabel')}
          onSelect={select}
          error={error}
          disabled={upload.isPending}
        />
      </ColumnSection>
    );
  }

  return (
    <ColumnSection
      title={t('candidateSettings.cv.heading')}
      action={
        <>
          <Button variant="ghost" size="sm" onClick={() => setIsRemoving(true)} disabled={upload.isPending}>
            {t('common.remove')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={upload.isPending}
          >
            {t('public.apply.changeCv')}
          </Button>
        </>
      }
    >
      <CvFileInput ref={fileInputRef} onSelect={select} />
      <div className="flex items-center gap-3 rounded-md border border-accent bg-accent-subtle px-4 py-3.5 shadow-[inset_0_0_0_1px_var(--accent)]">
        <FileText size={20} aria-hidden="true" className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 font-bold wrap-anywhere">{cv.fileName}</p>
          <p className="text-text-muted">
            {t('candidateSettings.cv.uploadedOn', { date: formatDay(cv.uploadedAtUtc, i18n.language) })}
          </p>
        </div>
        <Button variant="secondary" size="sm" className="shrink-0" onClick={download} disabled={isPreparingDownload}>
          {t('candidateSettings.cv.download')}
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-2 font-semibold text-danger">
          {error}
        </p>
      )}

      <RemoveDialog
        open={isRemoving}
        title={t('candidateSettings.cv.removeTitle')}
        description={t('candidateSettings.cv.removeDescription')}
        confirmLabel={t('common.remove')}
        isRemoving={remove.isPending}
        onConfirm={removeCv}
        onClose={() => setIsRemoving(false)}
      />
    </ColumnSection>
  );
}
