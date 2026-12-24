import { execFileSync } from 'node:child_process';
import {
  expect, test, type APIRequestContext, type Browser, type Locator, type Page, type WebSocketRoute,
} from '@playwright/test';
import {
  bookOpenInterview, cancelInterview, inviteColleague, signUpCandidate, type Account,
} from './interviewRoom';
import { putOnOwnLine } from './networkLine';

// Chromium's built-in fake camera and microphone, allowed without a prompt.
test.use({ launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } });

// Playwright leaves the windows a test opened itself running, and with them their calls.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

// The e2e code is type-checked without the DOM library; these are the parts of the page it reads.
interface DeviceTrack {
  kind: string;
  readyState: 'live' | 'ended';
}

interface PageWithDevices {
  navigator: { mediaDevices: { getUserMedia(constraints: unknown): Promise<{ getTracks(): DeviceTrack[] }> } };
  openedTracks: DeviceTrack[];
}

/* Runs in the page. It doesn't show whether a device is still on, so every track it opens is kept. */
function keepOpenedTracks() {
  const page = globalThis as unknown as PageWithDevices;
  const { mediaDevices } = page.navigator;
  const open = mediaDevices.getUserMedia.bind(mediaDevices);
  page.openedTracks = [];
  mediaDevices.getUserMedia = async (constraints) => {
    const stream = await open(constraints);
    page.openedTracks.push(...stream.getTracks());
    return stream;
  };
}

function devicesOn(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    (globalThis as unknown as PageWithDevices).openedTracks
      .filter((track) => track.readyState === 'live')
      .map((track) => track.kind)
      .sort(),
  );
}

/* The page turns its devices off just after it shows that the call is over. */
async function expectDevicesOff(page: Page) {
  await expect.poll(() => devicesOn(page)).toEqual([]);
}

interface CallStats {
  type: string;
  kind?: string;
  timestamp: number;
  packetsReceived: number;
}

interface CallConnection {
  connectionState: string;
  getStats(): Promise<Map<string, CallStats>>;
  getSenders(): { track: { kind: string } | null; getParameters(): { encodings: { maxBitrate?: number }[] } }[];
}

interface PageWithConnections {
  RTCPeerConnection: new (...settings: unknown[]) => CallConnection;
  openedConnections: CallConnection[];
}

/* Runs in the page. It doesn't show whether a voice arrives, so every connection is kept to be asked. */
function keepOpenedConnections() {
  const page = globalThis as unknown as PageWithConnections;
  page.openedConnections = [];
  page.RTCPeerConnection = class extends page.RTCPeerConnection {
    constructor(...settings: unknown[]) {
      super(...settings);
      page.openedConnections.push(this);
    }
  };
}

/* Measured over two seconds; a voice that arrives whole is 50 packets a second. */
function voicePacketsPerSecond(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const [connection] = (globalThis as unknown as PageWithConnections).openedConnections;
    const heardVoice = async () => {
      const stats = [...(await connection.getStats()).values()];
      return stats.find(({ type, kind }) => type === 'inbound-rtp' && kind === 'audio')!;
    };
    const before = await heardVoice();
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    const after = await heardVoice();
    return ((after.packetsReceived - before.packetsReceived) * 1_000) / (after.timestamp - before.timestamp);
  });
}

/* The most its picture may take of the upload, on the way to each of the others. */
function pictureLimits(page: Page): Promise<(number | undefined)[]> {
  return page.evaluate(() =>
    (globalThis as unknown as PageWithConnections).openedConnections
      .filter(({ connectionState }) => connectionState === 'connected')
      .flatMap((connection) => connection.getSenders())
      .filter(({ track }) => track?.kind === 'video')
      .map((sender) => sender.getParameters().encodings[0].maxBitrate),
  );
}

