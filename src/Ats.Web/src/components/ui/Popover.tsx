import type { ReactElement, ReactNode } from 'react';
import * as RadixPopover from '@radix-ui/react-popover';

interface PopoverProps {
  /* A button; it opens the box on click and tap. */
  trigger: ReactElement;
  align?: 'start' | 'end';
  children: ReactNode;
}

export function Popover({ trigger, align = 'start', children }: PopoverProps) {
  return (
    <RadixPopover.Root>
      <RadixPopover.Trigger asChild>{trigger}</RadixPopover.Trigger>
      <RadixPopover.Portal>
        <RadixPopover.Content
          side="bottom"
          align={align}
          sideOffset={6}
          collisionPadding={12}
          className="z-50 w-80 max-w-[calc(100vw-24px)] rounded-lg border border-border bg-elevated p-4 text-text shadow-card outline-none motion-safe:animate-[popover-in_150ms_ease-out]"
        >
          {children}
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}
