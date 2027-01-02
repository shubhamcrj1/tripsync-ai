import type {
  AuthUser,
  DestinationExploreResponse,
  HotelOption,
  ReplanPreview,
  RouteOptimizeResponse,
  TripDetail,
} from './types';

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

  exploreDestination: (token: string, query: string) =>
    request<DestinationExploreResponse>(
      `/trips/destinations/explore?query=${encodeURIComponent(query)}`,
      {},
      token
    ),

  listTrips: (token: string) => request<TripDetail[]>('/trips', {}, token),

  getTrip: (token: string, id: number) => request<TripDetail>(`/trips/${id}`, {}, token),

  getSharedTrip: (shareCode: string) => request<TripDetail>(`/trips/shared/${shareCode}`),

  createTrip: (
    token: string,
    payload: {
      title: string;
      destination: string;
      days?: number;
      startDate?: string;
      endDate?: string;
      budgetInr: number;
      pace: string;
      interests: string;
      selectedHubs?: string[];
      stayBudgetShare?: number;
    }
  ) => request<TripDetail>('/trips', { method: 'POST', body: JSON.stringify(payload) }, token),

  getStayOptions: (token: string, tripId: number, dayNumber: number) =>
    request<HotelOption[]>(`/trips/${tripId}/stays/${dayNumber}/options`, {}, token),

  selectStay: (
    token: string,
    tripId: number,
    stayId: number,
    payload: {
      hotelName: string;
      hubName: string;
      address?: string;
      starTier: string;
      nightlyRateInr: number;
      rating: number;
      amenities?: string;
      latitude?: number;
      longitude?: number;
      bookingUrl?: string;
      pricingNotes?: string;
      source?: string;
    }
  ) => request<TripDetail>(`/trips/${tripId}/stays/${stayId}`, { method: 'PATCH', body: JSON.stringify(payload) }, token),

  toggleStayLock: (token: string, tripId: number, stayId: number) =>
    request<TripDetail>(`/trips/${tripId}/stays/${stayId}/lock`, { method: 'POST' }, token),

  previewReplan: (
    token: string,
    id: number,
    payload: { newBudgetInr?: number; newPace?: string; rainyDayFallback: boolean; selectedHubs?: string[] }
  ) => request<ReplanPreview>(`/trips/${id}/replan/preview`, { method: 'POST', body: JSON.stringify(payload) }, token),

  replanTrip: (
    token: string,
    id: number,
    payload: { newBudgetInr?: number; newPace?: string; rainyDayFallback: boolean; selectedHubs?: string[] }
  ) => request<TripDetail>(`/trips/${id}/replan`, { method: 'POST', body: JSON.stringify(payload) }, token),

  optimizeDay: (token: string, tripId: number, dayNumber: number) =>
    request<RouteOptimizeResponse>(`/trips/${tripId}/days/${dayNumber}/optimize`, { method: 'POST' }, token),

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
      durationMinutes?: number;
      notes?: string;
    }
  ) => request<TripDetail>(`/trips/${tripId}/items`, { method: 'POST', body: JSON.stringify(payload) }, token),

  updateItem: (
    token: string,
    tripId: number,
    itemId: number,
    payload: {
      dayNumber?: number;
      timeSlot?: string;
      sortOrder?: number;
      title?: string;
      description?: string;
      category?: string;
      estimatedCostInr?: number;
      indoor?: boolean;
      durationMinutes?: number;
      notes?: string;
    }
  ) => request<TripDetail>(`/trips/${tripId}/items/${itemId}`, { method: 'PATCH', body: JSON.stringify(payload) }, token),

  deleteItem: (token: string, tripId: number, itemId: number) =>
    request<TripDetail>(`/trips/${tripId}/items/${itemId}`, { method: 'DELETE' }, token),

  toggleVote: (token: string, tripId: number, itemId: number) =>
    request<TripDetail>(`/trips/${tripId}/items/${itemId}/vote`, { method: 'POST' }, token),

  toggleLock: (token: string, tripId: number, itemId: number) =>
    request<TripDetail>(`/trips/${tripId}/items/${itemId}/lock`, { method: 'POST' }, token),

  addExpense: (
    token: string,
    tripId: number,
    payload: { description: string; amountInr: number; idempotencyKey: string; category?: string }
  ) => request<TripDetail>(`/trips/${tripId}/expenses`, { method: 'POST', body: JSON.stringify(payload) }, token),

  toggleExpenseSettled: (token: string, tripId: number, expenseId: number) =>
    request<TripDetail>(`/trips/${tripId}/expenses/${expenseId}/settle`, { method: 'POST' }, token),

  deleteExpense: (token: string, tripId: number, expenseId: number) =>
    request<TripDetail>(`/trips/${tripId}/expenses/${expenseId}`, { method: 'DELETE' }, token),

  downloadIcs: async (token: string, tripId: number, title: string) => {
    const res = await fetch(`${API_BASE}/trips/${tripId}/export/ics`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('Failed to export calendar');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'tripsync'}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  },
};
