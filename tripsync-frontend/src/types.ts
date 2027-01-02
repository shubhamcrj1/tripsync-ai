export interface AuthUser {
  token: string;
  userId: number;
  email: string;
  fullName: string;
}

export interface NearbyPlaceOption {
  name: string;
  region: string;
  category: string;
  highlight: string;
  distanceKm: number | null;
  driveTimeNote: string;
  latitude: number;
  longitude: number;
  recommended: boolean;
}

export interface DestinationExploreResponse {
  query: string;
  resolvedName: string;
  latitude: number;
  longitude: number;
  popularNearbyPlaces: NearbyPlaceOption[];
  source: string;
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

export interface TripStay {
  id: number;
  dayNumber: number;
  stayDate: string;
  checkOutDate: string;
  hubName: string;
  hotelName: string;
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
  locked: boolean;
}

export interface HotelOption {
  hotelName: string;
  hubName: string;
  address?: string;
  starTier: string;
  nightlyRateInr: number;
  rating: number;
  amenities?: string;
  latitude: number;
  longitude: number;
  bookingUrl: string;
  pricingNotes: string;
  source: string;
  withinBudget: boolean;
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
  currentStayCostInr: number;
  proposedStayCostInr: number;
  proposedStays: TripStay[];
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
  startDate: string;
  endDate: string;
  selectedHubs: string[];
  budgetInr: number;
  totalEstimatedCostInr: number;
  totalActivityCostInr: number;
  totalStayCostInr: number;
  totalSpentInr: number;
  pace: string;
  interests?: string;
  aiProviderUsed?: string;
  createdByName: string;
  shareCode: string;
  version: number;
  items: ItineraryItem[];
  stays: TripStay[];
  expenses: Expense[];
  settlements: Settlement[];
  categoryTotals: Record<string, number>;
  weather: WeatherDay[];
  dayRoutes: DayRouteMetric[];
  recentActivity: ActivityLog[];
}
