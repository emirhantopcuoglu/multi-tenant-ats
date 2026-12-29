import { useTranslation } from 'react-i18next';
import { Status } from '@/components/ui';
import { interviewStatusTone } from '@/lib/statusColors';
import type { InterviewStatus } from '@/types/enums';

interface CandidateInterviewStatusProps {
  status: InterviewStatus;
  isAhead: boolean;
}

/* The company may leave a past interview as scheduled, which would read as still to come. */
export function CandidateInterviewStatus({ status, isAhead }: CandidateInterviewStatusProps) {
  const { t } = useTranslation();

  if (status === 'Scheduled' && !isAhead) {
    return <Status tone="neutral">{t('candidatePortal.interviews.past')}</Status>;
  }
  return <Status tone={interviewStatusTone[status]}>{t(`status.${status}`)}</Status>;
}
