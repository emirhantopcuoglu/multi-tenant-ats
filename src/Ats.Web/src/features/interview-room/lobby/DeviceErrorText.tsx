import { useTranslation } from 'react-i18next';
import type { MediaKind } from './deviceChoice';
import type { MediaErrorKind } from './mediaErrors';

/* Why a camera or microphone didn't open and what to do about it. */
export function DeviceErrorText({ kind, error }: { kind: MediaKind; error: MediaErrorKind }) {
  const { t } = useTranslation();
  const device = kind === 'video' ? t('interviewRoom.lobby.camera') : t('interviewRoom.lobby.microphone');
  return t(`interviewRoom.lobby.error.${error}`, { device });
}
