import { useState } from 'react';
import { cn } from '@/lib/cn';
import { companyInitials, companyLogoUrl } from '@/lib/companyLogo';

export type CompanyLogoSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

const SIZE_CLASSES: Record<CompanyLogoSize, string> = {
  sm: 'h-8 w-8 rounded-md text-xs',
  md: 'h-10 w-10 rounded-md text-sm',
  lg: 'h-12 w-12 rounded-md text-base',
  xl: 'h-18 w-18 rounded-lg text-2xl',
  '2xl': 'h-23 w-23 rounded-lg text-[2rem]',
};

interface CompanyLogoProps {
  name: string;
  slug: string;
  logoId: string | null;
  size?: CompanyLogoSize;
  /* On the dark frame, where the initials need a white tile. */
  isOnFrame?: boolean;
  className?: string;
}

/* Squares for companies, circles for people. Hidden from screen readers: the name is always next to
   it. A logo that fails to load falls back to the initials. */
export function CompanyLogo({ name, slug, logoId, size = 'md', isOnFrame = false, className }: CompanyLogoProps) {
  const [failedLogoId, setFailedLogoId] = useState<string | null>(null);
  const showLogo = logoId !== null && logoId !== failedLogoId;
  const boxClasses = cn('inline-flex shrink-0 items-center justify-center overflow-hidden', SIZE_CLASSES[size], className);

  if (showLogo) {
    return (
      // White behind every logo, so a dark one on a transparent background still shows in dark mode.
      // The padding is on the img because a percentage is taken from the parent's width.
      <span aria-hidden="true" className={cn(boxClasses, 'border border-border bg-white')}>
        <img
          src={companyLogoUrl(slug, logoId)}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain p-[8%]"
          onError={() => setFailedLogoId(logoId)}
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        boxClasses,
        'font-display font-extrabold',
        isOnFrame ? 'bg-white text-highlight-fg' : 'bg-logo-tile text-white',
      )}
    >
      {companyInitials(name)}
    </span>
  );
}
