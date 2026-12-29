import type { HTMLAttributes, ReactNode, ThHTMLAttributes, TdHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { Skeleton } from './Skeleton';

/* Composable parts instead of a config-driven data table. Below `md` each row turns into a card,
   and a cell's `place` says where it goes there. */
export type CellPlace =
  /* First line of the card. */
  | 'title'
  /* Muted text under the title, joined with commas. */
  | 'line'
  /* Top right. */
  | 'corner'
  /* Bottom right, for the row menu. */
  | 'action'
  /* Not on phones. */
  | 'hidden'
  /* Only on wide screens, so a tablet doesn't have to scroll sideways. */
  | 'wide';

const placeClasses: Record<CellPlace, string> = {
  title: 'max-md:block max-md:w-full max-md:pr-28',
  line: "max-md:block max-md:text-left max-md:text-text-muted max-md:[&:has(~[data-place=line])]:mr-1 max-md:[&:has(~[data-place=line])]:after:content-[',']",
  corner: 'max-md:absolute max-md:right-4 max-md:top-3.5',
  action: 'max-md:absolute max-md:bottom-2 max-md:right-2',
  hidden: 'max-md:hidden',
  wide: 'max-lg:hidden',
};

interface TableProps {
  /* Reaches the edges of the sheet, with the text in line with the page heading. */
  isFlush?: boolean;
  children: ReactNode;
}

export function Table({ isFlush = false, children }: TableProps) {
  return (
    <div
      className={
        isFlush
          ? '[--table-edge:var(--sheet-padding)]'
          : 'overflow-hidden rounded-lg border border-border bg-card [--table-edge:1.25rem]'
      }
    >
      {/* relative: an absolutely positioned cell, such as an sr-only header, scrolls with the table
          instead of widening the page. */}
      <div className="relative overflow-x-auto">
        <table className="w-full border-collapse max-md:block">{children}</table>
      </div>
    </div>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return <thead className="max-md:hidden">{children}</thead>;
}

export function TBody({ children }: { children: ReactNode }) {
  return (
    <tbody className="max-md:block [&>tr]:border-t [&>tr]:border-border max-md:[&>tr:first-child]:border-t-0">
      {children}
    </tbody>
  );
}

export function TR({ className, children, ...rest }: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={cn(
        'max-md:relative max-md:flex max-md:flex-wrap max-md:px-4 max-md:py-3.5',
        // The row menu gets its own strip on the right, so no text runs under it.
        'max-md:has-[>[data-place=action]]:pr-14 max-md:has-[>[data-place=action]]:[&>[data-place=title]]:pr-14',
        rest.onClick && 'cursor-pointer transition-colors hover:bg-accent-subtle',
        className,
      )}
      {...rest}
    >
      {children}
    </tr>
  );
}

interface THProps extends ThHTMLAttributes<HTMLTableCellElement> {
  place?: 'wide';
}

export function TH({ place, className, children, ...rest }: THProps) {
  return (
    <th
      className={cn(
        'px-3 py-3 text-left text-sm font-semibold text-text-muted first:pl-(--table-edge) last:pr-(--table-edge)',
        place && placeClasses[place],
        className,
      )}
      {...rest}
    >
      {children}
    </th>
  );
}

interface TDProps extends TdHTMLAttributes<HTMLTableCellElement> {
  place?: CellPlace;
}

export function TD({ place = 'line', className, children, ...rest }: TDProps) {
  return (
    <td
      data-place={place}
      className={cn('text-text md:px-3 md:py-3.5 md:first:pl-(--table-edge) md:last:pr-(--table-edge)', placeClasses[place], className)}
      {...rest}
    >
      {children}
    </td>
  );
}

const SKELETON_ROW_COUNT = 6;

/* Takes the places of the real cells, so nothing jumps when the rows arrive. */
export function TableSkeletonRows({ places }: { places: CellPlace[] }) {
  return Array.from({ length: SKELETON_ROW_COUNT }, (_, rowIndex) => (
    <TR key={rowIndex}>
      {places.map((place, cellIndex) => (
        <TD key={cellIndex} place={place}>
          <Skeleton className="my-1 h-4 w-20 lg:w-28" />
        </TD>
      ))}
    </TR>
  ));
}
