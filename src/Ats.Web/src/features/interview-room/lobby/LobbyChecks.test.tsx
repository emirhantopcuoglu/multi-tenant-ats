// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { installFakeMediaDevices, removeFakeMediaDevices } from '@/test/fakeMediaDevices';
import { LobbyChecks } from './LobbyChecks';
import { useLocalMedia } from './useLocalMedia';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));

vi.mock('./NetworkTest', () => ({ NetworkTest: () => <p>network test</p> }));

/* The page owns the media in the app; this stands in for it. */
function Lobby() {
  return <LobbyChecks media={useLocalMedia()} roomToken="room-token" userName="Elif Karaca" />;
}

describe('LobbyChecks', () => {
  beforeAll(() => {
    // jsdom has no MediaStream; the preview only wraps the track in one.
    globalThis.MediaStream ??= class {} as unknown as typeof MediaStream;
  });
  // Unmounted first: a page never outlives navigator.mediaDevices, and a late effect would find it gone.
  afterEach(() => {
    cleanup();
    removeFakeMediaDevices();
  });

  it('should wait for the user before opening the camera', () => {
    const devices = installFakeMediaDevices();

    render(<Lobby />);

    expect(screen.getByRole('button', { name: 'interviewRoom.lobby.start' })).toBeInTheDocument();
    expect(devices.getUserMedia).not.toHaveBeenCalled();
  });

  it('should show the preview and the device lists once started', async () => {
    installFakeMediaDevices();
    const { container } = render(<Lobby />);

    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.lobby.start' }));

    expect(await screen.findByRole('option', { name: 'Back camera' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Headset mic' })).toBeInTheDocument();
    expect(container.querySelector('video')).not.toBeNull();
  });

  it('should explain a refusal and offer to try again', async () => {
    installFakeMediaDevices({ video: 'NotAllowedError', audio: 'NotAllowedError' });
    render(<Lobby />);

    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.lobby.start' }));

    expect(await screen.findByRole('button', { name: 'common.retry' })).toBeInTheDocument();
    expect(screen.getAllByText('interviewRoom.lobby.error.denied.title')).toHaveLength(2);
  });

  describe('in a browser that can choose the speaker', () => {
    beforeAll(() => {
      Object.defineProperty(HTMLMediaElement.prototype, 'setSinkId', { value: vi.fn(), configurable: true });
    });
    afterAll(() => Reflect.deleteProperty(HTMLMediaElement.prototype, 'setSinkId'));

    it('should keep the chosen speaker for the call', async () => {
      installFakeMediaDevices();
      function Page() {
        const media = useLocalMedia();
        return (
          <>
            <LobbyChecks media={media} roomToken="room-token" userName="Elif Karaca" />
            <output>{media.speakerId}</output>
          </>
        );
      }
      render(<Page />);
      fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.lobby.start' }));
      const speaker = await screen.findByLabelText('interviewRoom.lobby.speaker');

      fireEvent.change(speaker, { target: { value: 'speaker-2' } });

      expect(speaker).toHaveValue('speaker-2');
      expect(screen.getByRole('status')).toHaveTextContent('speaker-2');
    });
  });

  it('should turn the preview off with the camera', async () => {
    installFakeMediaDevices();
    const { container } = render(<Lobby />);
    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.lobby.start' }));

    fireEvent.click(await screen.findByRole('button', { name: 'interviewRoom.lobby.cameraTurnOff' }));

    expect(await screen.findByText('interviewRoom.lobby.cameraOff')).toBeInTheDocument();
    expect(container.querySelector('video')).toBeNull();
  });

  it('should say so when the browser has no camera access at all', () => {
    removeFakeMediaDevices();

    render(<Lobby />);

    expect(screen.getByText('interviewRoom.lobby.unsupported')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'interviewRoom.lobby.start' })).toBeNull();
    expect(screen.getByText('network test')).toBeInTheDocument();
  });
});
