import { Pagination } from '@/components/ui';

interface ListFooterProps {
  /* How many there are in total, such as "47 ilan". */
  total: string;
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
}

/* Under a list that reaches the edges of the sheet. */
export function ListFooter({ total, page, pageCount, onPageChange }: ListFooterProps) {
  return (
    <div className="sheet-padding flex flex-wrap items-center justify-between gap-3 border-t border-border py-3.5">
      <p className="text-text-muted">{total}</p>
      <Pagination page={page} pageCount={pageCount} onPageChange={onPageChange} />
    </div>
  );
}
