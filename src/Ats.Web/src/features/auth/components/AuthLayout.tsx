import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandLink } from '@/components/BrandLink';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import type { Audience } from '../audience';

/* What the product offers on the dark frame, and the form on a sheet next to it (below it on phones).
   `audience` decides whom the slogan talks to; company is the default. */
export function AuthLayout({
  title,
  subtitle,
  audience = 'company',
  pitch,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  audience?: Audience;
  /* Takes the place of the default slogan. */
  pitch?: { slogan: string; text?: string };
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const { slogan, text }: { slogan: string; text?: string } =
    pitch ??
    (audience === 'candidate'
      ? { slogan: t('candidateAuth.brandHead'), text: t('candidateAuth.brandSub') }
      : { slogan: t('auth.brandHead'), text: t('auth.brandSub') });

  return (
    <div className="min-h-screen bg-frame">
      <div className="mx-auto flex min-h-screen max-w-[90rem] flex-col">
        <header className="dark flex h-16 shrink-0 items-center justify-between px-4 text-text md:h-20 md:px-7 lg:px-11">
          <BrandLink to="/" />
          <div className="flex items-center md:gap-1">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </header>

        <div className="flex-1 px-1.5 pb-1.5 md:grid md:grid-cols-[minmax(0,1fr)_27.5rem] md:gap-6.5 md:pb-4 md:pl-7 md:pr-4 md:pt-2.5 lg:grid-cols-[minmax(0,1fr)_33.75rem] lg:gap-10 lg:pl-11">
          <div className="dark px-3 pb-5 pt-3 text-text md:px-0 md:py-10">
            {/* Not a heading: the page is about the form. */}
            <p className="whitespace-pre-line text-balance font-display text-[2rem]/[1.04] font-extrabold tracking-[-0.045em] md:text-[2.625rem]/[1.04] lg:text-[3.875rem]/[1.04]">
              {slogan}
            </p>
            {text && <p className="mt-5 max-w-[36ch] text-text-muted max-md:hidden md:text-lg">{text}</p>}
          </div>

          <main className="grid content-center gap-4.5 rounded-[10px] bg-bg px-4 pb-7 pt-5.5 text-text *:min-w-0 md:px-7 md:py-8 lg:px-11 lg:py-10">
            <div>
              <h1 className="text-balance text-[1.625rem]/tight font-extrabold tracking-[-0.035em] md:text-[2rem]/tight">{title}</h1>
              {subtitle && <p className="mt-1.5 text-text-muted">{subtitle}</p>}
            </div>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
