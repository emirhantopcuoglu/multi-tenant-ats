import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CallSession,
  PICTURE_UPLOAD_BPS,
  RECONNECT_DELAYS_MS,
  RENEW_INTERVAL_MS,
  RENEW_RETRY_MS,
  type CallState,
} from './callSession';
import type { PeerLink, PeerLinkOptions } from './peerLink';
import type { RoomHub, RoomHubEvents, RoomParticipant, SeatClaim } from './roomHub';

const relay = { urls: ['turn:turn.test:3478'], username: 'u', credential: 'c' };
const me: RoomParticipant = {
  sessionId: 'session-b',
  role: 'Candidate',
  name: 'Deniz Aksoy',
  isConnected: true,
  isCameraOn: false,
  isSharingScreen: false,
};
const interviewer: RoomParticipant = { ...me, sessionId: 'session-a', role: 'Interviewer', name: 'Selin Kaya' };
const otherInterviewer: RoomParticipant = { ...me, sessionId: 'session-c', role: 'Interviewer', name: 'Mert Demir' };
const camera = fakeCamera();
const sharedScreen = { kind: 'video' } as MediaStreamTrack;
const offer = { type: 'offer' as const, sdp: 'sdp' };

/* A camera the browser can stop for a while and give back. */
function fakeCamera() {
  const state = { kind: 'video', muted: false };
  const track = Object.assign(new EventTarget(), state) as unknown as MediaStreamTrack & typeof state;
  const setMuted = (isMuted: boolean) => {
    track.muted = isMuted;
    track.dispatchEvent(new Event(isMuted ? 'mute' : 'unmute'));
  };
  return Object.assign(track, { setMuted });
}

interface FakeLink extends PeerLink {
  options: PeerLinkOptions;
}

function fakeHub() {
  return {
    sendDescription: vi.fn(async () => undefined),
    sendIceCandidate: vi.fn(async () => undefined),
    setCameraOn: vi.fn(async () => undefined),
    setSharingScreen: vi.fn(async () => undefined),
    renewAccess: vi.fn(async () => true),
    leave: vi.fn(async () => undefined),
    stop: vi.fn(async () => undefined),
  };
}

function refusedWith(code: string) {
  return new AxiosError('Conflict', '409', undefined, undefined, {
    status: 409,
    statusText: 'Conflict',
    data: { code },
    headers: {},
    config: { headers: new AxiosHeaders() },
  });
}

// connect gets the attempt number, counting from 1.
function setUp(
  connect?: (attempt: number) => Promise<RoomHub>,
  isMovingHere = false,
  video: MediaStreamTrack | null = null,
) {
  const hub = fakeHub();
  const links: FakeLink[] = [];
  const states: CallState[] = [];
  const claims: SeatClaim[] = [];
  const resumes: (string | null)[] = [];
  let events!: RoomHubEvents;
  let connectSignal!: AbortSignal;
  const session = new CallSession(
    {
      connect: (received, signal, claim) => {
        events = received;
        connectSignal = signal;
        claims.push(claim);
        resumes.push(claim.resumeSessionId);
        return connect ? connect(resumes.length) : Promise.resolve(hub);
      },
      createLink: (options) => {
        const link: FakeLink = {
          options,
          acceptDescription: vi.fn(async () => undefined),
          acceptCandidate: vi.fn(async () => undefined),
          setLocalTrack: vi.fn(async () => undefined),
          setPictureLimit: vi.fn(async () => undefined),
          sendChat: vi.fn(),
          close: vi.fn(),
        };
        links.push(link);
        return link;
      },
      onChange: (state) => states.push(state),
    },
    { audio: null, video },
    isMovingHere,
  );
  const join = (participants: RoomParticipant[], version = 1) =>
    events.joined(me.sessionId, { version, participants }, relay);
  return {
    session, hub, links, states, claims, resumes, join,
    events: () => events,
    connectSignal: () => connectSignal,
    last: () => states.at(-1)!,
  };
}

