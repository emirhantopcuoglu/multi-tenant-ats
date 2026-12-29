import { useTranslation } from 'react-i18next';
import { Button, EmptyState } from '@/components/ui';

/* What a list shows instead of rows. */

export function ListError({ title, onRetry }: { title: string; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="sheet-padding">
      <EmptyState
        title={title}
        description={t('common.errorRetry')}
        action={
          <Button variant="secondary" onClick={onRetry}>
            {t('common.retry')}
          </Button>
        }
      />
    </div>
  );
}

export function NoResults({ description, onClear }: { description: string; onClear: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="sheet-padding">
      <EmptyState
        title={t('common.filters.noResults')}
        description={description}
        action={
          <Button variant="secondary" onClick={onClear}>
            {t('common.filters.clear')}
          </Button>
        }
      />
    </div>
  );
}
