import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CallSession, RENEW_INTERVAL_MS, RENEW_RETRY_MS, type CallState } from './callSession';
import type { PeerLink, PeerLinkOptions } from './peerLink';
import type { RoomHub, RoomHubEvents, RoomParticipant } from './roomHub';

const relay = { urls: ['turn:turn.test:3478'], username: 'u', credential: 'c' };
const me: RoomParticipant = { sessionId: 'session-b', role: 'Candidate' };
const interviewer: RoomParticipant = { sessionId: 'session-a', role: 'Interviewer' };
const otherInterviewer: RoomParticipant = { sessionId: 'session-c', role: 'Interviewer' };
const offer = { type: 'offer' as const, sdp: 'sdp' };

interface FakeLink extends PeerLink {
  options: PeerLinkOptions;
}

function setUp(connect?: () => Promise<RoomHub>) {
  const hub = {
    sendDescription: vi.fn(async () => undefined),
    sendIceCandidate: vi.fn(async () => undefined),
    renewAccess: vi.fn(async () => true),
    stop: vi.fn(async () => undefined),
  };
  const links: FakeLink[] = [];
  const states: CallState[] = [];
  let events!: RoomHubEvents;
  let connectSignal!: AbortSignal;
  const session = new CallSession(
    {
      connect: (received, signal) => {
        events = received;
        connectSignal = signal;
        return connect ? connect() : Promise.resolve(hub);
      },
      createLink: (options) => {
        const link: FakeLink = {
          options,
          acceptDescription: vi.fn(async () => undefined),
          acceptCandidate: vi.fn(async () => undefined),
          setLocalTrack: vi.fn(async () => undefined),
          close: vi.fn(),
        };
        links.push(link);
        return link;
      },
      onChange: (state) => states.push(state),
    },
    { audio: null, video: null },
  );
  const join = (participants: RoomParticipant[], version = 1) =>
    events.joined(me.sessionId, { version, participants }, relay);
  return {
    session, hub, links, states, join,
    events: () => events,
    connectSignal: () => connectSignal,
    last: () => states.at(-1)!,
  };
}

describe('CallSession', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('should open one link per other participant, through the relay it was given', async () => {
    const call = setUp();
    await call.session.start();

    call.join([me, interviewer, otherInterviewer]);

    expect(call.links).toHaveLength(2);
    expect(call.links[0].options.iceServers).toEqual([relay]);
    expect(call.last()).toMatchObject({ status: 'joined', peers: [{ sessionId: 'session-a' }, { sessionId: 'session-c' }] });
  });

  it('should settle who gives way by comparing session ids', async () => {
    const call = setUp();
    await call.session.start();

    call.join([me, interviewer, otherInterviewer]);

    // session-b is after session-a and before session-c.
    expect(call.links.map((link) => link.options.isPolite)).toEqual([false, true]);
  });

  it('should ignore a list older than the one it has', async () => {
    const call = setUp();
    await call.session.start();
    call.join([me, interviewer], 3);

    call.events().participantsChanged({ version: 2, participants: [me] });

    expect(call.links[0].close).not.toHaveBeenCalled();
  });

  it('should close the link of someone who left and drop their late messages', async () => {
    const call = setUp();
    await call.session.start();
    call.join([me, interviewer]);

    call.events().participantsChanged({ version: 2, participants: [me] });
    call.events().descriptionReceived(interviewer.sessionId, offer);

    expect(call.links[0].close).toHaveBeenCalled();
    expect(call.links).toHaveLength(1);
    expect(call.links[0].acceptDescription).not.toHaveBeenCalled();
    expect(call.last()).toEqual({ status: 'joined', peers: [] });
  });

  it('should take a message from someone the list does not show yet', async () => {
    const call = setUp();
    await call.session.start();
    call.join([me]);

    call.events().descriptionReceived(otherInterviewer.sessionId, offer);

    expect(call.links).toHaveLength(1);
    expect(call.links[0].acceptDescription).toHaveBeenCalledWith(offer);
  });

  it('should send what a link has to say to that participant only', async () => {
    const call = setUp();
    await call.session.start();
    call.join([me, interviewer]);

    call.links[0].options.sendDescription(offer);
    await vi.waitFor(() => expect(call.hub.sendDescription).toHaveBeenCalledWith(interviewer.sessionId, offer));
  });

  it('should hand device changes to every link', async () => {
    const call = setUp();
    await call.session.start();
    call.join([me, interviewer, otherInterviewer]);
    const camera = { kind: 'video' } as MediaStreamTrack;

    call.session.setLocalTrack('video', camera);

    for (const link of call.links) expect(link.setLocalTrack).toHaveBeenCalledWith('video', camera);
  });

  it('should renew its access every ten minutes and retry soon after a failure', async () => {
    const call = setUp();
    await call.session.start();
    call.join([me]);
    call.hub.renewAccess.mockRejectedValueOnce(new Error('offline'));

    await vi.advanceTimersByTimeAsync(RENEW_INTERVAL_MS);
    expect(call.hub.renewAccess).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(RENEW_RETRY_MS);
    expect(call.hub.renewAccess).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(RENEW_INTERVAL_MS - 1);
    expect(call.hub.renewAccess).toHaveBeenCalledTimes(2);
  });

  it('should close every link and the connection on leaving, and stop renewing', async () => {
    const call = setUp();
    await call.session.start();
    call.join([me, interviewer]);

    call.session.leave();
    await vi.advanceTimersByTimeAsync(RENEW_INTERVAL_MS);

    expect(call.links[0].close).toHaveBeenCalled();
    expect(call.hub.stop).toHaveBeenCalled();
    expect(call.hub.renewAccess).not.toHaveBeenCalled();
    expect(call.last()).toEqual({ status: 'ended', reason: 'left' });
  });

  it('should say why the server closed the call', async () => {
    const call = setUp();
    await call.session.start();

    call.events().closed('interview.room_full');

    expect(call.last()).toEqual({ status: 'ended', reason: 'full' });
  });

  it('should say why the ticket was refused', async () => {
    const refused = new AxiosError('Conflict', '409', undefined, undefined, {
      status: 409,
      statusText: 'Conflict',
      data: { code: 'interview.room_not_open' },
      headers: {},
      config: { headers: new AxiosHeaders() },
    });
    const call = setUp(() => Promise.reject(refused));

    await call.session.start();

    expect(call.last()).toEqual({ status: 'ended', reason: 'notOpen' });
  });

  it('should cancel the attempt and close a connection that opens after the user already left', async () => {
    let open!: () => void;
    const call = setUp(() => new Promise((resolve) => (open = () => resolve(call.hub))));
    const starting = call.session.start();

    call.session.leave();
    open();
    await starting;

    expect(call.connectSignal().aborted).toBe(true);
    expect(call.hub.stop).toHaveBeenCalled();
    expect(call.last()).toEqual({ status: 'ended', reason: 'left' });
  });

  it('should keep the first reason a call ended', async () => {
    const call = setUp();
    await call.session.start();
    call.join([me, interviewer]);

    call.session.leave();
    // Stopping the connection fires its close event, with no error.
    call.events().closed(null);

    expect(call.states.filter((state) => state.status === 'ended')).toEqual([{ status: 'ended', reason: 'left' }]);
  });
});
