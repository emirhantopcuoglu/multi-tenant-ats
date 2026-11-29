import { describe, expect, it } from 'vitest';
import { mailBody, type MailHogMessage } from './mailBody';

const message = (body: string, encoding?: string): MailHogMessage => ({
  Content: { Body: body, Headers: encoding ? { 'Content-Transfer-Encoding': [encoding] } : {} },
});

describe('mailBody', () => {
  it('decodes a quoted-printable mail, joining its wrapped lines', () => {
    const body = 'Ba=C5=9Fvurunuz al=C4=B1nd=C4=B1. <a href=3D"http://localhost:8080/confirm-email?userId=3D01=\r\nabc&amp;token=3Dx%2By">';

    expect(mailBody(message(body, 'quoted-printable'))).toBe(
      'Başvurunuz alındı. <a href="http://localhost:8080/confirm-email?userId=01abc&amp;token=x%2By">',
    );
  });

  it('leaves a plain mail as it is', () => {
    const body = '<a href="http://localhost:8080/confirm-email?userId=01abc&amp;token=x">';

    expect(mailBody(message(body, '8bit'))).toBe(body);
    expect(mailBody(message(body))).toBe(body);
  });
});
