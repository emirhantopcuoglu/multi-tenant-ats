import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { InfoPopover, Skeleton, Status } from '@/components/ui';
import { cn } from '@/lib/cn';
import { responseBadgeStateTone } from '@/lib/statusColors';
import type { ResponseBadgeState } from '@/types/enums';
import type { ResponseRate } from '@/types/dashboard';
import { OverviewSection } from './OverviewSection';
import { useResponseRate } from './useResponseRate';

const BAR_COLORS: Record<ResponseBadgeState, string> = {
  NotEnoughApplications: 'bg-highlight',
  BelowTarget: 'bg-warning',
  Earned: 'bg-highlight',
};

/* Only the company sees these figures; candidates see whether the badge is there. */
export function ResponseRateSection() {
  const { t } = useTranslation();
  const { data: rate, isLoading } = useResponseRate();

  if (!rate) {
    return (
      <OverviewSection title={t('overview.responseRate.title')}>
        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : (
          <p className="text-text-muted">{t('overview.responseRate.loadError')}</p>
        )}
      </OverviewSection>
    );
  }

  return (
    <OverviewSection
      title={<ResponseRateTitle rate={rate} />}
      aside={
        <Status tone={responseBadgeStateTone[rate.state]}>{t(`overview.responseRate.state.${rate.state}`)}</Status>
      }
    >
      <div className="space-y-2.5">
        <ResponseRateBar rate={rate} />
        <p className="text-text-muted">
          <ResponseRateText rate={rate} />
        </p>
      </div>
    </OverviewSection>
  );
}

/* "%75" in Turkish, "75%" in English. */
function formatPercent(language: string, value: number): string {
  return new Intl.NumberFormat(language, { style: 'percent' }).format(value / 100);
}

function ResponseRateTitle({ rate }: { rate: ResponseRate }) {
  const { t, i18n } = useTranslation();
  const isJudged = rate.state !== 'NotEnoughApplications' && rate.ratePercent !== null;

  return (
    <>
      <span>
        {t('overview.responseRate.title')} {isJudged && formatPercent(i18n.language, rate.ratePercent ?? 0)}
      </span>
      <InfoPopover label={t('overview.responseRate.about')} className="text-text-muted">
        {t('overview.responseRate.explanation', { months: rate.windowMonths, days: rate.countedAfterDays })}
      </InfoPopover>
    </>
  );
}

function ResponseRateText({ rate }: { rate: ResponseRate }) {
  const { t, i18n } = useTranslation();
  const required = formatPercent(i18n.language, rate.requiredPercent);

  switch (rate.state) {
    case 'NotEnoughApplications':
      return rate.countedApplications === 0
        ? t('overview.responseRate.nothingCounted', { minimum: rate.minimumApplications })
        : t('overview.responseRate.counted', {
            counted: rate.countedApplications,
            minimum: rate.minimumApplications,
          });
    case 'BelowTarget':
      return t('overview.responseRate.belowTarget', { required, count: answersToTarget(rate) });
    case 'Earned':
      return t('overview.responseRate.earned', {
        answered: rate.answeredApplications,
        counted: rate.countedApplications,
        required,
        badge: t('responseBadge.label'),
      });
  }
}

/* How many of the counted applications still need an answer for the badge. */
function answersToTarget({ requiredPercent, countedApplications, answeredApplications }: ResponseRate): number {
  return Math.ceil((requiredPercent * countedApplications) / 100) - answeredApplications;
}

/* Until enough applications count, the bar shows how many there are; then it shows the rate. */
function ResponseRateBar({ rate }: { rate: ResponseRate }) {
  const { t } = useTranslation();

  if (rate.state === 'NotEnoughApplications') {
    if (rate.countedApplications === 0) return null;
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
      label={t('overview.responseRate.title')}
      value={rate.ratePercent ?? 0}
      max={100}
      targetPercent={rate.requiredPercent}
      color={BAR_COLORS[rate.state]}
    />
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
      className="relative h-3 rounded-xs bg-divider"
    >
      <div
        className={cn('h-full rounded-xs transition-[width] duration-1000 ease-out motion-reduce:transition-none', color)}
        style={{ width: `${shownPercent}%` }}
      />
      {targetPercent !== undefined && (
        <span
          aria-hidden="true"
          className="absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-text"
          style={{ left: `${targetPercent}%` }}
        />
      )}
    </div>
  );
}
