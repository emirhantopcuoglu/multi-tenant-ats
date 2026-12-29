import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Notice } from '@/components/ui';
import type { MediaKind } from './deviceChoice';
import type { MediaErrorKind } from './mediaErrors';

interface DeviceErrorNoticeProps {
  kind: MediaKind;
  error: MediaErrorKind;
  action?: ReactNode;
}

/* Why a camera or microphone didn't open and what to do about it. */
export function DeviceErrorNotice({ kind, error, action }: DeviceErrorNoticeProps) {
  const { t } = useTranslation();
  const device = kind === 'video' ? t('interviewRoom.lobby.camera') : t('interviewRoom.lobby.microphone');
  return (
    <Notice tone="warning" role="alert" title={t(`interviewRoom.lobby.error.${error}.title`, { device })} action={action}>
      {t(`interviewRoom.lobby.error.${error}.hint`)}
    </Notice>
  );
}
