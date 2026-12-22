import { apiClient } from '@/lib/apiClient';
import type { InterviewType } from '@/types/enums';

export type InterviewRoomState = 'TooEarly' | 'Open' | 'Ended' | 'Unavailable';

export interface InterviewRoomInfo {
  interviewId: string;
  jobTitle: string;
  type: InterviewType;
  scheduledAtUtc: string;
  durationMinutes: number;
  state: InterviewRoomState;
  opensAtUtc: string;
  // Interviewers may; the candidate can only leave.
  canEndForEveryone: boolean;
}

/* Matches WebRTC's RTCIceServer. */
export interface RelayCredential {
  urls: string[];
  username: string;
  credential: string;
}

/* The backend checks the caller is a participant; this either succeeds or fails with 401/404. */
export async function getInterviewRoom(roomToken: string): Promise<InterviewRoomInfo> {
  const { data } = await apiClient.get<InterviewRoomInfo>(
    `/api/v1/interview-room/${encodeURIComponent(roomToken)}`,
  );
  return data;
}

/* A relay sign-in that lasts one minute, only for the lobby's connection test. */
export async function getNetworkCheckRelay(roomToken: string): Promise<RelayCredential> {
  const { data } = await apiClient.post<RelayCredential>(
    `/api/v1/interview-room/${encodeURIComponent(roomToken)}/network-check`,
  );
  return data;
}

/* The server sends everyone out, the caller too, so the call ends through its usual removal. */
export async function endRoomForEveryone(roomToken: string): Promise<void> {
  await apiClient.post(`/api/v1/interview-room/${encodeURIComponent(roomToken)}/end`);
}

/* Opens one call connection, so a new one is asked for every attempt and every access renewal. */
export async function issueRoomTicket(roomToken: string): Promise<string> {
  const { data } = await apiClient.post<{ ticket: string }>(
    `/api/v1/interview-room/${encodeURIComponent(roomToken)}/ticket`,
  );
  return data.ticket;
}
