import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import { callEndOf, callEndOfRemoval, canRejoin, errorCodeOf, isWorthRetrying } from './callEnd';
import { ignoresOffer } from './peerLink';
import { closeReasonCode, hubUrl } from './roomHub';
import { applyRoster, EMPTY_ROSTER, isPolite, othersIn } from './roster';

vi.mock('../interviewRoomApi', () => ({ issueRoomTicket: vi.fn() }));

const candidate = {
  sessionId: 'b-candidate',
  role: 'Candidate' as const,
  name: 'Deniz Aksoy',
  isConnected: true,
  isCameraOn: false,
  isSharingScreen: false,
};
const interviewer = { ...candidate, sessionId: 'a-interviewer', role: 'Interviewer' as const, name: 'Selin Kaya' };

describe('applyRoster', () => {
  it('should ignore a list older than the one it has', () => {
    const current = applyRoster(EMPTY_ROSTER, { version: 5, participants: [candidate, interviewer] });

    expect(applyRoster(current, { version: 4, participants: [candidate] })).toBe(current);
  });

  it('should remember who left, so their late messages can be dropped', () => {
    const both = applyRoster(EMPTY_ROSTER, { version: 1, participants: [candidate, interviewer] });

    const after = applyRoster(both, { version: 2, participants: [candidate] });

    expect([...after.departed]).toEqual([interviewer.sessionId]);
    expect(othersIn(after, candidate.sessionId)).toEqual([]);
  });
});

describe('isPolite', () => {
  it('should give exactly one side of a pair the polite role', () => {
    expect(isPolite('a', 'b')).not.toBe(isPolite('b', 'a'));
  });
});

describe('ignoresOffer', () => {
  const offer = { type: 'offer' as const, sdp: 'remote' };

  it('should let the impolite side keep its own offer when two cross', () => {
    expect(ignoresOffer(false, offer, true, 'stable')).toBe(true);
    expect(ignoresOffer(false, offer, false, 'have-local-offer')).toBe(true);
  });

  it('should make the polite side give way', () => {
    expect(ignoresOffer(true, offer, true, 'have-local-offer')).toBe(false);
  });

  it('should take an offer that crosses nothing, and every answer', () => {
    expect(ignoresOffer(false, offer, false, 'stable')).toBe(false);
    expect(ignoresOffer(false, { type: 'answer', sdp: 'remote' }, false, 'have-local-offer')).toBe(false);
  });
});

describe('hubUrl', () => {
  it('should put the ticket on the call address', () => {
    expect(hubUrl('https://api.ats.example.test', 'a b')).toBe(
      'https://api.ats.example.test/hubs/interview-room?ticket=a+b',
    );
  });

  it('should allow plain HTTP only on this machine', () => {
    expect(hubUrl('http://localhost:5236', 't')).toBe('http://localhost:5236/hubs/interview-room?ticket=t');
    expect(() => hubUrl('http://api.ats.example.test', 't')).toThrow(/HTTPS/);
  });

  it('should name the session it comes back to', () => {
    expect(hubUrl('http://localhost:5236', 't', { resumeSessionId: 'session-1', isMovingHere: false })).toBe(
      'http://localhost:5236/hubs/interview-room?ticket=t&resume=session-1',
    );
  });

  it('should say when the person agreed to move the call here', () => {
    expect(hubUrl('http://localhost:5236', 't', { resumeSessionId: null, isMovingHere: true })).toBe(
      'http://localhost:5236/hubs/interview-room?ticket=t&moveHere=true',
    );
  });
});

describe('how a call ends', () => {
  it('should read the code out of a refused connection', () => {
    const error = new Error('Server returned an error on close: Connection closed with an error. HubException: interview.room_full');

    expect(callEndOf(closeReasonCode(error))).toBe('full');
  });

  it('should read the code out of a refused ticket', () => {
    const error = new AxiosError('Conflict', '409', undefined, undefined, {
      status: 409,
      statusText: 'Conflict',
      data: { code: 'interview.room_not_open' },
      headers: {},
      config: { headers: new AxiosHeaders() },
    });

    expect(callEndOf(errorCodeOf(error))).toBe('notOpen');
  });

  it('should tell a refusal for being in the call elsewhere apart, and not retry it', () => {
    const error = new Error('Server returned an error on close: HubException: interview.room_joined_elsewhere');

    expect(callEndOf(closeReasonCode(error))).toBe('elsewhere');
    expect(isWorthRetrying('interview.room_joined_elsewhere')).toBe(false);
  });

  it('should tell each reason for being sent out apart, and offer no way back for any of them', () => {
    const ends = (['Cancelled', 'Rescheduled', 'Ended', 'RemovedFromPanel'] as const).map(callEndOfRemoval);

    expect(ends).toEqual(['cancelled', 'rescheduled', 'ended', 'removedFromPanel']);
    expect(ends.some(canRejoin)).toBe(false);
    expect(canRejoin('lost')).toBe(true);
    expect(canRejoin('elsewhere')).toBe(true);
  });

  it('should try again only when it may be a passing failure', () => {
    expect(isWorthRetrying(null)).toBe(true);
    expect(isWorthRetrying('interview.room_ticket_unavailable')).toBe(true);
    expect(isWorthRetrying('interview.room_full')).toBe(false);
    expect(isWorthRetrying('interview.room_not_open')).toBe(false);
  });

  it('should call anything else a lost connection', () => {
    expect(callEndOf(closeReasonCode(undefined))).toBe('lost');
    expect(callEndOf('interview.something_new')).toBe('lost');
  });
});
