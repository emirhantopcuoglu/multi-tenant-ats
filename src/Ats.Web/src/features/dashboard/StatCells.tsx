import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import type { DashboardStats } from '@/types/dashboard';

/* From here on the big size doesn't fit a third of a phone. */
const LONG_NUMBER = 1_000;

interface StatCellsProps {
  stats: DashboardStats | undefined;
  isLoading: boolean;
}

export function StatCells({ stats, isLoading }: StatCellsProps) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-3 divide-x divide-border">
      <StatCell
        to="/applications"
        label={t('overview.stats.newApplications')}
        value={stats?.newApplicationsThisWeek}
        isLoading={isLoading}
      />
      <StatCell
        to="/jobs?status=Published"
        label={t('overview.stats.openJobs')}
        value={stats?.openJobs}
        isLoading={isLoading}
      />
      <StatCell
        to="/applications?status=Active"
        label={t('overview.stats.activeCandidates')}
        value={stats?.activeCandidates}
        isLoading={isLoading}
      />
    </div>
  );
}

interface StatCellProps {
  to: string;
  label: string;
  /* Undefined when it could not be loaded. */
  value: number | undefined;
  isLoading: boolean;
}

function StatCell({ to, label, value, isLoading }: StatCellProps) {
  const { i18n } = useTranslation();

  return (
    <Link
      to={to}
      className="flex min-w-0 flex-col justify-between gap-2.5 px-4 py-4 outline-none transition-colors hover:bg-accent-subtle focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent md:px-7 md:py-6"
    >
      <span className="text-text-muted max-md:text-sm">{label}</span>
      {isLoading ? (
        <Skeleton className="h-10 w-14 md:h-16" />
      ) : (
        <span
          className={cn(
            'font-extrabold tracking-[-0.045em]',
            value !== undefined && value >= LONG_NUMBER
              ? 'text-[1.625rem]/none md:text-[2.5rem]/none'
              : 'text-[2.5rem]/none md:text-[4rem]/none',
            !value && 'text-text-muted',
          )}
        >
          {value === undefined ? '-' : new Intl.NumberFormat(i18n.language).format(value)}
        </span>
      )}
    </Link>
  );
}
