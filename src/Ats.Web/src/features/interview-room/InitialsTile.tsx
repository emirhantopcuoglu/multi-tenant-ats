import type { ReactNode } from 'react';

interface InitialsTileProps {
  initials: string;
  /* Why there is no picture. */
  children: ReactNode;
}

/* Takes the place of a picture, in a parent with container-type: size. Opaque: a video below may still hold
   the last one it got. */
export function InitialsTile({ initials, children }: InitialsTileProps) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-accent-subtle px-4 text-center [@container(max-height:12rem)]:pb-7">
      <span aria-hidden="true" className="text-[clamp(1.25rem,24cqh,4.5rem)]/none font-extrabold tracking-tight">
        {initials}
      </span>
      <p className="text-sm text-text-muted [@container(max-height:12rem)]:sr-only">{children}</p>
    </div>
  );
}
