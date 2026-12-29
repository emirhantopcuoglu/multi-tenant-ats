import { BrandLink } from '@/components/BrandLink';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';

/* On the dark frame of a page without a menu, such as sign-in or the interview lobby. */
export function FrameHeader() {
  return (
    <header className="dark flex h-16 shrink-0 items-center justify-between px-4 text-text md:h-20 md:px-7 lg:px-11">
      <BrandLink to="/" />
      <div className="flex items-center md:gap-1">
        <LanguageSwitcher />
        <ThemeToggle />
      </div>
    </header>
  );
}
