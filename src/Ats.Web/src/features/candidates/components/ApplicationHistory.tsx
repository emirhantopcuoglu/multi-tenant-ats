import { useTranslation } from 'react-i18next';
import { Timeline, TimelineItem } from '@/components/ui';
import { formatShortDay } from '@/lib/formatDay';
import { stageLabel } from '@/lib/stageLabel';
import type { CandidateTimelineEntry } from '../candidateApplicationsApi';

/* Newest first. */
export function ApplicationHistory({ entries }: { entries: CandidateTimelineEntry[] }) {
  const { t, i18n } = useTranslation();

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
          date={<time dateTime={entry.occurredAtUtc}>{formatShortDay(entry.occurredAtUtc, i18n.language)}</time>}
          title={titleOf(entry)}
          isCurrent={index === 0}
        />
      ))}
    </Timeline>
  );
}
