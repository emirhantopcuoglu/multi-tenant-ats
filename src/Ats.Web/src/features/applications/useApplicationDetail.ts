import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useInterviews } from '@/features/interviews/useInterviews';
import {
  correctApplicationStage,
  getApplication,
  getApplicationActivities,
  getApplicationCandidateProfile,
  getCvParseResult,
  hireApplication,
  moveApplicationStage,
  rejectApplication,
} from './applicationsApi';

export const applicationDetailKey = (id: string) => ['applications', 'detail', id] as const;
const activitiesKey = (id: string) => ['applications', 'activities', id] as const;
const cvParseKey = (id: string) => ['applications', 'cv-parse', id] as const;
const candidateProfileKey = (id: string) => ['applications', 'candidate-profile', id] as const;

export function useApplication(id: string) {
  return useQuery({ queryKey: applicationDetailKey(id), queryFn: () => getApplication(id) });
}

export function useApplicationActivities(id: string, page: number, pageSize: number) {
  return useQuery({
    queryKey: [...activitiesKey(id), page, pageSize],
    queryFn: () => getApplicationActivities(id, page, pageSize),
    placeholderData: (prev) => prev,
  });
}

const INTERVIEWS_PAGE_SIZE = 20;

export function useApplicationInterviews(applicationId: string) {
  return useInterviews({ page: 1, pageSize: INTERVIEWS_PAGE_SIZE, applicationId });
}

/* retry: false because a 404 here is expected while parsing runs. */
export function useCvParseResult(id: string) {
  return useQuery({ queryKey: cvParseKey(id), queryFn: () => getCvParseResult(id), retry: false });
}

/* retry: false because a 404 means the profile isn't shared. The read can add a "profile viewed" line, so
   the timeline is refetched. */
export function useApplicationCandidateProfile(id: string) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: candidateProfileKey(id),
    queryFn: async () => {
      const profile = await getApplicationCandidateProfile(id);
      queryClient.invalidateQueries({ queryKey: activitiesKey(id) });
      return profile;
    },
    retry: false,
  });
}

/* All invalidate the detail, timeline, lists and board, on failure too: a 409 means the page is stale. */
export function useApplicationActions(id: string) {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: applicationDetailKey(id) });
    queryClient.invalidateQueries({ queryKey: activitiesKey(id) });
    queryClient.invalidateQueries({ queryKey: ['applications'] });
  };

  const move = useMutation({
    mutationFn: (targetStageId: string) => moveApplicationStage(id, targetStageId),
    onSettled: invalidate,
  });
  const correctStage = useMutation({
    mutationFn: ({ targetStageId, reason }: { targetStageId: string; reason: string }) =>
      correctApplicationStage(id, targetStageId, reason),
    onSettled: invalidate,
  });
  const reject = useMutation({
    mutationFn: (reason: string) => rejectApplication(id, reason),
    onSettled: invalidate,
  });
  const hire = useMutation({
    mutationFn: () => hireApplication(id),
    onSettled: invalidate,
  });

  return { move, correctStage, reject, hire };
}
