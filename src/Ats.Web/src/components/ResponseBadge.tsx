import { MessageCircleReply, Reply } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CompanyLogo, type CompanyLogoSize } from '@/components/CompanyLogo';
import { Popover } from '@/components/ui';
import { cn, focusRing } from '@/lib/cn';

interface LogoProps {
  name: string;
  slug: string;
  logoId: string | null;
  size?: CompanyLogoSize;
  hasResponseBadge: boolean;
}

const MARK_SIZES: Record<CompanyLogoSize, { box: string; icon: number }> = {
  sm: { box: 'h-4 w-4', icon: 9 },
  md: { box: 'h-5 w-5', icon: 12 },
  lg: { box: 'h-6 w-6', icon: 13 },
  xl: { box: 'h-7 w-7', icon: 15 },
  '2xl': { box: 'h-8 w-8', icon: 17 },
};

/* For lists: a small mark on the logo's corner. The logo is hidden from screen readers, so the mark
   carries the name as hidden text, and as a title for the mouse. */
export function LogoWithResponseMark({ hasResponseBadge, size = 'md', ...logo }: LogoProps) {
  const { t } = useTranslation();
  if (!hasResponseBadge) return <CompanyLogo size={size} {...logo} />;

  return (
    <span className="relative inline-flex shrink-0 self-start" title={t('responseBadge.label')}>
      <CompanyLogo size={size} {...logo} />
      <span
        aria-hidden="true"
        className={cn(
          'absolute -bottom-1 -right-1 inline-flex items-center justify-center rounded-full bg-success text-status-fg ring-2 ring-card',
          MARK_SIZES[size].box,
        )}
      >
        <MessageCircleReply size={MARK_SIZES[size].icon} strokeWidth={2.5} />
      </span>
      <span className="sr-only">{t('responseBadge.label')}</span>
    </span>
  );
}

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
