import { useTranslation } from 'react-i18next';
import { isConcurrencyConflict, toApiError } from '@/lib/problemDetails';

/* What to tell the user when the server refuses. */
export function useInterviewErrors() {
  const { t } = useTranslation();

  return {
    /* Someone is busy at that time. Null for any other error. */
    conflictMessage: (error: unknown): string | null => {
      const { code } = toApiError(error);
      if (code === 'interview.interviewer_conflict') return t('interviews.conflict.interviewer');
      if (code === 'interview.candidate_conflict') return t('interviews.conflict.candidate');
      return null;
    },
    // A refused transition means the page is stale: the start time passed or someone else acted first.
    actionMessage: (error: unknown): string =>
      toApiError(error).code === 'interview.transition_not_allowed' || isConcurrencyConflict(error)
        ? t('interviews.toast.stale')
        : t('interviews.toast.error'),
  };
}
