import type { ReactNode } from 'react';

interface SettingsSectionProps {
  title: string;
  description: ReactNode;
  children: ReactNode;
}

/* What the setting does on the left, its form or button on the right. */
export function SettingsSection({ title, description, children }: SettingsSectionProps) {
  return (
    <section className="sheet-padding grid items-center gap-x-11 gap-y-4 border-b border-border py-5.5 last:border-b-0 md:grid-cols-[1fr_1.3fr] md:py-7">
      <div className="min-w-0 space-y-1.5 self-start">
        <h2 className="text-xl font-bold tracking-tight">{title}</h2>
        <p className="wrap-anywhere text-text-muted">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
