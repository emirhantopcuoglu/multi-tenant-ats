import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { cn, focusRing } from '@/lib/cn';
import { DeviceErrorText } from '../lobby/DeviceErrorText';
import type { MediaKind } from '../lobby/deviceChoice';
import type { LocalMedia } from '../lobby/useLocalMedia';

const KINDS: MediaKind[] = ['audio', 'video'];

/* Without a word, a microphone that was unplugged or a camera another app holds looks like a dead button. */
export function DeviceNotes({ media }: { media: LocalMedia }) {
  const { t } = useTranslation();
  return KINDS.map((kind) => {
    const error = media.errors[kind];
    if (error === null) return null;
    return (
      <div
        key={kind}
        role="alert"
        className="mx-auto flex max-w-md items-start gap-2 rounded-lg bg-warning-bg px-3 py-2 text-sm text-warning"
      >
        <p className="flex-1">
          <DeviceErrorText kind={kind} error={error} />
        </p>
        <button
          type="button"
          aria-label={t('common.close')}
          onClick={() => media.dismissError(kind)}
          className={cn('-m-1 shrink-0 rounded p-1.5', focusRing)}
        >
          <X size={16} />
        </button>
      </div>
    );
  });
}
