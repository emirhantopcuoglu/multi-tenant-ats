import { useTranslation } from 'react-i18next';
import { DateAndTime } from '@/components/DateAndTime';
import { Timeline, TimelineItem } from '@/components/ui';
import { fullName, useUserLookup } from '@/features/users/useUsers';
import { stageLabel } from '@/lib/stageLabel';
import type { ApplicationActivity, PipelineStage } from '@/types/application';

interface ActivityTimelineProps {
  /* Newest first, as the API sends them. */
  activities: ApplicationActivity[];
  /* Resolves the stage ids in the payloads to names. */
  stages: PipelineStage[];
  /* False on the later pages of the list. */
  startsWithLatest?: boolean;
  /* Adds the reason. */
  isDetailed?: boolean;
}

export function ActivityTimeline({
  activities,
  stages,
  startsWithLatest = true,
  isDetailed = false,
}: ActivityTimelineProps) {
  const { t } = useTranslation();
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

  return (
    <Timeline>
      {activities.map((activity, index) => {
        const actor = activity.actorUserId ? users.get(activity.actorUserId) : undefined;
        const { reason } = activity.payload;

        return (
          <TimelineItem
            key={activity.id}
            date={<DateAndTime iso={activity.occurredAtUtc} />}
            title={titleOf(activity)}
            isCurrent={startsWithLatest && index === 0}
          >
            {actor && <p>{fullName(actor)}</p>}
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
