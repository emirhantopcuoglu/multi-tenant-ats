import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import { linkFromLatestMail } from './mailpit';

const API_URL = process.env.E2E_API_URL ?? 'http://localhost:5236';
const PASSWORD = 'Test-Password-2026';

export interface Account {
  email: string;
  password: string;
}

export interface Person {
  firstName: string;
  lastName: string;
}

export interface BookedInterview {
  interviewId: string;
  roomToken: string;
  interviewer: Account;
  // The rest of the panel, in the order they were asked for.
  colleagues: Account[];
  candidate: Account;
  companyAccessToken: string;
}

async function expectOk(response: APIResponse, step: string): Promise<APIResponse> {
  expect(response.ok(), `${step}: ${response.status()} ${await response.text()}`).toBe(true);
  return response;
}

async function body<T>(response: APIResponse, step: string): Promise<T> {
  return (await (await expectOk(response, step)).json()) as T;
}

function bearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function userIdOf(accessToken: string): string {
  return JSON.parse(Buffer.from(accessToken.split('.')[1], 'base64url').toString()).sub;
}

async function companyWithJob(request: APIRequestContext, webUrl: string, stamp: number) {
  const account = { email: `selin.kaya.${stamp}@example.test`, password: PASSWORD };
  const slug = `kuzey-${stamp}`;
  await expectOk(
    await request.post(`${API_URL}/api/v1/auth/register`, {
      data: { companyName: 'Kuzey Yazilim', slug, firstName: 'Selin', lastName: 'Kaya', preferredLanguage: 'en', ...account },
    }),
    'company sign-up',
  );
  const confirm = new URL(await linkFromLatestMail(request, account.email, `${webUrl}/confirm-email`));
  await expectOk(
    await request.post(`${API_URL}/api/v1/auth/confirm-email`, {
      data: { userId: confirm.searchParams.get('userId'), token: confirm.searchParams.get('token') },
    }),
    'company email confirmation',
  );
  const { accessToken } = await body<{ accessToken: string }>(
    await request.post(`${API_URL}/api/v1/auth/login`, { data: account }),
    'company sign-in',
  );

  const job = await body<{ id: string }>(
    await request.post(`${API_URL}/api/v1/jobs`, {
      headers: bearer(accessToken),
      data: {
        title: 'Backend Developer', department: 'Engineering', city: 'İstanbul', country: 'Türkiye',
        employmentType: 'FullTime', experienceLevel: 'Mid', workArrangement: 'Remote',
        salaryMin: null, salaryMax: null, salaryCurrency: null, benefits: [],
        description: 'A made-up opening for the end-to-end tests. Builds and runs our APIs.',
      },
    }),
    'create job',
  );
  await expectOk(
    await request.post(`${API_URL}/api/v1/jobs/${job.id}/publish`, { headers: bearer(accessToken) }),
    'publish job',
  );
  const { slug: jobSlug } = await body<{ slug: string }>(
    await request.get(`${API_URL}/api/v1/jobs/${job.id}`, { headers: bearer(accessToken) }),
    'job detail',
  );
  return { account, accessToken, companySlug: slug, jobSlug };
}

/* Joins the company the way a colleague does: invited by mail, signed up through its link. */
export async function inviteColleague(
  request: APIRequestContext, webUrl: string, companyAccessToken: string, person: Person, role: string,
): Promise<Account> {
  const account = { email: `${person.firstName}.${Date.now()}@example.test`.toLowerCase(), password: PASSWORD };
  await expectOk(
    await request.post(`${API_URL}/api/v1/invitations`, {
      headers: bearer(companyAccessToken),
      data: { email: account.email, role },
    }),
    'invite colleague',
  );
  const link = new URL(await linkFromLatestMail(request, account.email, `${webUrl}/accept-invitation`));
  await expectOk(
    await request.post(`${API_URL}/api/v1/invitations/accept`, {
      data: { token: link.searchParams.get('token'), password: PASSWORD, preferredLanguage: 'en', ...person },
    }),
    'accept invitation',
  );
  return account;
}

