import type { ReactNode } from 'react';
import { EmptyState } from '@/components/ui';
import { RoomShell } from './RoomShell';

interface RoomMessageProps {
  title: string;
  description?: string;
  /* What to do next. */
  children?: ReactNode;
}

/* Takes the whole page when there is no lobby or call to show. */
export function RoomMessage({ title, description, children }: RoomMessageProps) {
  return (
    <RoomShell>
      <div className="sheet-padding">
        <EmptyState
          title={title}
          description={description}
          action={children && <div className="flex flex-wrap gap-2.5">{children}</div>}
        />
      </div>
    </RoomShell>
  );
}
