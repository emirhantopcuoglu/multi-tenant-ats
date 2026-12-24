import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { cn, focusRing } from '@/lib/cn';

export function CallNote({ onClose, children }: { onClose(): void; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="mx-auto flex max-w-md items-start gap-2 rounded-lg bg-warning-bg px-3 py-2 text-sm text-warning"
    >
      <p className="flex-1">{children}</p>
      <button
        type="button"
        aria-label={t('common.close')}
        onClick={onClose}
        className={cn('-m-1 shrink-0 rounded p-1.5', focusRing)}
      >
        <X size={16} />
      </button>
    </div>
  );
}
