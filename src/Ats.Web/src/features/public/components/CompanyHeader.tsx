import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Building2, CalendarDays, Globe, MapPin, Users, type LucideIcon } from 'lucide-react';
import { LogoWithResponseRing, ResponseBadgeChip } from '@/components/ResponseBadge';
import { SOCIAL_LINK_FIELDS, SOCIAL_PLATFORMS } from '@/lib/socialLinks';
import type { PublicCompanyProfile } from '../publicCompanyApi';

/* Each line shows only what the company filled in, and disappears when nothing is. */
export function CompanyHeader({ company }: { company: PublicCompanyProfile }) {
  return (
    <header className="space-y-4">
      <div className="flex items-start gap-4 sm:items-center">
        <LogoWithResponseRing
          name={company.companyName}
          slug={company.slug}
          logoId={company.logoId}
          hasResponseBadge={company.hasResponseBadge}
        />
        <div className="min-w-0 space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">{company.companyName}</h1>
          {company.hasResponseBadge && <ResponseBadgeChip />}
          <CompanyFacts company={company} />
        </div>
      </div>
      <CompanyLinks company={company} />
      {company.description && (
        <p className="max-w-2xl whitespace-pre-line text-sm leading-relaxed text-text-muted">
          {company.description}
        </p>
      )}
    </header>
  );
}

function CompanyFacts({ company }: { company: PublicCompanyProfile }) {
  const { t } = useTranslation();
  const facts: { icon: LucideIcon; text: string }[] = [];
  if (company.sector) facts.push({ icon: Building2, text: t(`companySector.${company.sector}`) });
  if (company.employeeCount) facts.push({ icon: Users, text: t(`employeeCountRange.${company.employeeCount}`) });
  if (company.foundedYear) facts.push({ icon: CalendarDays, text: t('public.careers.founded', { year: company.foundedYear }) });
  if (company.location) facts.push({ icon: MapPin, text: company.location });
  if (facts.length === 0) return null;

  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-text-muted">
      {facts.map(({ icon: Icon, text }) => (
        <li key={text} className="inline-flex items-center gap-1.5">
          <Icon size={15} aria-hidden="true" className="shrink-0" />
          {text}
        </li>
      ))}
    </ul>
  );
}

function CompanyLinks({ company }: { company: PublicCompanyProfile }) {
  const { t } = useTranslation();
  const socialLinks = SOCIAL_LINK_FIELDS.flatMap((field) => {
    const url = company[field];
    return url ? [{ url, name: SOCIAL_PLATFORMS[field].name }] : [];
  });
  if (!company.website && socialLinks.length === 0) return null;

  return (
    <ul className="flex flex-wrap gap-2" aria-label={t('public.careers.links')}>
      {company.website && (
        <LinkChip href={company.website}>
          <Globe size={14} aria-hidden="true" />
          {displayHost(company.website)}
        </LinkChip>
      )}
      {socialLinks.map(({ url, name }) => (
        <LinkChip key={name} href={url}>
          {name}
          <ArrowUpRight size={14} aria-hidden="true" />
        </LinkChip>
      ))}
    </ul>
  );
}

function LinkChip({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-sm text-text-muted transition-colors hover:border-accent hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        {children}
      </a>
    </li>
  );
}

/* acme.com rather than https://www.acme.com/; the server already checked that it parses. */
function displayHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
