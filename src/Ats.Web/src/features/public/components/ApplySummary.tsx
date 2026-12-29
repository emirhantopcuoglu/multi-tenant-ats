import { useTranslation } from 'react-i18next';
import { ResponseBadgeLabel } from '@/components/ResponseBadge';
import type { PublicJobDetail } from '@/types/job';
import type { PublicCompanyProfile } from '../publicCompanyApi';
import { JobFacts } from './JobFacts';

/* The job being applied to, next to the form. */
export function ApplySummary({ job, company }: { job: PublicJobDetail; company?: PublicCompanyProfile }) {
  const { t } = useTranslation();

  return (
    <div className="px-4 pt-5 md:px-4.5 md:py-6.5 lg:px-7">
      <p className="text-sm text-text-muted">{t('public.apply.applyingTo')}</p>
      <h2 className="wrap-break-word text-xl font-extrabold tracking-tight">{job.title}</h2>
      {company && <p className="mt-1 wrap-break-word">{company.companyName}</p>}
      <p className="text-text-muted">
        <JobFacts {...job} />
      </p>
      {company?.hasResponseBadge && <ResponseBadgeLabel className="mt-2.5" />}
    </div>
  );
}
