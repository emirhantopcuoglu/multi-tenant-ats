import { useTranslation } from 'react-i18next';
import { Field, FieldGroup, Select } from '@/components/ui';
import { devicesOfKind } from './deviceChoice';
import { canChooseSpeaker } from './speakerTest';
import type { LocalMedia } from './useLocalMedia';

export function DevicePickers({ media }: { media: LocalMedia }) {
  const { t } = useTranslation();

  return (
    <FieldGroup>
      <DevicePicker
        label={t('interviewRoom.lobby.camera')}
        options={devicesOfKind(media.devices, 'video')}
        selectedId={media.selectedIds.video}
        onSelect={(deviceId) => void media.selectDevice('video', deviceId)}
      />
      <DevicePicker
        label={t('interviewRoom.lobby.microphone')}
        options={devicesOfKind(media.devices, 'audio')}
        selectedId={media.selectedIds.audio}
        onSelect={(deviceId) => void media.selectDevice('audio', deviceId)}
      />
      {canChooseSpeaker() && (
        <DevicePicker
          label={t('interviewRoom.lobby.speaker')}
          options={devicesOfKind(media.devices, 'speaker')}
          selectedId={media.speakerId}
          onSelect={media.selectSpeaker}
        />
      )}
    </FieldGroup>
  );
}

interface DevicePickerProps {
  label: string;
  options: MediaDeviceInfo[];
  selectedId: string | null;
  onSelect: (deviceId: string) => void;
}

function DevicePicker({ label, options, selectedId, onSelect }: DevicePickerProps) {
  const { t } = useTranslation();

  return (
    <Field label={label}>
      {({ id }) => (
        <Select
          id={id}
          value={selectedId ?? options[0]?.deviceId ?? ''}
          disabled={options.length === 0}
          onChange={(event) => onSelect(event.target.value)}
        >
          {options.length === 0 && <option value="">{t('interviewRoom.lobby.noDevice')}</option>}
          {options.map((device, index) => (
            <option key={device.deviceId} value={device.deviceId}>
              {device.label || t('interviewRoom.lobby.unnamedDevice', { number: index + 1 })}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}
