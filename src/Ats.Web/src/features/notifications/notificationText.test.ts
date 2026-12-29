import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import tr from '@/i18n/tr.json';
import { renderNotification } from './notificationText';

/* Fills in the real Turkish texts. */
const t = ((key: string, values: Record<string, string> = {}) => {
  const text = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], tr) as string;
  return text.replace(/{{(\w+)}}/g, (_, name: string) => values[name]);
}) as unknown as TFunction;

const render = (type: string, payload: Record<string, unknown>) =>
  renderNotification({ id: '1', type, payload, createdAtUtc: '', readAtUtc: null }, t, 'tr').text;

const thisYear = new Date().getFullYear();
const interview = {
  jobTitle: 'Depo Sorumlusu',
  interviewType: 'Technical',
  scheduledAtUtc: new Date(thisYear, 11, 28, 14, 30).toISOString(),
};

describe('renderNotification', () => {
  it('should name the interview in lower case inside the sentence', () => {
    expect(render('InterviewScheduled', interview)).toBe(
      'Depo Sorumlusu için teknik mülakat planlandı: 28 Aralık 14:30',
    );
  });

  it('should state both times when an interview moves', () => {
    const previousScheduledAtUtc = new Date(thisYear, 11, 27, 10, 0).toISOString();

    expect(render('InterviewRescheduled', { ...interview, previousScheduledAtUtc })).toBe(
      'Depo Sorumlusu için teknik mülakat tarihi değişti: 28 Aralık 14:30 (önceki: 27 Aralık 10:00)',
    );
  });

  it('should leave the time empty when the payload has none', () => {
    expect(render('InterviewCancelled', { ...interview, scheduledAtUtc: undefined })).toBe(
      'Depo Sorumlusu için teknik mülakat iptal edildi: ',
    );
  });
});
