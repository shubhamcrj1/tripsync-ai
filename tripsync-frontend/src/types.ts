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
  version: number;
}

export interface Expense {
  id: number;
  paidByName: string;
  paidByEmail: string;
  description: string;
  amountInr: number;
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

export interface TripDetail {
  id: number;
  title: string;
  destination: string;
  latitude?: number;
  longitude?: number;
  days: number;
  budgetInr: number;
  totalEstimatedCostInr: number;
  pace: string;
  interests?: string;
  aiProviderUsed?: string;
  createdByName: string;
  version: number;
  items: ItineraryItem[];
  expenses: Expense[];
  settlements: Settlement[];
  weather: WeatherDay[];
}