/* Everything it tells the others through the server about how to reach it. */
function keepSentAddresses(page: Page): string[] {
  const addresses: string[] = [];
  page.on('websocket', (socket) =>
    socket.on('framesent', ({ payload }) => {
      addresses.push(...(payload.toString().match(/candidate:[^"\\]+/g) ?? []));
    }),
  );
  return addresses;
}

async function signedInPage(browser: Browser, baseURL: string, loginPath: string, account: Account): Promise<Page> {
  const context = await browser.newContext({ baseURL, locale: 'en-US', permissions: ['camera', 'microphone'] });
  await context.addInitScript(keepOpenedTracks);
  const page = await context.newPage();
  await page.goto(loginPath);
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password').fill(account.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/login/);
  return page;
}

interface PlayingVideo {
  videoWidth: number;
  currentTime: number;
  srcObject: { getAudioTracks(): unknown[]; isFromBeforeTheDrop?: boolean };
}

const videoIn = (tile: Locator) => tile.locator('video');

/* Frames from the other side are playing, with their voice on the same stream. */
async function expectLiveMedia(tile: Locator) {
  const video = videoIn(tile);
  await expect(tile.getByText('Connecting…')).toBeHidden({ timeout: 20_000 });
  await expect
    .poll(() => video.evaluate((element) => (element as unknown as PlayingVideo).videoWidth), { timeout: 20_000 })
    .toBeGreaterThan(0);
  const audioTracks = await video.evaluate(
    (element) => (element as unknown as PlayingVideo).srcObject.getAudioTracks().length,
  );
  expect(audioTracks).toBe(1);
}

async function expectNewFrames(tile: Locator) {
  const playedTo = () => videoIn(tile).evaluate((element) => (element as unknown as PlayingVideo).currentTime);
  const playedSoFar = await playedTo();
  await expect.poll(playedTo).toBeGreaterThan(playedSoFar);
}

async function signInBoth(browser: Browser, request: APIRequestContext, baseURL: string) {
  const booked = await bookOpenInterview(request, baseURL);
  const candidate = await signedInPage(browser, baseURL, '/candidate/login', booked.candidate);
  const interviewer = await signedInPage(browser, baseURL, '/login', booked.interviewer);
  return { roomToken: booked.roomToken, candidate, interviewer };
}

/* Returns the picture each of them sees of the other, once both are live. */
async function joinBoth(roomToken: string, candidate: Page, interviewer: Page): Promise<Locator[]> {
  for (const page of [candidate, interviewer]) {
    await page.goto(`/interview-room/${roomToken}`);
    await page.getByRole('button', { name: 'Join the call' }).click();
  }
  const tiles = [
    candidate.getByRole('region', { name: 'Interviewer' }),
    interviewer.getByRole('region', { name: 'Candidate' }),
  ];
  for (const tile of tiles) await expectLiveMedia(tile);
  return tiles;
}

async function expectCallIsBack(tiles: Locator[]) {
  for (const tile of tiles) {
    await expectLiveMedia(tile);
    await expectNewFrames(tile);
  }
}

/* By the names docker-compose.yml gives them. */
function restart(container: 'ats-coturn' | 'ats-api') {
  execFileSync('docker', ['restart', container]);
}

test('a candidate and an interviewer see and hear each other through the relay', async ({ browser, request, baseURL }) => {
  test.setTimeout(120_000);
  const booked = await bookOpenInterview(request, baseURL!);

  const candidate = await signedInPage(browser, baseURL!, '/candidate/login', booked.candidate);
  await candidate.goto('/candidate/interviews');
  await candidate.getByRole('button', { name: 'Join room' }).click();
  await expect(candidate.getByRole('heading', { name: 'Backend Developer' })).toBeVisible();
  await candidate.getByRole('button', { name: 'Test your connection' }).click();
  await expect(candidate.getByRole('status')).toHaveText('Your connection is good for the call.', { timeout: 30_000 });
  await candidate.getByRole('button', { name: 'Join the call' }).click();
  await expect(candidate.getByText('Waiting for the others to join…')).toBeVisible();

  const interviewer = await signedInPage(browser, baseURL!, '/login', booked.interviewer);
  await interviewer.goto(`/interview-room/${booked.roomToken}`);
  await interviewer.getByRole('button', { name: 'Join the call' }).click();

  const candidateTile = interviewer.getByRole('region', { name: 'Deniz Aksoy (Candidate)' });
  await expectLiveMedia(candidate.getByRole('region', { name: 'Selin Kaya (Interviewer)' }));
  await expectLiveMedia(candidateTile);
  await expect(candidateTile.getByText('Camera off')).toBeHidden();

  await candidate.getByRole('button', { name: 'Turn camera off' }).click();
  await expect(candidateTile.getByText('Camera off')).toBeVisible();
  await candidate.getByRole('button', { name: 'Turn camera on' }).click();
  await expect(candidateTile.getByText('Camera off')).toBeHidden();

  await interviewer.getByRole('button', { name: 'Leave the call' }).click();
  await expect(candidate.getByText('Waiting for the others to join…')).toBeVisible();
  await expectDevicesOff(interviewer);
  expect(await devicesOn(candidate)).toEqual(['audio', 'video']);
});

test('three interviewers and a candidate who join at once all see and hear each other', async ({ browser, request, baseURL }) => {
  test.setTimeout(180_000);
  const booked = await bookOpenInterview(request, baseURL!, [
    { firstName: 'Mert', lastName: 'Demir' },
    { firstName: 'Ece', lastName: 'Arslan' },
  ]);
  const people = [
    { name: 'Deniz Aksoy (Candidate)', loginPath: '/candidate/login', account: booked.candidate },
    { name: 'Selin Kaya (Interviewer)', loginPath: '/login', account: booked.interviewer },
    { name: 'Mert Demir (Interviewer)', loginPath: '/login', account: booked.colleagues[0] },
    { name: 'Ece Arslan (Interviewer)', loginPath: '/login', account: booked.colleagues[1] },
  ];
  const callers: { name: string; page: Page; sentAddresses: string[] }[] = [];
  for (const { name, loginPath, account } of people) {
    const page = await signedInPage(browser, baseURL!, loginPath, account);
    await page.context().addInitScript(keepOpenedConnections);
    const sentAddresses = keepSentAddresses(page);
    await page.goto(`/interview-room/${booked.roomToken}`);
    callers.push({ name, page, sentAddresses });
  }
  const tilesOf = (group: typeof callers) =>
    group.flatMap(({ page, name }) =>
      group.filter((other) => other.name !== name).map((other) => page.getByRole('region', { name: other.name })),
    );

  await Promise.all(callers.map(({ page }) => page.getByRole('button', { name: 'Join the call' }).click()));

  for (const tile of tilesOf(callers)) await expectLiveMedia(tile);
  for (const { page, sentAddresses } of callers) {
    await expect.poll(() => pictureLimits(page)).toEqual([400_000, 400_000, 400_000]);
    // Only the relay's address goes out, never where someone sits.
    expect(sentAddresses.length).toBeGreaterThan(0);
    for (const address of sentAddresses) expect(address).toMatch(/ typ relay raddr 0\.0\.0\.0 /);
  }

  const [leaving] = callers.splice(3);
  await leaving.page.getByRole('button', { name: 'Leave the call' }).click();

  for (const { page } of callers) {
    await expect(page.getByRole('region', { name: leaving.name })).toBeHidden();
    await expect.poll(() => pictureLimits(page)).toEqual([600_000, 600_000]);
  }
  for (const tile of tilesOf(callers)) await expectNewFrames(tile);
});

test('a shared screen comes in place of the camera, and the camera is back afterwards', async ({ browser, request, baseURL }) => {
  test.setTimeout(120_000);
  const { roomToken, candidate, interviewer } = await signInBoth(browser, request, baseURL!);
  const [interviewerTile, candidateTile] = await joinBoth(roomToken, candidate, interviewer);
  const pictureWidth = () =>
    videoIn(candidateTile).evaluate((element) => (element as unknown as PlayingVideo).videoWidth);
  const cameraWidth = await pictureWidth();

  await candidate.getByRole('button', { name: 'Turn camera off' }).click();
  await candidate.getByRole('button', { name: 'Share your screen' }).click();

  await expect(candidate.getByText("You're sharing your screen")).toBeVisible();
  await expect(candidateTile.getByText('Sharing their screen')).toBeVisible();
  await expect(candidateTile.getByText('Camera off')).toBeHidden();
  await expect.poll(pictureWidth, { timeout: 20_000 }).not.toBe(cameraWidth);
  await expectNewFrames(candidateTile);
  await expect(interviewer.getByRole('button', { name: 'Someone else is sharing their screen' })).toBeDisabled();

  await candidate.getByRole('button', { name: 'Turn camera on' }).click();
  await candidate.getByRole('button', { name: 'Stop sharing' }).click();

  await expect(candidateTile.getByText('Sharing their screen')).toBeHidden();
  await expect.poll(pictureWidth, { timeout: 20_000 }).toBe(cameraWidth);
  await expectNewFrames(candidateTile);
  await expectNewFrames(interviewerTile);
  expect(await devicesOn(candidate)).toEqual(['audio', 'video']);
});

/* Runs in the page. The first player with a voice never starts, as happens now and then on a phone. */
function breakFirstPlayer() {
  const player = (globalThis as unknown as { HTMLMediaElement: { prototype: PlayingVideo } }).HTMLMediaElement.prototype;
  const stream = Object.getOwnPropertyDescriptor(player, 'srcObject')!;
  let isBroken = false;
  Object.defineProperty(player, 'srcObject', {
    ...stream,
    set(this: { muted: boolean; autoplay: boolean }, value: unknown) {
      if (!this.muted && !isBroken) {
        this.autoplay = false;
        isBroken = true;
      }
      stream.set!.call(this, value);
    },
  });
}

test('a picture that never starts is noticed and brought back', async ({ browser, request, baseURL }) => {
  test.setTimeout(120_000);
  const { roomToken, candidate, interviewer } = await signInBoth(browser, request, baseURL!);
  await candidate.addInitScript(breakFirstPlayer);

  const tiles = await joinBoth(roomToken, candidate, interviewer);

  for (const tile of tiles) await expectNewFrames(tile);
});

test('they write to each other in the call, and the server sees none of it', async ({ browser, request, baseURL }) => {
  test.setTimeout(120_000);
  const { roomToken, candidate, interviewer } = await signInBoth(browser, request, baseURL!);
  const sentToServer: string[] = [];
  for (const page of [candidate, interviewer]) {
    page.on('websocket', (socket) => socket.on('framesent', ({ payload }) => sentToServer.push(payload.toString())));
  }
  await joinBoth(roomToken, candidate, interviewer);
  const write = async (page: Page, text: string) => {
    await page.getByRole('textbox', { name: 'Write a message' }).fill(text);
    await page.getByRole('textbox', { name: 'Write a message' }).press('Enter');
  };
  const code = 'const total = 1;\n<b>not bold</b>';

  await interviewer.getByRole('button', { name: 'Open the chat' }).click();
  await write(interviewer, code);
  await candidate.getByRole('button', { name: 'Open the chat, 1 new' }).click();
  const received = candidate.getByRole('log').getByRole('listitem');
  await expect(received).toContainText('Selin Kaya');
  expect(await received.innerText()).toContain(code);
  await write(candidate, 'thanks');
  await expect(interviewer.getByRole('log').getByText('thanks')).toBeVisible();

  await candidate.reload();
  await candidate.getByRole('button', { name: 'Join the call' }).click();
  await candidate.getByRole('button', { name: 'Open the chat' }).click();
  await expectLiveMedia(candidate.getByRole('region', { name: 'Interviewer' }));
  await expect(received).toHaveCount(0);
  await write(interviewer, 'welcome back');
  await expect(received).toContainText('welcome back');

  expect(sentToServer.length).toBeGreaterThan(0);
  for (const text of ['const total', 'thanks', 'welcome back']) expect(sentToServer.join()).not.toContain(text);
});

test('having the link is not enough to get in', async ({ browser, request, baseURL }) => {
  test.setTimeout(120_000);
  const booked = await bookOpenInterview(request, baseURL!);
  const link = `/interview-room/${booked.roomToken}`;
  const otherCandidate = await signUpCandidate(request, { firstName: 'Umut', lastName: 'Sahin' });
  // An admin of the same company, but not on this interview's panel.
  const admin = await inviteColleague(
    request, baseURL!, booked.companyAccessToken, { firstName: 'Mert', lastName: 'Demir' }, 'Admin');
  const joinButton = (page: Page) => page.getByRole('button', { name: 'Join the call' });

  const signedOut = await browser.newPage({ baseURL: baseURL!, locale: 'en-US' });
  await signedOut.goto(link);
  await expect(signedOut.getByRole('heading', { name: 'Sign in to open this room' })).toBeVisible();
  await expect(joinButton(signedOut)).toBeHidden();

  for (const [loginPath, account] of [['/candidate/login', otherCandidate.account], ['/login', admin]] as const) {
    const page = await signedInPage(browser, baseURL!, loginPath, account);
    await page.goto(link);
    await expect(page.getByRole('heading', { name: 'Room not found' })).toBeVisible();
    await expect(joinButton(page)).toBeHidden();
  }
});

test("the call carries on while one side's connection to the server comes back", async ({ browser, request, baseURL }) => {
  test.setTimeout(120_000);
  const booked = await bookOpenInterview(request, baseURL!);
  const candidate = await signedInPage(browser, baseURL!, '/candidate/login', booked.candidate);
  // Passes the candidate's connection to the server through, so the test can cut it. Media does not go this way.
  const connections: WebSocketRoute[] = [];
  await candidate.routeWebSocket(/\/hubs\/interview-room/, (connection) => {
    connection.connectToServer();
    connections.push(connection);
  });
  await candidate.goto(`/interview-room/${booked.roomToken}`);
  await candidate.getByRole('button', { name: 'Join the call' }).click();
  const interviewer = await signedInPage(browser, baseURL!, '/login', booked.interviewer);
  await interviewer.goto(`/interview-room/${booked.roomToken}`);
  await interviewer.getByRole('button', { name: 'Join the call' }).click();
  const interviewerTile = candidate.getByRole('region', { name: 'Interviewer' });
  const candidateTile = interviewer.getByRole('region', { name: 'Candidate' });
  await expectLiveMedia(interviewerTile);
  await expectLiveMedia(candidateTile);
  for (const tile of [interviewerTile, candidateTile]) {
    await videoIn(tile).evaluate((element) => ((element as unknown as PlayingVideo).srcObject.isFromBeforeTheDrop = true));
  }

  // Tickets fail for a while, so coming back takes a few tries.
  await candidate.route('**/interview-room/*/ticket', (route) => route.abort());
  await connections[0].close();

  await expect(candidate.getByText('Your connection dropped. Reconnecting…')).toBeVisible();
  await expect(candidateTile.getByText('Their connection dropped. Waiting for them…')).toBeVisible();
  await expectNewFrames(candidateTile);

  await candidate.unroute('**/interview-room/*/ticket');
  await expect(candidate.getByText('Your connection dropped. Reconnecting…')).toBeHidden({ timeout: 20_000 });
  await expect(candidateTile.getByText('Their connection dropped. Waiting for them…')).toBeHidden();
  // The same streams: the same session came back and no link was opened again.
  for (const tile of [interviewerTile, candidateTile]) {
    const isSameStream = await videoIn(tile).evaluate(
      (element) => (element as unknown as PlayingVideo).srcObject.isFromBeforeTheDrop === true,
    );
    expect(isSameStream).toBe(true);
  }
});

test('on a line too narrow for both, the picture stops for a while and the voice goes on', async ({ browser, request, baseURL }) => {
  test.setTimeout(120_000);
  const booked = await bookOpenInterview(request, baseURL!);
  const candidate = await signedInPage(browser, baseURL!, '/candidate/login', booked.candidate);
  const line = await putOnOwnLine(candidate);
  await candidate.goto(`/interview-room/${booked.roomToken}`);
  await candidate.getByRole('button', { name: 'Join the call' }).click();
  const interviewer = await signedInPage(browser, baseURL!, '/login', booked.interviewer);
  await interviewer.context().addInitScript(keepOpenedConnections);
  await interviewer.goto(`/interview-room/${booked.roomToken}`);
  await interviewer.getByRole('button', { name: 'Join the call' }).click();
  const interviewerTile = candidate.getByRole('region', { name: 'Interviewer' });
  const candidateTile = interviewer.getByRole('region', { name: 'Candidate' });
  await expectLiveMedia(interviewerTile);
  await expectLiveMedia(candidateTile);
  const tiles = [interviewerTile, candidateTile];
  const goodSign = (tile: Locator) => tile.getByRole('img', { name: 'Good connection' });
  for (const tile of tiles) await expect(goodSign(tile)).toBeVisible({ timeout: 20_000 });

  // Room for a voice and nothing else.
  line.limitUpload(60);

  // Until the picture has made way, the voice has gaps too. The one speaking hears nothing of that.
  await Promise.all(
    tiles.map((tile) => expect(tile.getByText(/^(Weak|Very weak) connection$/)).toBeVisible({ timeout: 20_000 })),
  );
  const pausedNote = 'Weak connection, so the picture is paused. The voice goes on.';
  await expect(candidateTile.getByText(pausedNote)).toBeVisible({ timeout: 30_000 });
  await expect(candidate.getByText("Weak connection: they hear you but can't see you.")).toBeVisible();
  await expect.poll(() => voicePacketsPerSecond(interviewer), { timeout: 10_000 }).toBeGreaterThan(45);
  // Only their upload is narrow: they still see the other side.
  await expect(interviewerTile.getByText(pausedNote)).toBeHidden();

  line.limitUpload(Infinity);
  await expect(candidateTile.getByText(pausedNote)).toBeHidden({ timeout: 30_000 });
  await expectNewFrames(candidateTile);
  for (const tile of tiles) await expect(goodSign(tile)).toBeVisible({ timeout: 20_000 });
  line.close();
});

test('the call comes back when one side loses its network and finds another', async ({ browser, request, baseURL }) => {
  test.setTimeout(120_000);
  const { roomToken, candidate, interviewer } = await signInBoth(browser, request, baseURL!);
  const lines = [await putOnOwnLine(candidate), await putOnOwnLine(interviewer)];
  const tiles = await joinBoth(roomToken, candidate, interviewer);

  // Whoever opened the link also asks for a new path. The other one is away and never gets that offer.
  const [asking, away] = lines[0].offersSent() > 0 ? lines : [...lines].reverse();
  const offersBefore = asking.offersSent();
  await away.leaveNetwork();
  await expect.poll(asking.offersSent, { timeout: 30_000 }).toBeGreaterThan(offersBefore);
  await away.joinAnotherNetwork();

  await expectCallIsBack(tiles);
  for (const line of lines) line.close();
});

test('joining from a second tab asks first, then moves the call there', async ({ browser, request, baseURL }) => {
  test.setTimeout(120_000);
  const booked = await bookOpenInterview(request, baseURL!);
  const firstTab = await signedInPage(browser, baseURL!, '/candidate/login', booked.candidate);
  await firstTab.goto(`/interview-room/${booked.roomToken}`);
  await firstTab.getByRole('button', { name: 'Join the call' }).click();
  const interviewer = await signedInPage(browser, baseURL!, '/login', booked.interviewer);
  await interviewer.goto(`/interview-room/${booked.roomToken}`);
  await interviewer.getByRole('button', { name: 'Join the call' }).click();
  await expectLiveMedia(firstTab.getByRole('region', { name: 'Interviewer' }));

  const secondTab = await firstTab.context().newPage();
  await secondTab.goto(`/interview-room/${booked.roomToken}`);
  await secondTab.getByRole('button', { name: 'Join the call' }).click();
  const openElsewhere = "You're in this call in another tab or on another device. Moving it here closes it there.";
  await expect(secondTab.getByText(openElsewhere)).toBeVisible();
  // Asking leaves the call where it was.
  await expect(firstTab.getByRole('region', { name: 'Interviewer' })).toBeVisible();

  await secondTab.getByRole('button', { name: 'Move here' }).click();

  await expectLiveMedia(secondTab.getByRole('region', { name: 'Interviewer' }));
  await expect(firstTab.getByText(openElsewhere)).toBeVisible();
  await expectDevicesOff(firstTab);
  await expect(interviewer.getByRole('region', { name: 'Candidate' })).toHaveCount(1);
  await expectLiveMedia(interviewer.getByRole('region', { name: 'Candidate' }));
});

test('cancelling the interview during the call sends both out and says why', async ({ browser, request, baseURL }) => {
  test.setTimeout(120_000);
  const booked = await bookOpenInterview(request, baseURL!);
  const candidate = await signedInPage(browser, baseURL!, '/candidate/login', booked.candidate);
  await candidate.goto(`/interview-room/${booked.roomToken}`);
  await candidate.getByRole('button', { name: 'Join the call' }).click();
  const interviewer = await signedInPage(browser, baseURL!, '/login', booked.interviewer);
  await interviewer.goto(`/interview-room/${booked.roomToken}`);
  await interviewer.getByRole('button', { name: 'Join the call' }).click();
  await expectLiveMedia(candidate.getByRole('region', { name: 'Interviewer' }));

  await cancelInterview(request, booked);

  for (const page of [candidate, interviewer]) {
    await expect(page.getByText('This interview was cancelled.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Join again' })).toBeHidden();
  }
  await candidate.getByRole('button', { name: 'Back to the lobby' }).click();
  await expect(candidate.getByText('This interview is no longer scheduled.')).toBeVisible();
  await expect(candidate.getByRole('button', { name: 'Join the call' })).toBeHidden();
});

test('an interviewer ends the call for everyone after confirming, and the room stays shut', async ({ browser, request, baseURL }) => {
  test.setTimeout(120_000);
  const booked = await bookOpenInterview(request, baseURL!);
  const candidate = await signedInPage(browser, baseURL!, '/candidate/login', booked.candidate);
  await candidate.goto(`/interview-room/${booked.roomToken}`);
  await candidate.getByRole('button', { name: 'Join the call' }).click();
  const interviewer = await signedInPage(browser, baseURL!, '/login', booked.interviewer);
  await interviewer.goto(`/interview-room/${booked.roomToken}`);
  await interviewer.getByRole('button', { name: 'Join the call' }).click();
  await expectLiveMedia(candidate.getByRole('region', { name: 'Interviewer' }));
  await expect(candidate.getByRole('button', { name: 'End the call for everyone' })).toHaveCount(0);

  await interviewer.getByRole('button', { name: 'End the call for everyone' }).click();
  await interviewer.getByRole('button', { name: 'End for everyone' }).click();

  for (const page of [candidate, interviewer]) {
    await expect(page.getByText('The interview has ended.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Join again' })).toBeHidden();
    await expectDevicesOff(page);
  }
  await candidate.getByRole('button', { name: 'Back to the lobby' }).click();
  await expect(candidate.getByText('This interview has already ended.')).toBeVisible();
  await expect(candidate.getByRole('button', { name: 'Join the call' })).toBeHidden();
});

test('the call comes back after the relay restarts', { tag: '@restart' }, async ({ browser, request, baseURL }) => {
  test.setTimeout(120_000);
  const { roomToken, candidate, interviewer } = await signInBoth(browser, request, baseURL!);
  const tiles = await joinBoth(roomToken, candidate, interviewer);

  restart('ats-coturn');

  await Promise.all(tiles.map((tile) => expect(tile.getByText('Connecting…')).toBeVisible({ timeout: 20_000 })));
  await expectCallIsBack(tiles);
});

test('the call comes back after the API restarts', { tag: '@restart' }, async ({ browser, request, baseURL }) => {
  test.setTimeout(120_000);
  const { roomToken, candidate, interviewer } = await signInBoth(browser, request, baseURL!);
  const tiles = await joinBoth(roomToken, candidate, interviewer);
  const notes = [candidate, interviewer].map((page) => page.getByText('Your connection dropped. Reconnecting…'));

  restart('ats-api');

  await Promise.all(notes.map((note) => expect(note).toBeVisible()));
  await Promise.all(notes.map((note) => expect(note).toBeHidden({ timeout: 45_000 })));
  // The seats were in the API's memory, so both are here anew, and only once.
  await expectCallIsBack(tiles);
  for (const tile of tiles) await expect(tile).toHaveCount(1);
});
