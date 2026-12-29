import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dropdown, useToast, type DropdownAction } from '@/components/ui';
import { isConcurrencyConflict } from '@/lib/problemDetails';
import { stageLabel } from '@/lib/stageLabel';
import type { ApplicationDetail, PipelineStage } from '@/types/application';
import { useApplicationActions } from '../useApplicationDetail';
import { CorrectStageDialog } from './CorrectStageDialog';
import { HireDialog } from './HireDialog';
import { RejectDialog } from './RejectDialog';

interface ApplicationActionsProps {
  application: ApplicationDetail;
  /* In order, without the final ones: those are reached by hiring or rejecting. */
  stages: PipelineStage[];
  onScheduleInterview: () => void;
}

type OpenDialog = 'reject' | 'hire' | 'correctStage' | null;

/* The decisions on an open application, with their dialogs. */
export function ApplicationActions({ application, stages, onScheduleInterview }: ApplicationActionsProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { move, correctStage, reject, hire } = useApplicationActions(application.id);
  const [openDialog, setOpenDialog] = useState<OpenDialog>(null);
  const isBusy = move.isPending || correctStage.isPending || reject.isPending || hire.isPending;

  const resultHandlers = (successMessage: string) => ({
    onSuccess: () => {
      setOpenDialog(null);
      toast({ title: successMessage, tone: 'success' });
    },
    onError: (error: unknown) =>
      toast({
        title: isConcurrencyConflict(error) ? t('common.concurrencyConflict') : t('applicationDetail.toast.error'),
        tone: 'danger',
      }),
  });

  const handleMove = (stage: PipelineStage) => {
    // The server moves the application there once an interview is scheduled.
    if (stage.type === 'Interview') {
      onScheduleInterview();
      return;
    }
    move.mutate(stage.id, resultHandlers(t('applicationDetail.toast.moved')));
  };

  const currentOrder = stages.find((stage) => stage.id === application.stageId)?.order;
  const otherStages = stages.filter((stage) => stage.id !== application.stageId);

  // A plain move only goes forward. Going back is a correction.
  const stageActions: DropdownAction[] = otherStages
    .filter((stage) => currentOrder === undefined || stage.order > currentOrder)
    .map((stage) => ({ key: stage.id, label: stageLabel(stage.name, t), onSelect: () => handleMove(stage) }));
  if (otherStages.length > 0) {
    stageActions.push({
      key: 'correct',
      label: t('applicationDetail.correctStage'),
      onSelect: () => setOpenDialog('correctStage'),
      separatorBefore: stageActions.length > 0,
    });
  }

  const dialogProps = (dialog: OpenDialog) => ({
    open: openDialog === dialog,
    onOpenChange: (open: boolean) => setOpenDialog(open ? dialog : null),
  });

  return (
    <>
      <div className="flex flex-wrap gap-2.5 max-md:*:flex-1">
        <Button variant="dangerSecondary" onClick={() => setOpenDialog('reject')} disabled={isBusy}>
          {t('applicationDetail.reject')}
        </Button>
        {stageActions.length > 0 && (
          <Dropdown
            items={stageActions}
            trigger={
              <Button variant="secondary" disabled={isBusy}>
                {t('applicationDetail.moveStage')}
              </Button>
            }
          />
        )}
        <Button onClick={() => setOpenDialog('hire')} disabled={isBusy} className="max-md:basis-full!">
          {t('applicationDetail.hire')}
        </Button>
      </div>

      <RejectDialog
        {...dialogProps('reject')}
        onConfirm={(reason) => reject.mutate(reason, resultHandlers(t('applicationDetail.toast.rejected')))}
        submitting={reject.isPending}
      />
      <HireDialog
        {...dialogProps('hire')}
        candidateName={application.candidateName}
        onConfirm={() => hire.mutate(undefined, resultHandlers(t('applicationDetail.toast.hired')))}
        submitting={hire.isPending}
      />
      <CorrectStageDialog
        {...dialogProps('correctStage')}
        stageOptions={otherStages}
        onConfirm={(targetStageId, reason) =>
          correctStage.mutate({ targetStageId, reason }, resultHandlers(t('applicationDetail.toast.corrected')))
        }
        submitting={correctStage.isPending}
      />
    </>
  );
}
