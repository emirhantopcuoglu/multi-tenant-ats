import { DeviceErrorText } from '../lobby/DeviceErrorText';
import type { MediaKind } from '../lobby/deviceChoice';
import type { LocalMedia } from '../lobby/useLocalMedia';
import { CallNote } from './CallNote';

const KINDS: MediaKind[] = ['audio', 'video'];

/* Without a word, a microphone that was unplugged or a camera another app holds looks like a dead button. */
export function DeviceNotes({ media }: { media: LocalMedia }) {
  return KINDS.map((kind) => {
    const error = media.errors[kind];
    if (error === null) return null;
    return (
      <CallNote key={kind} onClose={() => media.dismissError(kind)}>
        <DeviceErrorText kind={kind} error={error} />
      </CallNote>
    );
  });
}
