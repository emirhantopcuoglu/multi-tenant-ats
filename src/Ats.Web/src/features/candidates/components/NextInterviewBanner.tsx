import { useTranslation } from 'react-i18next';
import { useRoomEntry } from '@/features/interview-room/useRoomEntry';
import { formatDayAndTime, formatTime } from '@/lib/formatDay';
import { stageLabel } from '@/lib/stageLabel';
import type { CandidateInterview } from '../candidateApplicationsApi';
import { ProgressBanner } from '@/components/ProgressBanner';
import { RoomLink } from '@/features/interview-room/RoomLink';
import { RoomNote } from '@/features/interview-room/RoomNote';

interface NextInterviewBannerProps {
  interview: CandidateInterview;
  /* Null while the application is still in its first stage. */
  stageName: string | null;
}

export function NextInterviewBanner({ interview, stageName }: NextInterviewBannerProps) {
  const { t, i18n } = useTranslation();
  const entry = useRoomEntry(interview.room, interview.status);
  const isOpen = entry.kind === 'open';
  const what = [
    t(`candidatePortal.interviewName.${interview.type}`),
    isOpen && formatTime(interview.scheduledAtUtc, i18n.language),
    t('interviews.minutesShort', { count: interview.durationMinutes }),
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <ProgressBanner
      isHighlighted
      kicker={
        stageName
          ? t('candidatePortal.tracking.inStage', { stage: stageLabel(stageName, t) })
          : t('candidatePortal.tracking.nextInterview')
      }
      title={isOpen ? t('candidatePortal.tracking.roomOpen') : formatDayAndTime(interview.scheduledAtUtc, i18n.language)}
      action={<RoomLink entry={entry} isHighlighted />}
    >
      {what}. <RoomNote entry={entry} />
    </ProgressBanner>
  );
}
