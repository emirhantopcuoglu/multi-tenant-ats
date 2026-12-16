import type { ReactNode } from 'react';
import * as RadixPopover from '@radix-ui/react-popover';
import { Info } from 'lucide-react';
import { cn, focusRing } from '@/lib/cn';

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
    <RadixPopover.Root>
      <RadixPopover.Trigger
        aria-label={label}
        className={cn(
          'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full opacity-80 transition-opacity hover:opacity-100',
          focusRing,
          className,
        )}
      >
        <Info size={15} aria-hidden="true" />
      </RadixPopover.Trigger>
      <RadixPopover.Portal>
        <RadixPopover.Content
          side="bottom"
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className="z-50 w-72 max-w-[calc(100vw-24px)] rounded-lg border border-border bg-elevated p-3 text-sm font-normal leading-relaxed text-text shadow-card motion-safe:animate-[popover-in_150ms_ease-out]"
        >
          {children}
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}