async function companyUserId(request: APIRequestContext, account: Account): Promise<string> {
  const { accessToken } = await body<{ accessToken: string }>(
    await request.post(`${API_URL}/api/v1/auth/login`, { data: account }),
    'company sign-in',
  );
  return userIdOf(accessToken);
}

export async function signUpCandidate(request: APIRequestContext, { firstName, lastName }: Person) {
  const account = { email: `${firstName}.${lastName}.${Date.now()}@example.test`.toLowerCase(), password: PASSWORD };
  const { accessToken } = await body<{ accessToken: string }>(
    await request.post(`${API_URL}/api/v1/candidate/auth/register`, {
      data: { firstName, lastName, preferredLanguage: 'en', acceptedConsent: true, ...account },
    }),
    'candidate sign-up',
  );
  return { account, accessToken };
}

async function candidateWhoApplied(
  request: APIRequestContext, webUrl: string, companySlug: string, jobSlug: string,
) {
  const { account, accessToken } = await signUpCandidate(request, { firstName: 'Deniz', lastName: 'Aksoy' });
  const verify = new URL(await linkFromLatestMail(request, account.email, `${webUrl}/candidate/verify-email`));
  await expectOk(
    await request.post(`${API_URL}/api/v1/candidate/auth/verify-email`, {
      headers: bearer(accessToken),
      data: { token: verify.searchParams.get('token') },
    }),
    'candidate email verification',
  );
  await expectOk(
    await request.post(`${API_URL}/${companySlug}/jobs/${jobSlug}/apply`, {
      headers: bearer(accessToken),
      multipart: {
        CoverLetter: 'Hello, I would like to apply. I have four years of backend experience.',
        Cv: { name: 'deniz-aksoy-cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 made-up cv') },
      },
    }),
    'apply',
  );
  return account;
}

/* A company, a published job, a candidate who applied and a video interview whose room is open now, with
   the company's owner and any colleagues on the panel. It starts in a few minutes, so it can still be
   cancelled or moved during the test.
   The stack must allow booking with no lead time (InterviewScheduling:MinimumLeadMinutes = 0). */
export async function bookOpenInterview(
  request: APIRequestContext, webUrl: string, otherInterviewers: Person[] = [],
): Promise<BookedInterview> {
  const company = await companyWithJob(request, webUrl, Date.now());
  const candidate = await candidateWhoApplied(request, webUrl, company.companySlug, company.jobSlug);
  const colleagues: Account[] = [];
  for (const person of otherInterviewers) {
    colleagues.push(await inviteColleague(request, webUrl, company.accessToken, person, 'HiringManager'));
  }

  const headers = bearer(company.accessToken);
  const { items } = await body<{ items: { id: string }[] }>(
    await request.get(`${API_URL}/api/v1/applications?page=1&pageSize=5`, { headers }),
    'applications',
  );
  const { id } = await body<{ id: string }>(
    await request.post(`${API_URL}/api/v1/interviews`, {
      headers,
      data: {
        applicationId: items[0].id, type: 'Technical', durationMinutes: 30,
        scheduledAtUtc: new Date(Date.now() + 5 * 60_000).toISOString(),
        interviewerUserIds: [
          userIdOf(company.accessToken),
          ...(await Promise.all(colleagues.map((account) => companyUserId(request, account)))),
        ],
      },
    }),
    'schedule interview',
  );
  const { room } = await body<{ room: { token: string } }>(
    await request.get(`${API_URL}/api/v1/interviews/${id}`, { headers }),
    'interview detail',
  );
  return {
    interviewId: id, roomToken: room.token, interviewer: company.account, colleagues, candidate,
    companyAccessToken: company.accessToken,
  };
}

export async function cancelInterview(request: APIRequestContext, booked: BookedInterview) {
  await expectOk(
    await request.post(`${API_URL}/api/v1/interviews/${booked.interviewId}/cancel`, {
      headers: bearer(booked.companyAccessToken),
      data: { reason: 'Other', note: null },
    }),
    'cancel interview',
  );
}
