// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui';
import { endRoomForEveryone } from '../interviewRoomApi';
import { EndForEveryoneDialog } from './EndForEveryoneDialog';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
vi.mock('../interviewRoomApi', () => ({ endRoomForEveryone: vi.fn() }));

function renderDialog() {
  const onOpenChange = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>
        <EndForEveryoneDialog roomToken="room-token" open onOpenChange={onOpenChange} />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { onOpenChange };
}

describe('EndForEveryoneDialog', () => {
  // In braces: a function returned from beforeEach is run as its cleanup, and mockReset returns the mock.
  beforeEach(() => {
    vi.mocked(endRoomForEveryone).mockReset();
  });

  it('should end the call of this room and close once the server agrees', async () => {
    vi.mocked(endRoomForEveryone).mockResolvedValue(undefined);
    const { onOpenChange } = renderDialog();

    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.call.endDialog.confirm' }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(endRoomForEveryone).toHaveBeenCalledWith('room-token');
  });

  it('should say so when the call could not be ended, and keep asking', async () => {
    vi.mocked(endRoomForEveryone).mockRejectedValue(new Error('offline'));
    const { onOpenChange } = renderDialog();

    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.call.endDialog.confirm' }));

    expect(await screen.findByText('interviewRoom.call.endDialog.failed')).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('should end nothing when the person changes their mind', () => {
    const { onOpenChange } = renderDialog();

    fireEvent.click(screen.getByRole('button', { name: 'common.cancel' }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(endRoomForEveryone).not.toHaveBeenCalled();
  });
});
