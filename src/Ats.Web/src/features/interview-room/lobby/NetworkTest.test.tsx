// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NetworkTest } from './NetworkTest';
import { checkNetwork } from './networkCheck';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
vi.mock('./networkCheck', () => ({ checkNetwork: vi.fn() }));
const check = vi.mocked(checkNetwork);

function renderCheck() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NetworkTest roomToken="room-token" />
    </QueryClientProvider>,
  );
}

describe('NetworkTest', () => {
  beforeEach(() => {
    check.mockReset();
    // jsdom has no WebRTC; the component only checks that it exists.
    vi.stubGlobal('RTCPeerConnection', class {});
  });
  afterEach(() => vi.unstubAllGlobals());

  it('should not ask for a relay sign-in until the user starts the test', () => {
    renderCheck();

    expect(screen.getByRole('button', { name: 'interviewRoom.network.start' })).toBeInTheDocument();
    expect(check).not.toHaveBeenCalled();
  });

  it('should show the verdict for this room once the test is done', async () => {
    check.mockResolvedValue({ verdict: 'tcpOnly', roundTripMs: 30 });
    renderCheck();

    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.network.start' }));

    expect(await screen.findByRole('status')).toHaveTextContent('interviewRoom.network.result.tcpOnly');
    expect(check).toHaveBeenCalledWith('room-token');
    expect(screen.getByRole('button', { name: 'interviewRoom.network.again' })).toBeEnabled();
  });

  it('should say so when the test cannot start', async () => {
    check.mockRejectedValue(new Error('409'));
    renderCheck();

    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.network.start' }));

    expect(await screen.findByText('interviewRoom.network.failed')).toBeInTheDocument();
  });

  it('should say so when the browser has no WebRTC', () => {
    vi.stubGlobal('RTCPeerConnection', undefined);

    renderCheck();

    expect(screen.getByText('interviewRoom.network.unsupported')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
