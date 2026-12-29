import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
}

/* The title row of a company page, ruled off across the whole sheet. */
export function PageHeader({ title, description }: PageHeaderProps) {
  return (
    <div className="sheet-bleed border-b border-border pb-4.5 md:pb-6">
      <h1 className="text-[1.75rem]/tight font-extrabold tracking-[-0.035em] md:text-4xl/tight">{title}</h1>
      {description && <p className="mt-1.5 text-text-muted">{description}</p>}
    </div>
  );
}
