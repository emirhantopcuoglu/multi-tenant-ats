import { Reply } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Popover } from '@/components/ui';
import { cn, focusRing } from '@/lib/cn';

/* The badge as one line of text, for job lists. */
export function ResponseBadgeLabel({ className }: { className?: string }) {
  const { t } = useTranslation();

  return (
    <p className={cn('flex items-start gap-1.5 text-sm/snug font-bold text-accent', className)}>
      <Reply size={14} strokeWidth={2.5} aria-hidden="true" className="mt-0.5 shrink-0" />
      {t('responseBadge.label')}
    </p>
  );
}

/* The badge where a company introduces itself; tapping it says what it means. */
export function ResponseBadge({ className }: { className?: string }) {
  const { t } = useTranslation();

  return (
    <Popover
      trigger={
        <button
          type="button"
          className={cn('flex cursor-pointer items-start gap-1.5 rounded-sm text-left font-bold text-accent', focusRing, className)}
        >
          <Reply size={16} strokeWidth={2.5} aria-hidden="true" className="mt-1 shrink-0" />
          <span className="underline decoration-dotted decoration-1 underline-offset-4">{t('responseBadge.label')}</span>
        </button>
      }
    >
      <p>{t('responseBadge.explanation')}</p>
      <p className="mt-2 text-text-muted">{t('responseBadge.basis')}</p>
    </Popover>
  );
}
