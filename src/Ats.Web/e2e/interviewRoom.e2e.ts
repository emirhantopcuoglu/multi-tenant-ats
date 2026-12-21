import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { bookOpenInterview, type Account } from './interviewRoom';

// Chromium's built-in fake camera and microphone, allowed without a prompt.
test.use({ launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } });

async function signedInPage(browser: Browser, baseURL: string, loginPath: string, account: Account): Promise<Page> {
  const context = await browser.newContext({ baseURL, locale: 'en-US', permissions: ['camera', 'microphone'] });
  const page = await context.newPage();
  await page.goto(loginPath);
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password').fill(account.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/login/);
  return page;
}

// The e2e code is type-checked without the DOM library; this is the part of a <video> it reads.
interface PlayingVideo {
  videoWidth: number;
  srcObject: { getAudioTracks(): unknown[] };
}

/* Frames from the other side are playing, with their voice on the same stream. */
async function expectLiveMedia(tile: Locator) {
  const video = tile.locator('video');
  await expect(tile.getByText('Connecting…')).toBeHidden({ timeout: 20_000 });
  await expect
    .poll(() => video.evaluate((element) => (element as unknown as PlayingVideo).videoWidth), { timeout: 20_000 })
    .toBeGreaterThan(0);
  const audioTracks = await video.evaluate(
    (element) => (element as unknown as PlayingVideo).srcObject.getAudioTracks().length,
  );
  expect(audioTracks).toBe(1);
}

test('a candidate and an interviewer see and hear each other through the relay', async ({ browser, request, baseURL }) => {
  test.setTimeout(120_000);
  const booked = await bookOpenInterview(request, baseURL!);

  const candidate = await signedInPage(browser, baseURL!, '/candidate/login', booked.candidate);
  await candidate.goto('/candidate/interviews');
  await candidate.getByRole('button', { name: 'Join room' }).click();
  await candidate.getByRole('button', { name: 'Test your connection' }).click();
  // Any connected result. With camera access, Chrome on Windows can't reach a relay on localhost over UDP.
  await expect(candidate.getByRole('status')).toHaveText(/^(Your connection is good|You are connected)/, { timeout: 30_000 });
  await candidate.getByRole('button', { name: 'Join the call' }).click();
  await expect(candidate.getByText('Waiting for the others to join…')).toBeVisible();

  const interviewer = await signedInPage(browser, baseURL!, '/login', booked.interviewer);
  await interviewer.goto(`/interview-room/${booked.roomToken}`);
  await interviewer.getByRole('button', { name: 'Join the call' }).click();

  await expectLiveMedia(candidate.getByRole('region', { name: 'Interviewer' }));
  await expectLiveMedia(interviewer.getByRole('region', { name: 'Candidate' }));

  await interviewer.getByRole('button', { name: 'Leave the call' }).click();
  await expect(candidate.getByText('Waiting for the others to join…')).toBeVisible();
});
