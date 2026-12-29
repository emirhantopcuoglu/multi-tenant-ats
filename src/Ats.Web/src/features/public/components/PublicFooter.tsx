import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cn, focusRing } from '@/lib/cn';

interface FooterLinksProps {
  heading: string;
  links: { to: string; label: string }[];
}

function FooterLinks({ heading, links }: FooterLinksProps) {
  return (
    <nav aria-label={heading}>
      <h2 className="font-sans font-bold text-text">{heading}</h2>
      <ul className="mt-1.5 space-y-1.5">
        {links.map(({ to, label }) => (
          <li key={to}>
            <Link to={to} className={cn('rounded-sm hover:text-text', focusRing)}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function PublicFooter() {
  const { t } = useTranslation();

  return (
    <footer className="grid grid-cols-2 gap-x-6 gap-y-7 px-4.5 pb-9 pt-7 text-text-muted md:grid-cols-[2fr_1fr_1fr] md:gap-10 md:px-7 md:pb-12 md:pt-9 lg:px-11">
      <div className="max-md:col-span-2">
        <p className="font-display text-[1.625rem] font-black tracking-tight text-text">{t('common.appName')}</p>
        <p className="mt-1.5 font-bold text-text">{t('public.footer.promise')}</p>
        <p className="mt-1.5 max-w-[42ch]">{t('public.footer.tagline')}</p>
      </div>
      <FooterLinks
        heading={t('public.footer.candidatesHeading')}
        links={[
          { to: '/', label: t('public.footer.browseJobs') },
          { to: '/candidate/login', label: t('public.marketplace.seekerSignIn') },
          { to: '/candidate/register', label: t('public.marketplace.seekerRegister') },
        ]}
      />
      <FooterLinks
        heading={t('public.footer.companiesHeading')}
        links={[
          { to: '/login', label: t('public.marketplace.hireSignIn') },
          { to: '/register', label: t('public.marketplace.hireRegister') },
        ]}
      />
    </footer>
  );
}
