import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { buttonClasses } from '@/components/ui';

interface PitchColumnProps {
  heading: string;
  text: string;
  link: { to: string; label: string };
}

function PitchColumn({ heading, text, link }: PitchColumnProps) {
  return (
    <li className="flex flex-col items-start border-t-3 border-highlight py-4.5">
      <h3 className="text-2xl font-extrabold tracking-tight">{heading}</h3>
      <p className="mb-5.5 mt-1.5 text-lg text-text-muted">{text}</p>
      <Link to={link.to} className={`${buttonClasses()} mt-auto`}>
        {link.label}
      </Link>
    </li>
  );
}

/* Stands on the dark frame, below the job list. */
export function HomePitch() {
  const { t } = useTranslation();

  return (
    <section className="grid gap-7.5 px-4.5 pb-5 pt-9 md:px-7 md:py-11 lg:grid-cols-[1.2fr_2fr] lg:gap-14 lg:px-11 lg:pb-10 lg:pt-16">
      <div>
        <h2 className="max-w-[14ch] text-4xl/tight font-extrabold tracking-[-0.04em] lg:text-[2.875rem]/tight">
          {t('public.pitch.title')}
        </h2>
        <p className="mt-3.5 max-w-[52ch] text-text-muted">{t('public.pitch.text')}</p>
      </div>
      <ul className="grid gap-3.5 md:grid-cols-2 md:gap-8.5">
        <PitchColumn
          heading={t('public.footer.candidatesHeading')}
          text={t('public.pitch.candidates')}
          link={{ to: '/candidate/register', label: t('public.marketplace.seekerRegister') }}
        />
        <PitchColumn
          heading={t('public.footer.companiesHeading')}
          text={t('public.pitch.companies')}
          link={{ to: '/register', label: t('public.pitch.companyRegister') }}
        />
      </ul>
    </section>
  );
}
