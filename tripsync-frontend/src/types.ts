export interface AuthUser {
  token: string;
  userId: number;
  email: string;
  fullName: string;
}

export interface ItineraryItem {
  id: number;
  dayNumber: number;
  timeSlot: string;
  title: string;
  description: string;
  category: string;
  latitude?: number;
  longitude?: number;
  estimatedCostInr: number;
  indoor: boolean;
  voteCount: number;
  locked: boolean;
  votedByMe: boolean;
  sortOrder: number;
  durationMinutes: number;
  notes?: string;
  version: number;
}

export interface Expense {
  id: number;
  paidByName: string;
  paidByEmail: string;
  description: string;
  amountInr: number;
  category: string;
  settled: boolean;
  idempotencyKey: string;
  createdAt: string;
}

export interface Settlement {
  fromUser: string;
  toUser: string;
  amountInr: number;
}

export interface WeatherDay {
  date: string;
  maxTempC: number;
  minTempC: number;
  precipitationProb: number;
  rainy: boolean;
}

export interface DayRouteMetric {
  dayNumber: number;
  distanceKm: number;
  estimatedTravelMinutes: number;
  stopCount: number;
}

export interface ActivityLog {
  id: number;
  actorName: string;
  actionType: string;
  message: string;
  createdAt: string;
}

export interface TripEvent {
  type: string;
  tripId: number;
  actorName: string;
  message: string;
  timestamp: string;
}

export interface ReplanDiffItem {
  dayNumber: number;
  timeSlot: string;
  title: string;
  category: string;
  estimatedCostInr: number;
  indoor: boolean;
}

export interface ReplanPreview {
  reason: string;
  currentCostInr: number;
  proposedCostInr: number;
  budgetDeltaInr: number;
  keptLockedCount: number;
  removedItems: ReplanDiffItem[];
  addedItems: ReplanDiffItem[];
}

export interface RouteOptimizeResponse {
  dayNumber: number;
  beforeKm: number;
  afterKm: number;
  savedKm: number;
  trip: TripDetail;
}

export interface TripDetail {
  id: number;
  title: string;
  destination: string;
  latitude?: number;
  longitude?: number;
  days: number;
  budgetInr: number;
  totalEstimatedCostInr: number;
  totalSpentInr: number;
  pace: string;
  interests?: string;
  aiProviderUsed?: string;
  createdByName: string;
  shareCode: string;
  version: number;
  items: ItineraryItem[];
  expenses: Expense[];
  settlements: Settlement[];
  categoryTotals: Record<string, number>;
  weather: WeatherDay[];
  dayRoutes: DayRouteMetric[];
  recentActivity: ActivityLog[];
}
