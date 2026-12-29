import { useId, type ReactNode } from 'react';

interface ProfileSectionProps {
  title: string;
  /* On the right of the title, such as Edit or Add. */
  action?: ReactNode;
  /* A short fact in the same place. */
  aside?: ReactNode;
  children: ReactNode;
}

export function ProfileSection({ title, action, aside, children }: ProfileSectionProps) {
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="border-b border-border py-5 first:pt-0 last:border-0 last:pb-0 md:py-6.5"
    >
      <header className="mb-3 flex min-h-9 items-center justify-between gap-3">
        <h2 id={headingId} className="text-xl/tight font-extrabold tracking-tight">
          {title}
        </h2>
        {aside && <p className="shrink-0 font-bold">{aside}</p>}
        {/* Pulled out by its padding, so the button's text ends where the rows end. A disabled one has a
            box, so that ends there instead. */}
        {action && <div className="-mr-3 flex shrink-0 has-disabled:mr-0">{action}</div>}
      </header>
      {children}
    </section>
  );
}
