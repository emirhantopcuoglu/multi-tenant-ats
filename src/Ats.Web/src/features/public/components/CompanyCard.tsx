import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CompanyLogo } from '@/components/CompanyLogo';
import { ResponseBadge } from '@/components/ResponseBadge';
import { cn, focusRing } from '@/lib/cn';
import type { PublicCompanyProfile } from '../publicCompanyApi';

/* The company in short, next to one of its jobs. Everything except the name is optional. */
export function CompanyCard({ company }: { company: PublicCompanyProfile }) {
  const { t } = useTranslation();

  return (
    <div className="px-4 py-5 md:px-4.5 md:py-6 lg:px-7">
      <div className="flex items-center gap-3.5">
        <CompanyLogo name={company.companyName} slug={company.slug} logoId={company.logoId} size="lg" />
        <div className="min-w-0">
          <p className="wrap-break-word font-bold">{company.companyName}</p>
          {company.location && <p className="text-text-muted">{company.location}</p>}
        </div>
      </div>
      {company.hasResponseBadge && <ResponseBadge className="mt-3 text-sm" />}
      {company.description && <p className="mt-3 line-clamp-3 whitespace-pre-line">{company.description}</p>}
      <Link
        to={`/${company.slug}`}
        className={cn(
          'mt-3 inline-block rounded-sm font-bold text-accent underline underline-offset-4 hover:decoration-2',
          focusRing,
        )}
      >
        {company.openJobCount > 0
          ? t('public.careers.openCount', { count: company.openJobCount })
          : t('public.detail.viewCompany')}
      </Link>
    </div>
  );
}
