import { useTranslation } from 'react-i18next';
import { CompanyLogo } from '@/components/CompanyLogo';
import { ResponseBadge } from '@/components/ResponseBadge';
import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import type { PublicCompanyProfile } from '../publicCompanyApi';
import { titleClasses } from './titleClasses';

const rowClasses = 'flex items-center gap-4 md:gap-5.5';

/* Stands on the dark frame, above the sheet. */
export function CompanyHeading({ company }: { company: PublicCompanyProfile }) {
  const { t } = useTranslation();
  const facts = [company.sector && t(`companySector.${company.sector}`), company.location].filter(Boolean);

  return (
    <div className={rowClasses}>
      <CompanyLogo name={company.companyName} slug={company.slug} logoId={company.logoId} size="2xl" isOnFrame />
      <div className="min-w-0">
        <h1 className={cn(titleClasses, 'wrap-break-word')}>{company.companyName}</h1>
        {facts.length > 0 && <p className="mt-1 text-text-muted md:text-lg">{facts.join(', ')}</p>}
        {company.hasResponseBadge && <ResponseBadge className="mt-2" />}
      </div>
    </div>
  );
}

export function CompanyHeadingSkeleton() {
  return (
    <div className={rowClasses}>
      <Skeleton className="h-23 w-23 shrink-0" />
      <div className="min-w-0 flex-1">
        <Skeleton className="h-11 w-3/5 lg:h-16" />
        <Skeleton className="mt-2 h-5 w-2/5" />
      </div>
    </div>
  );
}
