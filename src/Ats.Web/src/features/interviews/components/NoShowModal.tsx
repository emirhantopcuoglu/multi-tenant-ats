import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ChoiceGroup, Modal } from '@/components/ui';
import { NO_SHOW_PARTIES, type MarkNoShowRequest, type NoShowParty } from '@/types/interview';

interface NoShowModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  submitting: boolean;
  onConfirm: (body: MarkNoShowRequest) => void;
}

/* Asks which side didn't show: an interviewer no-show must not count against the candidate. */
export function NoShowModal({ open, onOpenChange, submitting, onConfirm }: NoShowModalProps) {
  const { t } = useTranslation();
  const [party, setParty] = useState<NoShowParty | null>(null);
  const [hasError, setHasError] = useState(false);

  // Reset when the dialog opens. Done during render, not in an effect, so the old choice is never painted.
  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setParty(null);
      setHasError(false);
    }
  }

  const handleConfirm = () => {
    if (party) onConfirm({ party });
    else setHasError(true);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t('interviews.noShow.title')}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleConfirm} disabled={submitting}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <ChoiceGroup
        legend={t('interviews.noShow.title')}
        isLegendHidden
        className="grid-cols-2"
        value={party}
        onChange={(value) => {
          setParty(value);
          setHasError(false);
        }}
        choices={NO_SHOW_PARTIES.map((value) => ({ value, label: t(`interviews.noShow.party.${value}`) }))}
        error={hasError ? t('interviews.noShow.partyRequired') : undefined}
      />
    </Modal>
  );
}
