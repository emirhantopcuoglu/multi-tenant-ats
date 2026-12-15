import { Link } from 'react-router-dom';
import { UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Avatar, Badge, Button, Card, Dropdown, type DropdownAction } from '@/components/ui';
import { cn, focusRing } from '@/lib/cn';
import { applicationStatusTone } from '@/lib/statusColors';
import { stageLabel } from '@/lib/stageLabel';
import type { ApplicationDetail, PipelineStage } from '@/types/application';

interface ApplicationHeaderProps {
  application: ApplicationDetail;
  stages: PipelineStage[];
  canManage: boolean;
  onMove: (stageId: string) => void;
  onCorrectStageClick: () => void;
  onHireClick: () => void;
  onRejectClick: () => void;
  busy: boolean;
}

export function ApplicationHeader({
  application,
  stages,
  canManage,
  onMove,
  onCorrectStageClick,
  onHireClick,
  onRejectClick,
  busy,
}: ApplicationHeaderProps) {
  const { t } = useTranslation();
  const isActive = application.status === 'Active';
  const currentOrder = stages.find((stage) => stage.id === application.stageId)?.order;
  const profilePath = `/applications/${application.id}/profile`;

  /* Terminal stages are reached only through hire/reject, and a plain move is forward only. Going
     back is the "correct stage" action. */
  const moveItems: DropdownAction[] = stages
    .filter(
      (stage) =>
        stage.type !== 'FinalHired' &&
        stage.type !== 'FinalRejected' &&
        (currentOrder === undefined || stage.order > currentOrder),
    )
    .map((stage) => ({ key: stage.id, label: stageLabel(stage.name, t), onSelect: () => onMove(stage.id) }));

  /* Separate from moveItems because a correction can also go backward. */
  const canCorrectStage = stages.some(
    (stage) => stage.id !== application.stageId && stage.type !== 'FinalHired' && stage.type !== 'FinalRejected',
  );

  return (
    <Card className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex gap-4">
        {/* Same target as the name, so it stays out of the tab order. */}
        <Link to={profilePath} tabIndex={-1} aria-hidden="true" className="shrink-0 self-start">
          <Avatar name={application.candidateName} size="lg" />
        </Link>
        <div className="min-w-0 space-y-1">
          <h2 className="text-lg font-semibold text-text">
            <Link to={profilePath} className="hover:underline">
              {application.candidateName}
            </Link>
          </h2>
          <p className="text-sm text-text-muted">{application.candidateEmail}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-muted">
            {application.jobTitle && (
              <Link to={`/applications?job=${application.jobId}`} className="text-accent hover:underline">
                {application.jobTitle}
              </Link>
            )}
            {application.phone && <span>{application.phone}</span>}
          </div>
          <div className="flex items-center gap-2 pt-1">
            <Badge tone="neutral">{stageLabel(application.stageName, t)}</Badge>
            <Badge tone={applicationStatusTone[application.status]} dot>
              {t(`status.${application.status}`)}
            </Badge>
          </div>
          <div className="pt-2">
            <Link
              to={profilePath}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-medium text-text transition-colors hover:bg-divider',
                focusRing,
              )}
            >
              <UserRound size={14} aria-hidden="true" />
              {t('applicationDetail.viewProfile')}
            </Link>
          </div>
          {canManage && isActive && canCorrectStage && (
            <button
              type="button"
              onClick={onCorrectStageClick}
              disabled={busy}
              className="pt-1 text-xs text-text-muted underline-offset-2 hover:text-text hover:underline disabled:cursor-not-allowed disabled:text-text-disabled"
            >
              {t('applicationDetail.correctStage')}
            </button>
          )}
        </div>
      </div>

      {canManage && isActive && (
        <div className="flex shrink-0 gap-2">
          {moveItems.length > 0 && (
            <Dropdown
              items={moveItems}
              trigger={
                <Button variant="secondary" disabled={busy}>
                  {t('applicationDetail.moveStage')}
                </Button>
              }
            />
          )}
          <Button variant="primary" onClick={onHireClick} disabled={busy}>
            {t('applicationDetail.hire')}
          </Button>
          <Button variant="danger" onClick={onRejectClick} disabled={busy}>
            {t('applicationDetail.reject')}
          </Button>
        </div>
      )}
    </Card>
  );
}
