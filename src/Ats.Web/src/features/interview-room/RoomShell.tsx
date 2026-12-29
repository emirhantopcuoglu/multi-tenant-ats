import type { ReactNode } from 'react';
import { FrameHeader } from '@/components/layout/FrameHeader';
import { titleClasses } from '@/features/public/components/titleClasses';

interface RoomShellProps {
  /* On the frame, above the sheet. */
  title?: string;
  children: ReactNode;
}

/* Around everything but the call itself. */
export function RoomShell({ title, children }: RoomShellProps) {
  return (
    <div className="min-h-dvh bg-frame">
      <div className="mx-auto flex min-h-dvh max-w-[90rem] flex-col">
        <FrameHeader />
        {title && (
          <div className="dark px-4.5 pb-5 pt-3 text-text md:px-7 md:pb-7.5 md:pt-5.5 lg:px-11">
            <h1 className={titleClasses}>{title}</h1>
          </div>
        )}
        <main className="mx-1.5 mb-1.5 flex-1 overflow-hidden rounded-[10px] bg-bg text-text md:mx-4 md:mb-4">
          {children}
        </main>
      </div>
    </div>
  );
}
