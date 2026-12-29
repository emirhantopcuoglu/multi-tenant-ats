import { useTranslation } from 'react-i18next';
import { Notice } from '@/components/ui';
import type { MediaKind } from '../lobby/deviceChoice';
import { DeviceErrorNotice } from '../lobby/DeviceErrorNotice';
import type { LocalMedia } from '../lobby/useLocalMedia';
import { CloseNoteButton } from './CloseNoteButton';
import type { ScreenShare } from './useScreenShare';

const KINDS: MediaKind[] = ['audio', 'video'];

/* Without a word, a microphone that was unplugged or a camera another app holds looks like a dead button. */
export function CallNotes({ media, screenShare }: { media: LocalMedia; screenShare: ScreenShare }) {
  const { t } = useTranslation();
  return (
    <div className="mx-auto max-w-lg space-y-1.5 not-empty:mb-1.5 md:not-empty:mb-2.5">
      {KINDS.map((kind) => {
        const error = media.errors[kind];
        return (
          error !== null && (
            <DeviceErrorNotice
              key={kind}
              kind={kind}
              error={error}
              action={<CloseNoteButton onClose={() => media.dismissError(kind)} />}
            />
          )
        );
      })}
      {screenShare.hasFailed && (
        <Notice
          tone="warning"
          role="alert"
          title={t('interviewRoom.call.shareFailed')}
          action={<CloseNoteButton onClose={screenShare.dismissError} />}
        />
      )}
    </div>
  );
}
