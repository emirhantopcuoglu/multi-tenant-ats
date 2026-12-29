import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { IconButton } from '@/components/ui';

export function CloseNoteButton({ onClose }: { onClose(): void }) {
  const { t } = useTranslation();
  return <IconButton aria-label={t('common.close')} icon={<X size={18} />} onClick={onClose} className="-my-1.5 -mr-2 shrink-0" />;
}
