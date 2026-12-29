import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pagination, Skeleton } from '@/components/ui';
import type { PipelineStage } from '@/types/application';
import { useApplicationActivities } from '../useApplicationDetail';
import { ActivityTimeline } from './ActivityTimeline';

const PAGE_SIZE = 20;

export function ActivityTab({ applicationId, stages }: { applicationId: string; stages: PipelineStage[] }) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const { data, isLoading } = useApplicationActivities(applicationId, page, PAGE_SIZE);

  if (isLoading) return <Skeleton className="h-32 w-full" />;
  if (!data) return <p className="text-text-muted">{t('applicationDetail.activity.error')}</p>;
  if (data.items.length === 0) return <p className="text-text-muted">{t('applicationDetail.activity.empty')}</p>;

  return (
    <>
      <ActivityTimeline activities={data.items} stages={stages} startsWithLatest={page === 1} isDetailed />
      {data.totalPages > 1 && (
        <div className="mt-6 flex justify-center">
          <Pagination page={page} pageCount={data.totalPages} onPageChange={setPage} />
        </div>
      )}
    </>
  );
}
