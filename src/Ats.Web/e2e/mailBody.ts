export interface MailHogMessage {
  Content: { Body: string; Headers: Record<string, string[] | undefined> };
}

/* Mails with Turkish text arrive quoted-printable and the others as plain 8-bit, so only the former are
   decoded: in a plain body a link's "=01" would be taken for a byte. */
export function mailBody(message: MailHogMessage): string {
  const encoding = message.Content.Headers['Content-Transfer-Encoding']?.[0]?.toLowerCase();
  return encoding === 'quoted-printable' ? decodeQuotedPrintable(message.Content.Body) : message.Content.Body;
}

/* "=" at a line end joins two lines and "=XX" is a byte of the UTF-8 text. Turning the bytes into %XX
   lets decodeURIComponent put the UTF-8 back together; a literal "%" is escaped first. */
function decodeQuotedPrintable(body: string): string {
  const joined = body.replace(/=\r?\n/g, '');
  return decodeURIComponent(joined.replace(/%/g, '%25').replace(/=([0-9A-Fa-f]{2})/g, '%$1'));
}
