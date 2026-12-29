import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cancelInterview,
  completeInterview,
  getApplicationInterviewOutcome,
  getInterview,
  getInterviewFeedback,
  listInterviews,
  markInterviewNoShow,
  reassignInterviewers,
  rescheduleInterview,
  scheduleInterview,
  submitFeedback,
  type ListInterviewsParams,
} from './interviewsApi';
import type {
  CancelInterviewRequest,
  MarkNoShowRequest,
  ReassignInterviewersRequest,
  RescheduleRequest,
  SubmitFeedbackRequest,
} from '@/types/interview';

/* One invalidate refreshes every list and the open detail. */
const INTERVIEWS_KEY = ['interviews'] as const;
const STAGE_MOVE_DELAY_MS = 1500;
export const interviewsListKey = (params: ListInterviewsParams) =>
  [...INTERVIEWS_KEY, 'list', params] as const;
export const interviewDetailKey = (id: string) => [...INTERVIEWS_KEY, 'detail', id] as const;

export function useInterviews(params: ListInterviewsParams) {
  return useQuery({
    queryKey: interviewsListKey(params),
    queryFn: () => listInterviews(params),
    placeholderData: keepPreviousData,
  });
}

export function useInterview(id: string) {
  return useQuery({ queryKey: interviewDetailKey(id), queryFn: () => getInterview(id) });
}

export function useScheduleInterview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: scheduleInterview,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: INTERVIEWS_KEY });
      // The application moves to the Interview stage in the background, a moment after the response.
      setTimeout(() => queryClient.invalidateQueries({ queryKey: ['applications'] }), STAGE_MOVE_DELAY_MS);
    },
  });
}

/* Toasts are left to the caller. Failures refresh too: a refused action means a stale page. */
export function useInterviewActions(id: string) {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: INTERVIEWS_KEY });

  const reschedule = useMutation({
    mutationFn: (body: RescheduleRequest) => rescheduleInterview(id, body),
    onSettled: invalidate,
  });
  const cancel = useMutation({
    mutationFn: (body: CancelInterviewRequest) => cancelInterview(id, body),
    onSettled: invalidate,
  });
  const complete = useMutation({ mutationFn: () => completeInterview(id), onSettled: invalidate });
  const noShow = useMutation({
    mutationFn: (body: MarkNoShowRequest) => markInterviewNoShow(id, body),
    onSettled: invalidate,
  });
  const reassign = useMutation({
    mutationFn: (body: ReassignInterviewersRequest) => reassignInterviewers(id, body),
    onSettled: invalidate,
  });

  return { reschedule, cancel, complete, noShow, reassign };
}

export const interviewOutcomeKey = (applicationId: string) =>
  [...INTERVIEWS_KEY, 'outcome', applicationId] as const;

export function useApplicationInterviewOutcome(applicationId: string) {
  return useQuery({
    queryKey: interviewOutcomeKey(applicationId),
    queryFn: () => getApplicationInterviewOutcome(applicationId),
  });
}

export const interviewFeedbackKey = (id: string) => [...INTERVIEWS_KEY, 'feedback', id] as const;

export function useInterviewFeedback(id: string) {
  return useQuery({
    queryKey: interviewFeedbackKey(id),
    queryFn: () => getInterviewFeedback(id),
  });
}

/* Refreshes after a failure too: the feedback may already be in. Submitting reveals what the others wrote. */
export function useSubmitFeedback(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SubmitFeedbackRequest) => submitFeedback(id, body),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: interviewDetailKey(id) });
      queryClient.invalidateQueries({ queryKey: interviewFeedbackKey(id) });
    },
  });
}
