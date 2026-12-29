import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageCircleReply } from 'lucide-react';
import { Status, Card, InfoPopover, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { responseBadgeStateTone } from '@/lib/statusColors';
import type { ResponseBadgeState } from '@/types/enums';
import type { ResponseRate } from '@/types/dashboard';
import { useResponseRate } from './useResponseRate';

const BAR_COLORS: Record<ResponseBadgeState, string> = {
  NotEnoughApplications: 'bg-accent',
  BelowTarget: 'bg-warning',
  Earned: 'bg-success',
};

/* Only the company sees these figures; candidates see whether the badge is there. */
export function ResponseRateCard() {
  const { t } = useTranslation();
  const query = useResponseRate();

  if (query.isLoading) {
    return (
      <Card>
        <Skeleton className="h-24 w-full" />
      </Card>
    );
  }

  if (!query.data) {
    return (
      <Card>
        <p className="text-sm text-text-muted">{t('overview.responseRate.loadError')}</p>
      </Card>
    );
  }

  return <ResponseRateContent rate={query.data} />;
}

function ResponseRateContent({ rate }: { rate: ResponseRate }) {
  return (
    <Card className="space-y-4">
      <ResponseRateHeader rate={rate} />
      <ResponseRateBar rate={rate} />
      <ResponseRateFooter rate={rate} />
    </Card>
  );
}

/* "%75" in Turkish, "75%" in English. */
function formatPercent(language: string, value: number): string {
  return new Intl.NumberFormat(language, { style: 'percent' }).format(value / 100);
}

function ResponseRateHeader({ rate }: { rate: ResponseRate }) {
  const { t, i18n } = useTranslation();

  return (
    <div className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
          rate.state === 'Earned'
            ? 'bg-success text-status-fg motion-safe:animate-[badge-pop_500ms_ease-out]'
            : 'bg-divider text-text-muted',
        )}
      >
        <MessageCircleReply size={20} />
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold text-text">{t('overview.responseRate.title')}</h2>
          <Status tone={responseBadgeStateTone[rate.state]}>{t(`overview.responseRate.state.${rate.state}`)}</Status>
        </div>
        <p className="text-sm text-text-muted">
          {t(`overview.responseRate.message.${rate.state}`, {
            required: formatPercent(i18n.language, rate.requiredPercent),
            minimum: rate.minimumApplications,
          })}
        </p>
      </div>
      <InfoPopover label={t('overview.responseRate.about')} className="text-text-muted">
        {t('overview.responseRate.explanation', { months: rate.windowMonths, days: rate.countedAfterDays })}
      </InfoPopover>
    </div>
  );
}

/* Until enough applications count, the bar shows how many there are; then it shows the rate. */
function ResponseRateBar({ rate }: { rate: ResponseRate }) {
  const { t } = useTranslation();

  if (rate.state === 'NotEnoughApplications') {
    return (
      <ProgressBar
        label={t('overview.responseRate.countLabel')}
        value={rate.countedApplications}
        max={rate.minimumApplications}
        color={BAR_COLORS[rate.state]}
      />
    );
  }

  return (
    <ProgressBar
      label={t('overview.responseRate.progressLabel')}
      value={rate.ratePercent ?? 0}
      max={100}
      targetPercent={rate.requiredPercent}
      color={BAR_COLORS[rate.state]}
    />
  );
}

function ResponseRateFooter({ rate }: { rate: ResponseRate }) {
  const { t, i18n } = useTranslation();
  const percent = (value: number) => formatPercent(i18n.language, value);

  if (rate.state === 'NotEnoughApplications') {
    return (
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs text-text-muted">
        <span>
          {t('overview.responseRate.applications', { counted: rate.countedApplications, minimum: rate.minimumApplications })}
        </span>
        {rate.ratePercent !== null && (
          <span>{t('overview.responseRate.rateSoFar', { rate: percent(rate.ratePercent) })}</span>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs text-text-muted">
      <span>
        {t('overview.responseRate.answered', { answered: rate.answeredApplications, counted: rate.countedApplications })}
      </span>
      <span>
        <span className="text-sm font-semibold text-text">{percent(rate.ratePercent ?? 0)}</span>
        {' · '}
        {t('overview.responseRate.target', { required: percent(rate.requiredPercent) })}
      </span>
    </div>
  );
}

interface ProgressBarProps {
  label: string;
  value: number;
  max: number;
  color: string;
  /* Where the line marking the target goes, as a percentage of the bar. */
  targetPercent?: number;
}

/* Fills from empty after the first paint, so the width change is what animates. */
function ProgressBar({ label, value, max, color, targetPercent }: ProgressBarProps) {
  const filledPercent = Math.min(100, (value / max) * 100);
  const [shownPercent, setShownPercent] = useState(0);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setShownPercent(filledPercent));
    return () => cancelAnimationFrame(frame);
  }, [filledPercent]);

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className="relative h-2.5 rounded-full bg-divider"
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-1000 ease-out motion-reduce:transition-none', color)}
        style={{ width: `${shownPercent}%` }}
      />
      {targetPercent !== undefined && (
        <span
          aria-hidden="true"
          className="absolute -bottom-1 -top-1 w-0.5 -translate-x-1/2 rounded-full bg-text"
          style={{ left: `${targetPercent}%` }}
        />
      )}
    </div>
  );
}
