import { apiClient, API_V1 } from '@/lib/apiClient';
import type { DashboardStats, ResponseRate } from '@/types/dashboard';

export async function getDashboardStats(): Promise<DashboardStats> {
  const { data } = await apiClient.get<DashboardStats>(`${API_V1}/dashboard/stats`);
  return data;
}

export async function getResponseRate(): Promise<ResponseRate> {
  const { data } = await apiClient.get<ResponseRate>(`${API_V1}/applications/response-rate`);
  return data;
}
