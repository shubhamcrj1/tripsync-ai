import type { AuthUser, TripDetail } from './types';

const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const API_BASE = `${API_ORIGIN}/api/v1`;

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || err.message || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  health: () => request<{ status: string; activeAiProvider: string }>('/system/health'),

  login: (email: string, password: string) =>
    request<AuthUser>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),

  register: (email: string, password: string, fullName: string) =>
    request<AuthUser>('/auth/register', { method: 'POST', body: JSON.stringify({ email, password, fullName }) }),

  listTrips: (token: string) => request<TripDetail[]>('/trips', {}, token),

  getTrip: (token: string, id: number) => request<TripDetail>(`/trips/${id}`, {}, token),

  createTrip: (
    token: string,
    payload: { title: string; destination: string; days: number; budgetInr: number; pace: string; interests: string }
  ) => request<TripDetail>('/trips', { method: 'POST', body: JSON.stringify(payload) }, token),

  replanTrip: (
    token: string,
    id: number,
    payload: { newBudgetInr?: number; newPace?: string; rainyDayFallback: boolean }
  ) => request<TripDetail>(`/trips/${id}/replan`, { method: 'POST', body: JSON.stringify(payload) }, token),

  addItem: (
    token: string,
    tripId: number,
    payload: {
      dayNumber: number;
      timeSlot: string;
      title: string;
      description: string;
      category: string;
      estimatedCostInr: number;
      indoor: boolean;
    }
  ) => request<TripDetail>(`/trips/${tripId}/items`, { method: 'POST', body: JSON.stringify(payload) }, token),

  toggleVote: (token: string, tripId: number, itemId: number) =>
    request<TripDetail>(`/trips/${tripId}/items/${itemId}/vote`, { method: 'POST' }, token),

  toggleLock: (token: string, tripId: number, itemId: number) =>
    request<TripDetail>(`/trips/${tripId}/items/${itemId}/lock`, { method: 'POST' }, token),

  addExpense: (
    token: string,
    tripId: number,
    payload: { description: string; amountInr: number; idempotencyKey: string }
  ) => request<TripDetail>(`/trips/${tripId}/expenses`, { method: 'POST', body: JSON.stringify(payload) }, token),
};
