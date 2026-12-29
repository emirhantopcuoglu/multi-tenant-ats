import { useTranslation } from 'react-i18next';
import { Button } from './Button';

interface PaginationProps {
  /* 1-based. */
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, pageCount, onPageChange }: PaginationProps) {
  const { t } = useTranslation();
  if (pageCount <= 1) return null;

  return (
    <nav aria-label={t('common.pagination.label')} className="flex items-center gap-2.5">
      <span className="mr-auto pr-1 tabular-nums text-text-muted">
        {page} / {pageCount}
      </span>
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        {t('common.pagination.previous')}
      </Button>
      <Button size="sm" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>
        {t('common.pagination.next')}
      </Button>
    </nav>
  );
}
