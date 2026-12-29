import type { ReactNode } from 'react';
import { Info } from 'lucide-react';
import { cn, focusRing } from '@/lib/cn';
import { Popover } from './Popover';

interface InfoPopoverProps {
  /* The button has only an icon, so this names it. */
  label: string;
  children: ReactNode;
  className?: string;
}

/* An "i" that opens on click and tap, which Tooltip doesn't do on touch screens. The icon takes the
   surrounding text colour. */
export function InfoPopover({ label, children, className }: InfoPopoverProps) {
  return (
    <Popover
      align="end"
      trigger={
        <button
          type="button"
          aria-label={label}
          className={cn(
            'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full opacity-80 transition-opacity hover:opacity-100',
            focusRing,
            className,
          )}
        >
          <Info size={15} aria-hidden="true" />
        </button>
      }
    >
      <div className="text-sm leading-relaxed">{children}</div>
    </Popover>
  );
}
