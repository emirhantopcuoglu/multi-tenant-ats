import { HttpTransportType } from '@microsoft/signalr';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { issueRoomTicket } from '../interviewRoomApi';
import { connectToRoom, type RoomHubEvents } from './roomHub';

type Handler = (...args: unknown[]) => void;

const hub = vi.hoisted(() => {
  const connection = {
    handlers: new Map<string, Handler>(),
    closeHandler: null as ((error?: Error) => void) | null,
    on(name: string, handler: Handler) {
      connection.handlers.set(name, handler);
    },
    onclose(handler: (error?: Error) => void) {
      connection.closeHandler = handler;
    },
    start: vi.fn(async () => undefined),
    invoke: vi.fn(async () => true),
    stop: vi.fn(async () => undefined),
  };
  const withUrl = vi.fn();
  class FakeHubConnectionBuilder {
    withUrl(url: string, options: unknown) {
      withUrl(url, options);
      return this;
    }
    configureLogging() {
      return this;
    }
    build() {
      return connection;
    }
  }
  return { connection, withUrl, FakeHubConnectionBuilder };
});

vi.mock('@microsoft/signalr', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@microsoft/signalr')>()),
  HubConnectionBuilder: hub.FakeHubConnectionBuilder,
}));
vi.mock('../interviewRoomApi', () => ({ issueRoomTicket: vi.fn() }));

function recordingEvents(): RoomHubEvents {
  return {
    joined: vi.fn(),
    participantsChanged: vi.fn(),
    descriptionReceived: vi.fn(),
    iceCandidateReceived: vi.fn(),
    removed: vi.fn(),
    closed: vi.fn(),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  hub.connection.handlers.clear();
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:5236');
});

afterEach(() => vi.unstubAllEnvs());

describe('connectToRoom', () => {
  it('should go straight to WebSockets with the ticket on the address', async () => {
    vi.mocked(issueRoomTicket).mockResolvedValue('ticket-1');

    await connectToRoom('room-1', recordingEvents(), new AbortController().signal);

    expect(issueRoomTicket).toHaveBeenCalledWith('room-1');
    expect(hub.withUrl).toHaveBeenCalledWith('http://localhost:5236/hubs/interview-room?ticket=ticket-1', {
      skipNegotiation: true,
      transport: HttpTransportType.WebSockets,
    });
    expect(hub.connection.start).toHaveBeenCalled();
  });

  it('should ask for the seat it held when coming back', async () => {
    vi.mocked(issueRoomTicket).mockResolvedValue('ticket-1');

    await connectToRoom('room-1', recordingEvents(), new AbortController().signal, {
      resumeSessionId: 'session-1',
      isMovingHere: false,
    });

    expect(hub.withUrl).toHaveBeenCalledWith(
      'http://localhost:5236/hubs/interview-room?ticket=ticket-1&resume=session-1',
      expect.anything(),
    );
  });

  it('should not connect when the call was left while the ticket was on its way', async () => {
    // Arrange
    let handOverTicket!: (ticket: string) => void;
    vi.mocked(issueRoomTicket).mockReturnValue(new Promise((resolve) => (handOverTicket = resolve)));
    const left = new AbortController();

    // Act
    const connecting = connectToRoom('room-1', recordingEvents(), left.signal);
    left.abort();
    handOverTicket('ticket-1');

    // Assert
    await expect(connecting).rejects.toMatchObject({ name: 'AbortError' });
    expect(hub.connection.start).not.toHaveBeenCalled();
  });

  it("should pass on the server's messages by the names the hub sends them under", async () => {
    // Arrange
    vi.mocked(issueRoomTicket).mockResolvedValue('ticket-1');
    const events = recordingEvents();
    await connectToRoom('room-1', events, new AbortController().signal);

    // Act
    for (const name of ['Joined', 'ParticipantsChanged', 'DescriptionReceived', 'IceCandidateReceived', 'Removed']) {
      hub.connection.handlers.get(name)?.(name);
    }
    hub.connection.closeHandler?.(new Error("Server returned an error on close: 'HubException: interview.room_full'"));

    // Assert
    expect(events.joined).toHaveBeenCalledWith('Joined');
    expect(events.participantsChanged).toHaveBeenCalledWith('ParticipantsChanged');
    expect(events.descriptionReceived).toHaveBeenCalledWith('DescriptionReceived');
    expect(events.iceCandidateReceived).toHaveBeenCalledWith('IceCandidateReceived');
    expect(events.removed).toHaveBeenCalledWith('Removed');
    expect(events.closed).toHaveBeenCalledWith('interview.room_full');
  });

  it('should renew with a fresh ticket and call each hub method by its name', async () => {
    // Arrange
    vi.mocked(issueRoomTicket).mockResolvedValueOnce('ticket-1').mockResolvedValueOnce('ticket-2');
    const room = await connectToRoom('room-1', recordingEvents(), new AbortController().signal);
    const offer = { type: 'offer' as const, sdp: 'v=0' };
    const candidate = { candidate: 'candidate:1', sdpMid: '0', sdpMLineIndex: 0, usernameFragment: null };

    // Act
    await room.renewAccess();
    await room.sendDescription('session-2', offer);
    await room.sendIceCandidate('session-2', candidate);
    await room.setCameraOn(false);
    await room.setSharingScreen(true);
    await room.leave();

    // Assert
    expect(hub.connection.invoke).toHaveBeenCalledWith('RenewAccess', 'ticket-2');
    expect(hub.connection.invoke).toHaveBeenCalledWith('SendDescription', 'session-2', offer);
    expect(hub.connection.invoke).toHaveBeenCalledWith('SendIceCandidate', 'session-2', candidate);
    expect(hub.connection.invoke).toHaveBeenCalledWith('SetCameraOn', false);
    expect(hub.connection.invoke).toHaveBeenCalledWith('SetSharingScreen', true);
    expect(hub.connection.invoke).toHaveBeenCalledWith('Leave');
  });
});
