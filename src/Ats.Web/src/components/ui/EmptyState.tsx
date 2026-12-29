import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="max-w-xl py-5 md:py-9">
      <h3 className="text-2xl/tight font-extrabold tracking-tight text-text md:text-[1.75rem]/tight">{title}</h3>
      {description && <p className="mt-2 text-text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
