import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';
import { stageLabel } from '@/lib/stageLabel';
import type { PipelineStage } from '@/types/application';

interface StageStripProps {
  /* In order, without the final ones. */
  stages: PipelineStage[];
  currentStageId: string;
}

/* Equal cells across the sheet. Custom stages that don't fit scroll sideways. */
export function StageStrip({ stages, currentStageId }: StageStripProps) {
  const { t } = useTranslation();
  const currentIndex = stages.findIndex((stage) => stage.id === currentStageId);

  return (
    <ol
      aria-label={t('applicationDetail.stages')}
      className="grid auto-cols-[minmax(max-content,1fr)] grid-flow-col divide-x divide-border overflow-x-auto border-b border-border"
    >
      {stages.map((stage, index) => (
        <li
          key={stage.id}
          aria-current={index === currentIndex ? 'step' : undefined}
          className={cn(
            'px-1.5 py-2.5 text-center text-sm md:px-6 md:py-3 md:text-left md:text-base md:first:pl-(--sheet-padding)',
            index < currentIndex && 'bg-accent-subtle font-semibold',
            index === currentIndex && 'bg-highlight font-extrabold text-highlight-fg',
            index > currentIndex && 'font-semibold text-text-muted',
          )}
        >
          {stageLabel(stage.name, t)}
        </li>
      ))}
    </ol>
  );
}
