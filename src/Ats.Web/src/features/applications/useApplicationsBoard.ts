import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/components/ui';
import { isConcurrencyConflict } from '@/lib/problemDetails';
import type { PagedResult } from '@/types/pagination';
import type { ApplicationListItem } from '@/types/application';
import { listApplications, moveApplicationStage } from './applicationsApi';
import { useJobStages } from './useApplications';

const BOARD_PAGE_SIZE = 100;
/* A prefix of every search in the same job. */
const jobBoardKey = (jobId: string) => ['applications', 'board', jobId] as const;

/* Only Active applications, grouped by stage. Moves are optimistic and roll back on failure. */
export function useApplicationsBoard(jobId: string, search: string) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { t } = useTranslation();

  const boardKey = [...jobBoardKey(jobId), search] as const;
  const applicationsQuery = useQuery({
    queryKey: boardKey,
    queryFn: () => listApplications({ page: 1, pageSize: BOARD_PAGE_SIZE, jobId, status: 'Active', search }),
    // The cards stay while a search loads, but another job's cards would have no column here.
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey[2] === jobId ? previous : undefined),
  });

  const stagesQuery = useJobStages(jobId);

  const move = useMutation({
    mutationFn: ({ id, targetStageId }: { id: string; targetStageId: string }) =>
      moveApplicationStage(id, targetStageId),
    onMutate: async ({ id, targetStageId }) => {
      // So in-flight refetches don't overwrite the optimistic state.
      await queryClient.cancelQueries({ queryKey: boardKey });
      const previous = queryClient.getQueryData<PagedResult<ApplicationListItem>>(boardKey);
      const stageName = stagesQuery.data?.find((stage) => stage.id === targetStageId)?.name ?? '';
      queryClient.setQueryData<PagedResult<ApplicationListItem>>(boardKey, (old) =>
        old
          ? {
              ...old,
              items: old.items.map((item) =>
                item.id === id ? { ...item, stageId: targetStageId, stageName } : item,
              ),
            }
          : old,
      );
      return { key: boardKey, previous };
    },
    onError: (error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(context.key, context.previous);
      const title = isConcurrencyConflict(error) ? t('common.concurrencyConflict') : t('applications.moveError');
      toast({ title, tone: 'danger' });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: jobBoardKey(jobId) });
    },
  });

  return { applicationsQuery, stagesQuery, move };
}
