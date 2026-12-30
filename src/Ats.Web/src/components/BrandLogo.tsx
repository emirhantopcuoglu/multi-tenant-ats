import { cn } from '@/lib/cn';

/* The brand only ever sits on the dark frame, so there is no version for a light background. */
export function BrandLogo({ isStacked = false, className }: { isStacked?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex font-display tracking-[-0.03em]',
        isStacked ? 'flex-col items-center gap-1 text-[1.375rem]/6' : 'items-baseline gap-[0.26em] text-[1.25rem]/8 md:text-[1.625rem]/8',
        className,
      )}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true" className="size-[0.8em] shrink-0 translate-y-[0.04em] fill-current">
        <rect y="34" width="14" height="14" rx="3.5" />
        <rect x="14.5" y="17.5" width="16" height="16" rx="4" />
        <rect x="31" width="17" height="17" rx="4.25" className="fill-highlight" />
      </svg>
      <span className="font-medium">
        at<span className="font-extrabold">Step</span>
      </span>
    </span>
  );
}