describe('CallSession', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  describe('the chat', () => {
    const messagesIn = (state: CallState) => (state.status === 'joined' ? state.messages : null);

    async function joined() {
      const call = setUp();
      await call.session.start();
      call.join([me, interviewer, otherInterviewer]);
      return call;
    }

    it('should send a message to everyone and show it as own', async () => {
      const call = await joined();

      call.session.sendChat('merhaba');

      for (const link of call.links) expect(link.sendChat).toHaveBeenCalledExactlyOnceWith('merhaba');
      expect(messagesIn(call.last())).toMatchObject([{ sender: null, text: 'merhaba' }]);
    });

    it('should name the sender by the link the message came through', async () => {
      const call = await joined();

      call.links[1].options.onChatMessage('Selin Kaya: merhaba');

      expect(messagesIn(call.last())).toMatchObject([
        { sender: { name: 'Mert Demir', role: 'Interviewer' }, text: 'Selin Kaya: merhaba' },
      ]);
    });

    it('should keep the messages of someone who left, and take no more from them', async () => {
      const call = await joined();
      call.links[0].options.onChatMessage('görüşürüz');

      call.events().participantsChanged({ version: 2, participants: [me, otherInterviewer] });
      call.links[0].options.onChatMessage('hâlâ buradayım');

      expect(messagesIn(call.last())).toMatchObject([{ sender: { name: 'Selin Kaya' }, text: 'görüşürüz' }]);
    });
  });

  it('should open one link per other participant, through the relay it was given', async () => {
    const call = setUp();
    await call.session.start();

    call.join([me, interviewer, otherInterviewer]);

    expect(call.links).toHaveLength(2);
    expect(call.links[0].options.iceServers).toEqual([relay]);
    expect(call.last()).toMatchObject({
      status: 'joined',
      peers: [
        { sessionId: 'session-a', role: 'Interviewer', name: 'Selin Kaya' },
        { sessionId: 'session-c', role: 'Interviewer', name: 'Mert Demir' },
      ],
    });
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
    expect(call.last()).toEqual({ status: 'joined', peers: [], messages: [], isReconnecting: false });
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

    call.session.setLocalTrack('video', camera);

    for (const link of call.links) expect(link.setLocalTrack).toHaveBeenCalledWith('video', camera);
  });

  it('should send a shared screen in place of the camera, and the camera again afterwards', async () => {
    const call = setUp(undefined, false, camera);
    await call.session.start();
    call.join([me, interviewer, otherInterviewer]);
    const lastPictures = () => call.links.map((link) => vi.mocked(link.setLocalTrack).mock.lastCall);

    call.session.setSharedScreen(sharedScreen);
    expect(lastPictures()).toEqual([['video', sharedScreen], ['video', sharedScreen]]);

    call.session.setSharedScreen(null);
    expect(lastPictures()).toEqual([['video', camera], ['video', camera]]);
  });

  it('should keep sending the screen while the camera is turned off or on', async () => {
    const call = setUp(undefined, false, camera);
    await call.session.start();
    call.join([me, interviewer]);
    call.session.setSharedScreen(sharedScreen);

    call.session.setLocalTrack('video', null);
    expect(call.links[0].setLocalTrack).toHaveBeenLastCalledWith('video', sharedScreen);

    const otherCamera = fakeCamera();
    call.session.setLocalTrack('video', otherCamera);
    call.session.setSharedScreen(null);
    expect(call.links[0].setLocalTrack).toHaveBeenLastCalledWith('video', otherCamera);
  });

  it('should show the screen to someone who joins while it is shared', async () => {
    const call = setUp(undefined, false, camera);
    await call.session.start();
    call.join([me]);
    call.session.setSharedScreen(sharedScreen);

    call.events().participantsChanged({ version: 2, participants: [me, interviewer] });

    expect(call.links[0].options.localTracks.video).toBe(sharedScreen);
  });

  it('should tell the others when it shares the screen, also when that began before joining', async () => {
    const call = setUp();
    call.session.setSharedScreen(sharedScreen);
    await call.session.start();
    expect(call.hub.setSharingScreen).not.toHaveBeenCalled();

    call.join([me, interviewer]);
    call.session.setSharedScreen(null);
    await vi.advanceTimersByTimeAsync(0);

    expect(call.hub.setSharingScreen.mock.calls).toEqual([[true], [false]]);
  });

  it('should split what one person may upload between the others, and share again when that changes', async () => {
    const call = setUp();
    await call.session.start();
    const limitsWith = (version: number, participants: RoomParticipant[]) => {
      call.events().participantsChanged({ version, participants });
      return call.links.map((link) => vi.mocked(link.setPictureLimit).mock.lastCall?.[0]);
    };
    call.join([me]);

    expect(limitsWith(2, [me, interviewer])).toEqual([PICTURE_UPLOAD_BPS]);
    expect(limitsWith(3, [me, interviewer, otherInterviewer])).toEqual([PICTURE_UPLOAD_BPS / 2, PICTURE_UPLOAD_BPS / 2]);
    expect(limitsWith(4, [me, interviewer])[0]).toBe(PICTURE_UPLOAD_BPS);
  });

  it('should pass on whose picture is paused', async () => {
    const call = setUp();
    await call.session.start();
    call.join([me, interviewer, otherInterviewer]);

    call.links[0].options.onPicturePauses({ isOwnPaused: true, isTheirsPaused: false });
    call.links[1].options.onPicturePauses({ isOwnPaused: false, isTheirsPaused: true });

    expect(call.last()).toMatchObject({
      peers: [
        { isOwnPicturePaused: true, isPicturePaused: false },
        { isOwnPicturePaused: false, isPicturePaused: true },
      ],
    });
  });

  it('should pass on how good the line to each of the others is', async () => {
    const call = setUp();
    await call.session.start();
    call.join([me, interviewer, otherInterviewer]);

    call.links[1].options.onQualityChange('weak');

    expect(call.last()).toMatchObject({ peers: [{ quality: null }, { quality: 'weak' }] });
  });

  it('should tell the others whether its camera is on, on joining and when that changes', async () => {
    const call = setUp(undefined, false, camera);
    await call.session.start();
    call.join([me, interviewer]);
    await vi.advanceTimersByTimeAsync(0);
    expect(call.hub.setCameraOn.mock.calls).toEqual([[true]]);

    call.session.setLocalTrack('video', null);
    call.session.setLocalTrack('audio', null);
    await vi.advanceTimersByTimeAsync(0);

    expect(call.hub.setCameraOn.mock.calls).toEqual([[true], [false]]);
  });

  // A phone does this while the person is in another app; the others would look at a frozen face.
  it.each(['on from the start', 'turned on during the call'])(
    'should tell the others while the browser has stopped a camera that was %s',
    async (when) => {
      const phoneCamera = fakeCamera();
      const isOnFromTheStart = when === 'on from the start';
      const call = setUp(undefined, false, isOnFromTheStart ? phoneCamera : null);
      await call.session.start();
      call.join([me, interviewer]);
      if (!isOnFromTheStart) call.session.setLocalTrack('video', phoneCamera);
      await vi.advanceTimersByTimeAsync(0);
      call.hub.setCameraOn.mockClear();

      phoneCamera.setMuted(true);
      phoneCamera.setMuted(false);
      await vi.advanceTimersByTimeAsync(0);

      expect(call.hub.setCameraOn.mock.calls).toEqual([[false], [true]]);
    },
  );

  it('should not say that a camera is on that the browser had stopped before the call', async () => {
    const phoneCamera = fakeCamera();
    phoneCamera.setMuted(true);
    const call = setUp(undefined, false, phoneCamera);
    await call.session.start();

    call.join([me, interviewer]);
    await vi.advanceTimersByTimeAsync(0);

    expect(call.hub.setCameraOn.mock.calls).toEqual([[false]]);
  });

  it('should say nothing about devices that are turned off because the call ended', async () => {
    const call = setUp(undefined, false, camera);
    await call.session.start();
    call.join([me, interviewer]);
    await vi.advanceTimersByTimeAsync(0);

    call.events().removed('Ended');
    call.session.setLocalTrack('video', null);
    await vi.advanceTimersByTimeAsync(0);

    expect(call.hub.setCameraOn).toHaveBeenCalledTimes(1);
  });

  it('should pass on whose camera is on', async () => {
    const call = setUp();
    await call.session.start();

    call.join([me, { ...interviewer, isCameraOn: true }, otherInterviewer]);

    expect(call.last()).toMatchObject({ peers: [{ isCameraOn: true }, { isCameraOn: false }] });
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
    const call = setUp(() => Promise.reject(refusedWith('interview.room_not_open')));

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
    // It took the seat on opening, so it gives it up before closing.
    await vi.waitFor(() => expect(call.hub.stop).toHaveBeenCalled());
    expect(call.hub.leave).toHaveBeenCalled();
    expect(call.last()).toEqual({ status: 'ended', reason: 'left' });
  });

  it('should tell the server when leaving on purpose, so the seat is freed at once', async () => {
    const call = setUp();
    await call.session.start();
    call.join([me, interviewer]);

    call.session.leave();

    await vi.waitFor(() => expect(call.hub.stop).toHaveBeenCalled());
    expect(call.hub.leave).toHaveBeenCalled();
    expect(call.hub.leave.mock.invocationCallOrder[0]).toBeLessThan(call.hub.stop.mock.invocationCallOrder[0]);
  });

  it('should not claim to leave when the server ended the call', async () => {
    const call = setUp();
    await call.session.start();
    call.join([me, interviewer]);

    call.events().closed('interview.room_full');

    await vi.waitFor(() => expect(call.hub.stop).toHaveBeenCalled());
    expect(call.hub.leave).not.toHaveBeenCalled();
  });

  it('should move the call here only on its first connection', async () => {
    const call = setUp(undefined, true);
    await call.session.start();
    call.join([me, interviewer]);

    call.events().closed(null);
    await vi.advanceTimersByTimeAsync(0);

    expect(call.claims).toEqual([
      { resumeSessionId: null, isMovingHere: true },
      { resumeSessionId: me.sessionId, isMovingHere: false },
    ]);
  });

  it('should say why the server sent it out, and not take the close that follows for a drop', async () => {
    const call = setUp();
    await call.session.start();
    call.join([me, interviewer]);

    call.events().removed('Cancelled');
    call.events().closed(null);
    await vi.advanceTimersByTimeAsync(RECONNECT_DELAYS_MS[1]);

    expect(call.last()).toEqual({ status: 'ended', reason: 'cancelled' });
    expect(call.resumes).toHaveLength(1);
    expect(call.links[0].close).toHaveBeenCalled();
    await vi.waitFor(() => expect(call.hub.stop).toHaveBeenCalled());
    expect(call.hub.leave).not.toHaveBeenCalled();
  });

  it('should stop when the call is open in another tab, so the person can choose to move it', async () => {
    const call = setUp();
    await call.session.start();

    call.events().closed('interview.room_joined_elsewhere');

    expect(call.last()).toEqual({ status: 'ended', reason: 'elsewhere' });
  });

  it('should keep the link of someone whose seat the server is holding', async () => {
    const call = setUp();
    await call.session.start();
    call.join([me, interviewer]);

    call.events().participantsChanged({ version: 2, participants: [me, { ...interviewer, isConnected: false }] });

    expect(call.links[0].close).not.toHaveBeenCalled();
    expect(call.last()).toMatchObject({ peers: [{ sessionId: interviewer.sessionId, isConnected: false }] });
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

  describe('when the connection to the server drops', () => {
    it('should keep the links and come back with the same session', async () => {
      const call = setUp();
      await call.session.start();
      call.join([me, interviewer]);

      call.events().closed(null);
      expect(call.last()).toMatchObject({ status: 'joined', isReconnecting: true });
      await vi.advanceTimersByTimeAsync(0);
      call.join([me, interviewer], 2);

      expect(call.resumes).toEqual([null, me.sessionId]);
      expect(call.links).toHaveLength(1);
      expect(call.links[0].close).not.toHaveBeenCalled();
      expect(call.last()).toMatchObject({ status: 'joined', isReconnecting: false });
    });

    it('should send what the links say meanwhile over the new connection', async () => {
      const hubs = [fakeHub(), fakeHub()];
      const call = setUp((attempt) => Promise.resolve(hubs[attempt - 1]));
      await call.session.start();
      call.join([me, interviewer]);

      const whenSent = vi.fn();
      call.events().closed(null);
      void call.links[0].options.sendDescription(offer).then(whenSent);
      await Promise.resolve();
      expect(whenSent).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(0);

      await vi.waitFor(() => expect(whenSent).toHaveBeenCalledOnce());
      expect(hubs[1].sendDescription).toHaveBeenCalledWith(interviewer.sessionId, offer);
      expect(hubs[0].sendDescription).not.toHaveBeenCalled();
    });

    it('should tell the camera state again after a return, since the last change may have been lost', async () => {
      // Arrange: the camera goes off just as the connection dies, so the server never hears of it.
      const hubs = [fakeHub(), fakeHub()];
      const call = setUp((attempt) => Promise.resolve(hubs[attempt - 1]), false, camera);
      await call.session.start();
      call.join([me, interviewer]);
      await vi.advanceTimersByTimeAsync(0);
      hubs[0].setCameraOn.mockRejectedValue(new Error('the connection is closed'));
      call.session.setLocalTrack('video', null);
      await vi.advanceTimersByTimeAsync(0);

      // Act
      call.events().closed(null);
      await vi.advanceTimersByTimeAsync(0);
      call.join([me, interviewer], 2);
      await vi.advanceTimersByTimeAsync(0);

      // Assert
      expect(hubs[1].setCameraOn.mock.calls).toEqual([[false]]);
    });

    it('should start every link again when it comes back with a new session', async () => {
      const call = setUp();
      await call.session.start();
      call.join([me, interviewer], 5);

      call.events().closed(null);
      await vi.advanceTimersByTimeAsync(0);
      // A restarted server counts its list versions from the start again.
      const newMe = { ...me, sessionId: 'session-d' };
      call.events().joined(newMe.sessionId, { version: 1, participants: [newMe, interviewer] }, relay);

      expect(call.links[0].close).toHaveBeenCalled();
      expect(call.links).toHaveLength(2);
      expect(call.links[1].options.isPolite).toBe(false);
    });

    it('should ignore a late close from the connection it replaced', async () => {
      const call = setUp();
      await call.session.start();
      call.join([me, interviewer]);
      const dropped = call.events();

      dropped.closed(null);
      await vi.advanceTimersByTimeAsync(0);
      call.join([me, interviewer], 2);
      dropped.closed(null);

      expect(call.last()).toMatchObject({ status: 'joined', isReconnecting: false });
      expect(call.resumes).toHaveLength(2);
    });

    it('should give up once the held seat can no longer be waiting', async () => {
      const firstHub = fakeHub();
      const call = setUp((attempt) => (attempt === 1 ? Promise.resolve(firstHub) : Promise.reject(new Error('offline'))));
      await call.session.start();
      call.join([me, interviewer]);

      call.events().closed(null);
      const allTheWaiting = RECONNECT_DELAYS_MS.reduce((total, delay) => total + delay, 0);
      await vi.advanceTimersByTimeAsync(allTheWaiting - 1);
      expect(call.last()).toMatchObject({ status: 'joined', isReconnecting: true });
      await vi.advanceTimersByTimeAsync(1);

      expect(call.resumes).toHaveLength(1 + RECONNECT_DELAYS_MS.length);
      expect(call.last()).toEqual({ status: 'ended', reason: 'lost' });
      expect(call.links[0].close).toHaveBeenCalled();
    });

    it('should get all its tries back each time it returns', async () => {
      const call = setUp();
      await call.session.start();
      call.join([me, interviewer]);

      for (let drop = 1; drop <= RECONNECT_DELAYS_MS.length + 1; drop++) {
        call.events().closed(null);
        await vi.advanceTimersByTimeAsync(Math.max(...RECONNECT_DELAYS_MS));
        call.join([me, interviewer], drop + 1);
      }

      expect(call.last()).toMatchObject({ status: 'joined', isReconnecting: false });
    });

    it('should keep a single renewal going across a return', async () => {
      const call = setUp();
      await call.session.start();
      call.join([me, interviewer]);

      call.events().closed(null);
      await vi.advanceTimersByTimeAsync(0);
      call.join([me, interviewer], 2);
      await vi.advanceTimersByTimeAsync(RENEW_INTERVAL_MS);

      expect(call.hub.renewAccess).toHaveBeenCalledOnce();
    });

    it('should stop trying when the server refuses the return', async () => {
      const firstHub = fakeHub();
      const call = setUp((attempt) =>
        attempt === 1 ? Promise.resolve(firstHub) : Promise.reject(refusedWith('interview.room_not_open')),
      );
      await call.session.start();
      call.join([me, interviewer]);

      call.events().closed(null);
      await vi.advanceTimersByTimeAsync(RECONNECT_DELAYS_MS[1]);

      expect(call.resumes).toHaveLength(2);
      expect(call.last()).toEqual({ status: 'ended', reason: 'notOpen' });
    });

    it('should not retry for ever when each new connection drops again at once', async () => {
      const call = setUp();
      await call.session.start();
      call.join([me, interviewer]);

      for (let drop = 0; drop <= RECONNECT_DELAYS_MS.length; drop++) {
        call.events().closed(null);
        await vi.advanceTimersByTimeAsync(Math.max(...RECONNECT_DELAYS_MS));
      }

      expect(call.last()).toEqual({ status: 'ended', reason: 'lost' });
    });
  });
});
