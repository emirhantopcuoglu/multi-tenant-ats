import { useTranslation } from 'react-i18next';
import { Timeline, TimelineItem } from '@/components/ui';
import { fullName, useUserLookup } from '@/features/users/useUsers';
import { formatShortDay, formatTime } from '@/lib/formatDay';
import { stageLabel } from '@/lib/stageLabel';
import type { ApplicationActivity, PipelineStage } from '@/types/application';

interface ActivityTimelineProps {
  /* Newest first, as the API sends them. */
  activities: ApplicationActivity[];
  /* Resolves the stage ids in the payloads to names. */
  stages: PipelineStage[];
  /* False on the later pages of the list. */
  startsWithLatest?: boolean;
  /* Adds the time and the reason. */
  isDetailed?: boolean;
}

export function ActivityTimeline({
  activities,
  stages,
  startsWithLatest = true,
  isDetailed = false,
}: ActivityTimelineProps) {
  const { t, i18n } = useTranslation();
  const users = useUserLookup();

  const targetStage = ({ payload }: ApplicationActivity): string => {
    const stage = stages.find(({ id }) => id === payload.toStageId);
    return stage ? stageLabel(stage.name, t) : t('applicationDetail.activity.unknownStage');
  };

  const titleOf = (activity: ApplicationActivity): string => {
    switch (activity.activityType) {
      case 'Submitted':
        return t('applicationDetail.activity.submitted');
      case 'Viewed':
        return t('applicationDetail.activity.viewed');
      case 'ProfileViewed':
        return t('applicationDetail.activity.profileViewed');
      case 'StageChanged':
        return t('applicationDetail.activity.moved', { stage: targetStage(activity) });
      case 'StageCorrected':
        return t('applicationDetail.activity.corrected', { stage: targetStage(activity) });
      case 'Rejected':
        return t('applicationDetail.activity.rejected');
      case 'Hired':
        return t('applicationDetail.activity.hired');
      case 'Withdrawn':
        return t('applicationDetail.activity.withdrawn');
      default:
        return activity.activityType;
    }
  };

  const detailsOf = ({ actorUserId, occurredAtUtc }: ApplicationActivity): string => {
    const actor = actorUserId ? users.get(actorUserId) : undefined;
    return [actor && fullName(actor), isDetailed && formatTime(occurredAtUtc, i18n.language)]
      .filter(Boolean)
      .join(', ');
  };

  return (
    <Timeline>
      {activities.map((activity, index) => {
        const details = detailsOf(activity);
        const { reason } = activity.payload;

        return (
          <TimelineItem
            key={activity.id}
            date={
              <time dateTime={activity.occurredAtUtc}>{formatShortDay(activity.occurredAtUtc, i18n.language)}</time>
            }
            title={titleOf(activity)}
            isCurrent={startsWithLatest && index === 0}
          >
            {details && <p>{details}</p>}
            {isDetailed && typeof reason === 'string' && (
              <p className="whitespace-pre-line wrap-break-word">
                {t('applicationDetail.closed.reason', { reason })}
              </p>
            )}
          </TimelineItem>
        );
      })}
    </Timeline>
  );
}
