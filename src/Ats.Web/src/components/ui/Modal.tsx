import type { ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';
import { IconButton } from './IconButton';

interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
}

/* Exported for a form inside a dialog, whose submit button has to sit in the form. */
export function ModalActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap justify-end gap-2.5 max-md:*:flex-1">{children}</div>;
}

/* Radix Dialog handles focus trapping, Escape, scroll lock and aria. Controlled via open/onOpenChange.
   On phones it opens from the bottom, where the buttons are within reach. */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
}: ModalProps) {
  const { t } = useTranslation();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim" />
        <Dialog.Content
          className={cn(
            'fixed z-50 overflow-y-auto bg-elevated focus:outline-none',
            'max-md:inset-x-0 max-md:bottom-0 max-md:max-h-[92dvh] max-md:rounded-t-2xl max-md:px-4.5 max-md:pb-[max(1.5rem,env(safe-area-inset-bottom))] max-md:pt-5',
            'max-md:motion-safe:animate-[sheet-in_200ms_ease-out]',
            'md:left-1/2 md:top-1/2 md:max-h-[calc(100dvh-2rem)] md:w-[calc(100%-2rem)] md:max-w-[32.5rem] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-lg md:px-7 md:py-6',
          )}
        >
          <div className="mb-4 flex items-start justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              <Dialog.Title className="text-[1.4rem]/tight font-extrabold tracking-tight text-text md:text-[1.6rem]/tight">{title}</Dialog.Title>
              {description && (
                <Dialog.Description className="text-text-muted">
                  {description}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <IconButton aria-label={t('common.close')} icon={<X size={20} />} className="-mr-2.5 -mt-1.5 shrink-0" />
            </Dialog.Close>
          </div>

          {children}

          {footer && (
            <div className="mt-5">
              <ModalActions>{footer}</ModalActions>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
