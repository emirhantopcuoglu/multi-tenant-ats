import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { KanbanBoard, KanbanCard, KanbanColumn } from '@/components/ui';
import { cn, focusRing } from '@/lib/cn';
import { formatDay } from '@/lib/formatDay';
import { stageLabel } from '@/lib/stageLabel';
import type { ApplicationListItem, PipelineStage } from '@/types/application';

interface ApplicationsBoardProps {
  stages: PipelineStage[];
  applications: ApplicationListItem[];
  canManage: boolean;
  onMove: (applicationId: string, targetStageId: string) => void;
  /* The move waits until an interview is actually scheduled. */
  onScheduleInterview: (applicationId: string, candidateName: string) => void;
}

function CardBody({ application }: { application: ApplicationListItem }) {
  const { i18n } = useTranslation();
  return (
    <>
      <p className="wrap-break-word font-bold">{application.candidateName}</p>
      <p className="text-text-muted">{formatDay(application.appliedAtUtc, i18n.language)}</p>
    </>
  );
}

function BoardCard({ application, canManage }: { application: ApplicationListItem; canManage: boolean }) {
  const { listeners, setNodeRef, isDragging } = useDraggable({ id: application.id, disabled: !canManage });

  return (
    // A drag needs a few pixels of movement, so a plain click still opens the application. The browser's
    // own link dragging is off because it would take over.
    <Link
      ref={setNodeRef}
      to={`/applications/${application.id}`}
      draggable={false}
      {...listeners}
      className={cn('block rounded-md', focusRing, canManage && 'active:cursor-grabbing', isDragging && 'opacity-40')}
    >
      <KanbanCard>
        <CardBody application={application} />
      </KanbanCard>
    </Link>
  );
}

interface BoardColumnProps {
  stage: PipelineStage;
  applications: ApplicationListItem[];
  canManage: boolean;
  /* Moves are forward only, so earlier columns don't accept the drop. */
  isValidDropTarget: boolean;
}

function BoardColumn({ stage, applications, canManage, isValidDropTarget }: BoardColumnProps) {
  const { t, i18n } = useTranslation();
  const { setNodeRef, isOver } = useDroppable({ id: stage.id, disabled: !isValidDropTarget });

  return (
    <section
      ref={setNodeRef}
      className={cn(
        'min-w-0 snap-start border-l border-border transition-[opacity,background-color] first:border-l-0',
        isOver && 'bg-accent-subtle',
        !isValidDropTarget && 'opacity-50',
      )}
    >
      <KanbanColumn title={stageLabel(stage.name, t)} count={applications.length.toLocaleString(i18n.language)}>
        {applications.length === 0 && <p className="px-1 text-text-muted">{t('applications.emptyStage')}</p>}
        {applications.map((application) => (
          <BoardCard key={application.id} application={application} canManage={canManage} />
        ))}
      </KanbanColumn>
    </section>
  );
}

const DRAG_START_DISTANCE_PX = 6;

/* Only cross-column moves matter (no order inside a column), so @dnd-kit/core is enough; no sortable. */
export function ApplicationsBoard({
  stages,
  applications,
  canManage,
  onMove,
  onScheduleInterview,
}: ApplicationsBoardProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  // Mouse only: with a finger the same movement scrolls the board. The candidate's page moves them too.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: DRAG_START_DISTANCE_PX } }),
  );

  /* Hired/Rejected columns aren't shown: the board has only Active applications and those stages are
     only reachable through hire/reject. */
  const workingStages = stages.filter((stage) => stage.type !== 'FinalHired' && stage.type !== 'FinalRejected');

  const activeApplication = applications.find((application) => application.id === activeId) ?? null;
  const activeStageOrder = workingStages.find((stage) => stage.id === activeApplication?.stageId)?.order ?? null;

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const application = applications.find((item) => item.id === event.active.id);
    const targetStage = stages.find((stage) => stage.id === event.over?.id);
    if (!application || !targetStage || application.stageId === targetStage.id) return;

    if (targetStage.type === 'Interview') onScheduleInterview(application.id, application.candidateName);
    else onMove(application.id, targetStage.id);
  };

  return (
    <DndContext
      sensors={sensors}
      onDragStart={(event) => setActiveId(String(event.active.id))}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <KanbanBoard>
        {workingStages.map((stage) => (
          <BoardColumn
            key={stage.id}
            stage={stage}
            applications={applications.filter((application) => application.stageId === stage.id)}
            canManage={canManage}
            isValidDropTarget={activeStageOrder === null || stage.order > activeStageOrder}
          />
        ))}
      </KanbanBoard>
      <DragOverlay>
        {activeApplication && (
          <KanbanCard className="cursor-grabbing border-accent! shadow-card">
            <CardBody application={activeApplication} />
          </KanbanCard>
        )}
      </DragOverlay>
    </DndContext>
  );
}
