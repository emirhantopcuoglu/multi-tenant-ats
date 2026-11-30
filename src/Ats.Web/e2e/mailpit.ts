import { expect, type APIRequestContext } from '@playwright/test';

const MAILPIT_URL = process.env.E2E_MAILPIT_URL ?? 'http://localhost:8025';

/* Newest first. Mailpit decodes the body, so quoted-printable Turkish mails need nothing extra. */
interface MailpitSearch {
  messages: { ID: string }[];
}

interface MailpitMessage {
  HTML: string;
}

/* Waits for the newest mail to `to` and returns the first link in it that starts with `prefix`. */
export async function linkFromLatestMail(request: APIRequestContext, to: string, prefix: string): Promise<string> {
  let link: string | undefined;
  await expect
    .poll(
      async () => {
        const search = await request.get(`${MAILPIT_URL}/api/v1/search`, { params: { query: `to:"${to}"` } });
        const { messages } = (await search.json()) as MailpitSearch;
        if (!messages[0]) return undefined;

        const message = await request.get(`${MAILPIT_URL}/api/v1/message/${messages[0].ID}`);
        const { HTML } = (await message.json()) as MailpitMessage;
        link = HTML.match(new RegExp(`${prefix}[^"\\s<]+`))?.[0].replace(/&amp;/g, '&');
        return link;
      },
      { timeout: 30_000 },
    )
    .toBeTruthy();
  return link!;
}
