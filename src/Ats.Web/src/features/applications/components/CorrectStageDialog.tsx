import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Modal, Select, Textarea, Field } from '@/components/ui';
import { stageLabel } from '@/lib/stageLabel';
import type { PipelineStage } from '@/types/application';

interface CorrectStageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stageOptions: PipelineStage[];
  onConfirm: (targetStageId: string, reason: string) => void;
  submitting: boolean;
}

/* Both fields are required, so the history can explain why an application moved backward. */
export function CorrectStageDialog({
  open,
  onOpenChange,
  stageOptions,
  onConfirm,
  submitting,
}: CorrectStageDialogProps) {
  const { t } = useTranslation();
  const [targetStageId, setTargetStageId] = useState('');
  const [reason, setReason] = useState('');
  const [stageError, setStageError] = useState(false);
  const [reasonError, setReasonError] = useState(false);

  // Reset when the dialog opens. Done during render, not in an effect, so the old draft is never painted.
  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setTargetStageId('');
      setReason('');
      setStageError(false);
      setReasonError(false);
    }
  }

  const handleConfirm = () => {
    const hasStage = Boolean(targetStageId);
    const hasReason = Boolean(reason.trim());
    setStageError(!hasStage);
    setReasonError(!hasReason);
    if (!hasStage || !hasReason) return;
    onConfirm(targetStageId, reason.trim());
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t('applicationDetail.correct_stage_modal.title')}
      description={t('applicationDetail.correct_stage_modal.description')}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button variant="secondary" onClick={handleConfirm} disabled={submitting}>
            {t('applicationDetail.correct_stage_modal.confirm')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field
          label={t('applicationDetail.correct_stage_modal.stageLabel')}
          error={stageError ? t('applicationDetail.correct_stage_modal.stageRequired') : undefined}
        >
          {({ id, describedById, invalid }) => (
            <Select
              id={id}
              value={targetStageId}
              onChange={(event) => {
                setTargetStageId(event.target.value);
                if (stageError) setStageError(false);
              }}
              aria-describedby={describedById}
              invalid={invalid}
            >
              <option value="">{t('applicationDetail.correct_stage_modal.stagePlaceholder')}</option>
              {stageOptions.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  {stageLabel(stage.name, t)}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field
          label={t('applicationDetail.correct_stage_modal.reasonLabel')}
          error={reasonError ? t('applicationDetail.correct_stage_modal.reasonRequired') : undefined}
        >
          {({ id, describedById, invalid }) => (
            <Textarea
              id={id}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                if (reasonError) setReasonError(false);
              }}
              aria-describedby={describedById}
              invalid={invalid}
              placeholder={t('applicationDetail.correct_stage_modal.reasonPlaceholder')}
              rows={3}
            />
          )}
        </Field>
      </div>
    </Modal>
  );
}
