import { useTranslation } from 'react-i18next';
import { ProgressBanner } from '@/features/candidates/components/ProgressBanner';
import { RoomLink } from '@/features/interview-room/RoomLink';
import { RoomNote } from '@/features/interview-room/RoomNote';
import { useRoomEntry } from '@/features/interview-room/useRoomEntry';
import { formatDayInline, formatTime } from '@/lib/formatDay';
import type { InterviewDetail } from '@/types/interview';
import { OutcomeButtons } from './OutcomeButtons';

interface InterviewBannerProps {
  interview: InterviewDetail;
  /* Only the interviewers can enter the room. */
  isInterviewer: boolean;
  canManage: boolean;
}

/* When it is and what to do about it, or how it ended. */
export function InterviewBanner({ interview, isInterviewer, canManage }: InterviewBannerProps) {
  const { t, i18n } = useTranslation();
  const entry = useRoomEntry(interview.room, interview.status);
  const time = formatTime(interview.scheduledAtUtc, i18n.language);
  const day = formatDayInline(interview.scheduledAtUtc, i18n.language);
  const name = t(`candidatePortal.interviewName.${interview.type}`);
  const duration = t('interviews.minutesShort', { count: interview.durationMinutes });

  if (interview.status !== 'Scheduled') {
    return (
      <ProgressBanner kicker={`${name}, ${day} ${time}, ${duration}`} title={endTitle()}>
        {endNote()}
      </ProgressBanner>
    );
  }

  const isRoomOpen = isInterviewer && entry.kind === 'open';
  const canRecordOutcome = canManage && (interview.canComplete || interview.canMarkNoShow);
  const isHighlighted = interview.isAwaitingOutcome ? canManage || isRoomOpen : isInterviewer;
  const action = (
    <div className="flex flex-wrap gap-2.5 empty:hidden">
      {canRecordOutcome && <OutcomeButtons interview={interview} isHighlighted={isHighlighted} />}
      {isInterviewer && <RoomLink entry={entry} isHighlighted={isHighlighted} />}
    </div>
  );

  if (interview.isAwaitingOutcome) {
    return (
      <ProgressBanner
        kicker={`${name}, ${day} ${time}, ${duration}`}
        title={t('interviews.awaitingOutcome.title')}
        isHighlighted={isHighlighted}
        action={action}
      >
        {t(canManage ? 'interviews.awaitingOutcome.body' : 'interviews.awaitingOutcome.missing')}
      </ProgressBanner>
    );
  }

  return (
    <ProgressBanner
      kicker={`${name}, ${day}, ${duration}`}
      title={time}
      hasLargeTitle
      isHighlighted={isHighlighted}
      action={action}
    >
      {isRoomOpen ? t('candidatePortal.tracking.roomOpen') : isInterviewer && 'token' in entry && <RoomNote entry={entry} />}
    </ProgressBanner>
  );

  function endTitle(): string {
    if (interview.noShowParty) return t(`noShowParty.${interview.noShowParty}`);
    return t(interview.status === 'Cancelled' ? 'interviews.ended.cancelled' : 'interviews.ended.completed');
  }

  function endNote() {
    const { cancellationReason, cancellationNote } = interview;
    if (!cancellationReason) return null;
    return (
      <>
        {t('interviews.ended.reason', { reason: t(`cancellationReason.${cancellationReason}`) })}
        {cancellationNote && (
          <span className="block whitespace-pre-line">{t('interviews.ended.note', { note: cancellationNote })}</span>
        )}
      </>
    );
  }
}
