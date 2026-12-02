import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui';

interface ProfileSectionProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  /* Top-right button, such as Edit or Add. */
  action?: ReactNode;
  children: ReactNode;
}

export function ProfileSection({ icon: Icon, title, description, action, children }: ProfileSectionProps) {
  return (
    <Card padded={false}>
      <header className="flex items-center justify-between gap-3 border-b border-divider px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-subtle text-accent">
            <Icon size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-text">{title}</h2>
            {description && <p className="text-sm text-text-muted">{description}</p>}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>
      <div className="px-4 py-4 sm:px-5">{children}</div>
    </Card>
  );
}
