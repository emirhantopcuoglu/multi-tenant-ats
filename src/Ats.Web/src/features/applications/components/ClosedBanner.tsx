import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';
import type { ApplicationDetail } from '@/types/application';
import type { ApplicationStatus } from '@/types/enums';

interface ClosedBannerProps {
  status: Exclude<ApplicationStatus, 'Active'>;
  rejectionReason: ApplicationDetail['rejectionReason'];
}

/* Takes the place of the stages once the application is over. */
export function ClosedBanner({ status, rejectionReason }: ClosedBannerProps) {
  const { t } = useTranslation();
  const note =
    status === 'Rejected' && rejectionReason
      ? t('applicationDetail.closed.reason', { reason: rejectionReason })
      : t(`applicationDetail.closed.${status}.note`);

  return (
    <section
      className={cn(
        'sheet-padding border-b border-border py-4.5',
        status === 'Hired' ? 'bg-highlight text-highlight-fg' : 'bg-accent-subtle',
      )}
    >
      <h2 className="font-bold">{t(`applicationDetail.closed.${status}.title`)}</h2>
      <p className="whitespace-pre-line wrap-break-word">{note}</p>
    </section>
  );
}
