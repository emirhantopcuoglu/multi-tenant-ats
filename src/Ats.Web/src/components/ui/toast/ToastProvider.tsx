import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import * as RadixToast from '@radix-ui/react-toast';
import { CircleAlert, CircleCheck, Info, X, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';
import { IconButton } from '../IconButton';
import { ToastContext, type ToastOptions, type ToastTone } from './toast-context';

interface ToastEntry extends ToastOptions {
  id: number;
  open: boolean;
}

const TOAST_DURATION_MS = 5000;

const toneIcons: Record<ToastTone, { Icon: LucideIcon; className: string }> = {
  default: { Icon: Info, className: 'text-accent' },
  success: { Icon: CircleCheck, className: 'text-success' },
  danger: { Icon: CircleAlert, className: 'text-danger' },
};

/* Closed toasts are set to open: false so Radix can animate them out, then removed on close. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { t: translate } = useTranslation();
  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  const nextId = useRef(0);

  const toast = useCallback((options: ToastOptions) => {
    const id = nextId.current++;
    setToasts((current) => [...current, { ...options, id, open: true }]);
  }, []);

  const setOpen = useCallback((id: number, open: boolean) => {
    setToasts((current) =>
      open
        ? current.map((t) => (t.id === id ? { ...t, open } : t))
        : current.filter((t) => t.id !== id),
    );
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      <RadixToast.Provider duration={TOAST_DURATION_MS} swipeDirection="right">
        {children}

        {toasts.map((t) => {
          const { Icon, className } = toneIcons[t.tone ?? 'default'];
          return (
            <RadixToast.Root
              key={t.id}
              open={t.open}
              onOpenChange={(open) => setOpen(t.id, open)}
              className={cn(
                'flex items-start gap-3 rounded-lg border border-field bg-elevated py-3.5 pl-4 pr-2 shadow-card',
                'data-[swipe=move]:translate-x-[var(--radix-toast-swipe-move-x)] data-[swipe=cancel]:translate-x-0',
              )}
            >
              <Icon size={20} aria-hidden="true" className={cn('mt-0.5 shrink-0', className)} />
              <div className="min-w-0 flex-1">
                <RadixToast.Title className="font-bold text-text">{t.title}</RadixToast.Title>
                {t.description && (
                  <RadixToast.Description className="text-sm text-text-muted">
                    {t.description}
                  </RadixToast.Description>
                )}
              </div>
              <RadixToast.Close asChild>
                <IconButton aria-label={translate('common.close')} icon={<X size={18} />} className="-my-2 shrink-0" />
              </RadixToast.Close>
            </RadixToast.Root>
          );
        })}

        {/* At the top on phones, so a message never covers the buttons at the bottom. */}
        <RadixToast.Viewport className="fixed z-50 flex flex-col gap-2 p-4 outline-none max-md:inset-x-0 max-md:top-0 md:bottom-0 md:right-0 md:w-[26rem]" />
      </RadixToast.Provider>
    </ToastContext.Provider>
  );
}
