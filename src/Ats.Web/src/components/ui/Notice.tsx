import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

export type NoticeTone = 'info' | 'success' | 'warning' | 'danger';

const toneStyles: Record<NoticeTone, { Icon: LucideIcon; surface: string; icon: string }> = {
  info: { Icon: Info, surface: 'bg-info-bg', icon: 'text-info' },
  success: { Icon: CircleCheck, surface: 'bg-success-bg', icon: 'text-success' },
  warning: { Icon: TriangleAlert, surface: 'bg-warning-bg', icon: 'text-warning' },
  danger: { Icon: CircleAlert, surface: 'bg-danger-bg', icon: 'text-danger' },
};

interface NoticeProps {
  tone: NoticeTone;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  /* "alert" for a message that appears after an action, so screen readers announce it. */
  role?: 'alert' | 'status';
  /* Across the top of a sheet, edge to edge. */
  isFlush?: boolean;
}

export function Notice({ tone, title, children, action, role, isFlush = false }: NoticeProps) {
  const { Icon, surface, icon } = toneStyles[tone];
  return (
    <div
      role={role}
      className={cn(
        'flex flex-wrap items-center gap-3 text-text',
        isFlush ? 'sheet-padding border-b border-border py-4' : 'rounded-md px-4 py-3',
        surface,
      )}
    >
      <div className="flex min-w-0 flex-1 basis-56 items-start gap-3">
        <Icon size={20} aria-hidden="true" className={cn('mt-0.5 shrink-0', icon)} />
        <div className="min-w-0 text-sm/6">
          {title && <p className="font-bold">{title}</p>}
          {children}
        </div>
      </div>
      {action}
    </div>
  );
}
