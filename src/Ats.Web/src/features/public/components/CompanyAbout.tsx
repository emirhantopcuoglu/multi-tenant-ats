import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn, focusRing } from '@/lib/cn';
import { SOCIAL_LINK_FIELDS, SOCIAL_PLATFORMS } from '@/lib/socialLinks';
import type { PublicCompanyProfile } from '../publicCompanyApi';
import { BenefitList } from './BenefitList';

/* Each line shows only what the company filled in. */
export function CompanyAbout({ company }: { company: PublicCompanyProfile }) {
  const { t } = useTranslation();
  const socialLinks = SOCIAL_LINK_FIELDS.flatMap((field) => {
    const url = company[field];
    return url ? [{ url, name: SOCIAL_PLATFORMS[field].name }] : [];
  });

  return (
    <>
      <h2 className="text-xl font-extrabold tracking-tight">{t('public.careers.about')}</h2>
      {company.description && <p className="mt-2.5 whitespace-pre-line wrap-break-word">{company.description}</p>}
      <dl className="mt-4.5">
        {company.employeeCount && (
          <Fact label={t('public.careers.employees')}>{t(`employeeCountRange.${company.employeeCount}`)}</Fact>
        )}
        {company.foundedYear && <Fact label={t('public.careers.founded')}>{company.foundedYear}</Fact>}
        {company.website && (
          <Fact label={t('public.careers.website')}>
            <OutsideLink href={company.website}>{displayHost(company.website)}</OutsideLink>
          </Fact>
        )}
        {socialLinks.length > 0 && (
          <Fact label={t('public.careers.social')}>
            {socialLinks.map(({ url, name }) => (
              <OutsideLink key={name} href={url}>
                {name}
              </OutsideLink>
            ))}
          </Fact>
        )}
      </dl>
      <div className="mt-3 border-t border-border pt-6 empty:hidden">
        <BenefitList benefits={company.benefits} title={t('public.careers.benefits')} />
      </div>
    </>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-border py-3.5">
      <dt className="shrink-0 text-text-muted">{label}</dt>
      <dd className="flex min-w-0 flex-wrap justify-end gap-x-3.5 gap-y-1 font-bold">{children}</dd>
    </div>
  );
}

function OutsideLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn('min-w-0 rounded-sm wrap-anywhere text-accent underline underline-offset-4 hover:decoration-2', focusRing)}
    >
      {children}
    </a>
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
