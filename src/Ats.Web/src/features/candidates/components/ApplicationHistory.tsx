import { useTranslation } from 'react-i18next';
import { DateAndTime } from '@/components/DateAndTime';
import { Timeline, TimelineItem } from '@/components/ui';
import { stageLabel } from '@/lib/stageLabel';
import type { CandidateTimelineEntry } from '../candidateApplicationsApi';

/* Newest first. */
export function ApplicationHistory({ entries }: { entries: CandidateTimelineEntry[] }) {
  const { t } = useTranslation();

  const titleOf = ({ type, stageName }: CandidateTimelineEntry): string => {
    switch (type) {
      case 'Submitted':
        return t('candidatePortal.tracking.submitted');
      case 'Viewed':
        return t('candidatePortal.tracking.viewed');
      case 'StageChanged':
        return stageName
          ? t('candidatePortal.tracking.movedTo', { stage: stageLabel(stageName, t) })
          : t('candidatePortal.tracking.moved');
      case 'Rejected':
        return t('candidatePortal.tracking.rejected');
      case 'Hired':
        return t('candidatePortal.tracking.hired');
      case 'Withdrawn':
        return t('candidatePortal.tracking.withdrawn');
    }
  };

  return (
    <Timeline>
      {[...entries].reverse().map((entry, index) => (
        <TimelineItem
          key={`${entry.type}-${entry.occurredAtUtc}`}
          date={<DateAndTime iso={entry.occurredAtUtc} />}
          title={titleOf(entry)}
          isCurrent={index === 0}
        />
      ))}
    </Timeline>
  );
}
