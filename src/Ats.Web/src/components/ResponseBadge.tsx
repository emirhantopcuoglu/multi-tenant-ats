import { MessageCircleReply, Reply } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CompanyLogo, type CompanyLogoSize } from '@/components/CompanyLogo';
import { InfoPopover } from '@/components/ui';
import { cn } from '@/lib/cn';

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

/* For the company's own page: a slowly turning ring around the logo, sized for the xl logo. The
   chip next to the name says what it means. */
export function LogoWithResponseRing({ hasResponseBadge, ...logo }: Omit<LogoProps, 'size'>) {
  if (!hasResponseBadge) return <CompanyLogo size="xl" {...logo} />;

  return (
    <span aria-hidden="true" className="response-ring inline-flex shrink-0 rounded-[21px] p-[3px]">
      <span className="inline-flex rounded-[18px] bg-bg p-[2px]">
        <CompanyLogo size="xl" {...logo} />
      </span>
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

/* The badge's name with what it means behind the "i". */
export function ResponseBadgeChip() {
  const { t } = useTranslation();

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-success-bg py-0.5 pl-2.5 pr-1 text-xs font-medium text-success">
      <MessageCircleReply size={13} aria-hidden="true" />
      {t('responseBadge.label')}
      <InfoPopover label={t('responseBadge.about')}>{t('responseBadge.explanation')}</InfoPopover>
    </span>
  );
}
