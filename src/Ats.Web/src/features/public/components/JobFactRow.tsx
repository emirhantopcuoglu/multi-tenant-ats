import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';
import { placeLabel } from '@/lib/placeLabel';
import type { PublicJobDetail } from '@/types/job';
import { formatSalaryRange } from '../formatSalaryRange';

/* The 1px gaps over the border colour draw the lines, however many cells there are. */
export function JobFactRow({ job }: { job: PublicJobDetail }) {
  const { t, i18n } = useTranslation();
  const salary = formatSalaryRange(job, i18n.language);
  const facts = [
    { label: t('public.detail.location'), value: placeLabel(job.city, job.country, t) },
    { label: t('public.marketplace.filterWorkArrangement'), value: t(`workArrangement.${job.workArrangement}`) },
    { label: t('public.marketplace.filterType'), value: t(`employmentType.${job.employmentType}`) },
    { label: t('public.marketplace.filterLevel'), value: t(`experienceLevel.${job.experienceLevel}`) },
    ...(salary ? [{ label: t('public.detail.salary'), value: salary }] : []),
  ];

  return (
    <dl
      className={cn(
        'grid grid-cols-2 gap-px border-b border-border bg-border',
        salary ? 'md:grid-cols-5' : 'md:grid-cols-4',
      )}
    >
      {facts.map(({ label, value }) => (
        <div
          key={label}
          className="min-w-0 bg-bg px-4 py-3 last:odd:max-md:col-span-2 md:px-4.5 md:py-4.5 lg:px-7"
        >
          <dt className="text-sm text-text-muted">{label}</dt>
          <dd className="wrap-break-word font-bold md:text-[1.0625rem]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
