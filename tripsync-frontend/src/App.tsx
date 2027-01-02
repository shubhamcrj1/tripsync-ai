import { useCallback, useEffect, useState } from 'react';
import { Client } from '@stomp/stompjs';
import {
  Activity,
  BedDouble,
  Calendar,
  Check,
  CloudRain,
  Compass,
  ExternalLink,
  GripVertical,
  Lock,
  LogOut,
  MapPin,
  Plus,
  Printer,
  RefreshCw,
  Route,
  Search,
  Share2,
  Sparkles,
  Star,
  Sun,
  ThumbsUp,
  Trash2,
  Unlock,
  Wallet,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { api } from './api';
import { ExpenseView } from './components/ExpenseView';
import { ReplanDiffModal } from './components/ReplanDiffModal';
import { SharedTripView } from './components/SharedTripView';
import { TripMap } from './components/TripMap';
import type {
  AuthUser,
  DestinationExploreResponse,
  HotelOption,
  ItineraryItem,
  ReplanPreview,
  TripDetail,
  TripEvent,
  TripStay,
} from './types';

const QUICK_DESTINATIONS = ['Sikkim', 'Goa', 'Jaipur', 'Manali', 'Kashmir', 'Tokyo'];
const TIME_SLOTS = ['MORNING', 'AFTERNOON', 'EVENING'] as const;

function addDaysIso(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function diffDaysInclusive(startIso: string, endIso: string): number {
  const s = Date.parse(startIso);
  const e = Date.parse(endIso);
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 1;
  return Math.max(1, Math.min(14, Math.round((e - s) / 86400000) + 1));
}

export default function App() {
  // Public read-only shared link check (?share=CODE)
  const shareCodeParam = new URLSearchParams(window.location.search).get('share');
  if (shareCodeParam) {
    return <SharedTripView shareCode={shareCodeParam} />;
  }

  const [user, setUser] = useState<AuthUser | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthToken = params.get('oauth_token');
    if (oauthToken) {
      const oauthUser: AuthUser = {
        token: oauthToken,
        userId: Number(params.get('uid') || 0),
        email: params.get('email') || '',
        fullName: params.get('name') || '',
      };
      localStorage.setItem('tripsync_user', JSON.stringify(oauthUser));
      window.history.replaceState({}, '', window.location.pathname);
      return oauthUser;
    }
    const raw = localStorage.getItem('tripsync_user');
    return raw ? JSON.parse(raw) : null;
  });

  const [trips, setTrips] = useState<TripDetail[]>([]);
  const [selected, setSelected] = useState<TripDetail | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [activeTab, setActiveTab] = useState<'itinerary' | 'expenses'>('itinerary');
  const [activeDay, setActiveDay] = useState<number | 'ALL'>('ALL');
  const [highlightedItemId, setHighlightedItemId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [dragItemId, setDragItemId] = useState<number | null>(null);

  // Auth form
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const defaultStart = addDaysIso(new Date().toISOString().slice(0, 10), 14);
  const defaultEnd = addDaysIso(defaultStart, 3);

  // New trip modal + pre-itinerary nearby circuit discovery
  const [showNewTrip, setShowNewTrip] = useState(false);
  const [creatingTrip, setCreatingTrip] = useState(false);
  const [actionError, setActionError] = useState('');
  const [newTrip, setNewTrip] = useState({
    title: '',
    destination: 'Sikkim',
    startDate: defaultStart,
    endDate: defaultEnd,
    budgetInr: 36000,
    stayBudgetShare: 0.4,
    pace: 'BALANCED',
    interests: 'Monasteries, Lakes, Local Food, Mountain Views',
  });
  const [exploreResult, setExploreResult] = useState<DestinationExploreResponse | null>(null);
  const [exploringDest, setExploringDest] = useState(false);
  const [selectedHubs, setSelectedHubs] = useState<string[]>([]);

  // Hotel stay options modal
  const [stayModal, setStayModal] = useState<{
    stay: TripStay;
    options: HotelOption[];
    loading: boolean;
  } | null>(null);

  // Replan diff modal
  const [replanPreview, setReplanPreview] = useState<{
    preview: ReplanPreview;
    rainyDayFallback: boolean;
    targetBudget: number;
    title: string;
  } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [committingReplan, setCommittingReplan] = useState(false);
  const [optimizingDay, setOptimizingDay] = useState<number | null>(null);

  // Add item form
  const [itemTitle, setItemTitle] = useState('');
  const [itemDay, setItemDay] = useState(1);
  const [itemSlot, setItemSlot] = useState<string>('AFTERNOON');
  const [itemCost, setItemCost] = useState('800');
  const [itemIndoor, setItemIndoor] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3400);
  }, []);

  const syncSelected = useCallback((updated: TripDetail) => {
    setSelected(updated);
    setTrips((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  }, []);

  const loadTrips = useCallback(async (token: string, selectId?: number) => {
    const list = await api.listTrips(token);
    setTrips(list);
    if (selectId) {
      const found = list.find((t) => t.id === selectId);
      if (found) setSelected(found);
    } else if (list.length > 0) {
      setSelected((prev) => prev || list[0]);
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadTrips(user.token).catch((e) => setActionError(e.message));
    }
  }, [user, loadTrips]);

  // Real-time STOMP WebSocket subscription with typed event deltas
  useEffect(() => {
    if (!user || !selected) return;
    const apiOrigin = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
    const wsUrl = apiOrigin
      ? `${apiOrigin.replace(/^http/, 'ws')}/ws`
      : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`;

    const client = new Client({
      brokerURL: wsUrl,
      reconnectDelay: 3000,
      onConnect: () => {
        setWsConnected(true);
        client.subscribe(`/topic/trips/${selected.id}`, (frame) => {
          try {
            const evt = JSON.parse(frame.body) as TripEvent;
            if (evt.actorName && evt.actorName !== user.fullName && evt.message) {
              showToast(`${evt.actorName} ${evt.message}`);
            }
          } catch {
            // Backward-compatible bare string fallback
          }
          api.getTrip(user.token, selected.id).then(syncSelected).catch(() => {});
        });
      },
      onDisconnect: () => setWsConnected(false),
    });
    client.activate();
    return () => {
      client.deactivate();
      setWsConnected(false);
    };
  }, [user, selected?.id, showToast, syncSelected]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const u =
        authMode === 'login'
          ? await api.login(email, password)
          : await api.register(email, password, fullName);
      localStorage.setItem('tripsync_user', JSON.stringify(u));
      setUser(u);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const quickLogin = async (demoEmail: string) => {
    setAuthError('');
    setAuthLoading(true);
    try {
      const u = await api.login(demoEmail, 'password123');
      localStorage.setItem('tripsync_user', JSON.stringify(u));
      setUser(u);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('tripsync_user');
    setUser(null);
    setSelected(null);
    setTrips([]);
  };

  const runDestinationExplore = useCallback(
    async (queryStr: string) => {
      if (!user || !queryStr.trim()) return;
      setExploringDest(true);
      try {
        const res = await api.exploreDestination(user.token, queryStr.trim());
        setExploreResult(res);
        setSelectedHubs(
          res.popularNearbyPlaces.filter((p) => p.recommended).map((p) => p.name)
        );
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Could not explore nearby places');
      } finally {
        setExploringDest(false);
      }
    },
    [user]
  );

  useEffect(() => {
    if (showNewTrip && user && !exploreResult) {
      runDestinationExplore(newTrip.destination);
    }
  }, [showNewTrip, user, exploreResult, newTrip.destination, runDestinationExplore]);

  const toggleHubSelection = (hubName: string) => {
    setSelectedHubs((prev) =>
      prev.includes(hubName) ? prev.filter((h) => h !== hubName) : [...prev, hubName]
    );
  };

  const openStayOptions = async (stay: TripStay) => {
    if (!user || !selected) return;
    setStayModal({ stay, options: [], loading: true });
    try {
      const options = await api.getStayOptions(user.token, selected.id, stay.dayNumber);
      setStayModal({ stay, options, loading: false });
    } catch (err) {
      setStayModal(null);
      setActionError(err instanceof Error ? err.message : 'Could not load hotel options');
    }
  };

  const handleSelectStay = async (option: HotelOption) => {
    if (!user || !selected || !stayModal) return;
    try {
      const updated = await api.selectStay(user.token, selected.id, stayModal.stay.id, {
        hotelName: option.hotelName,
        hubName: option.hubName,
        address: option.address,
        starTier: option.starTier,
        nightlyRateInr: option.nightlyRateInr,
        rating: option.rating,
        amenities: option.amenities,
        latitude: option.latitude,
        longitude: option.longitude,
        bookingUrl: option.bookingUrl,
        pricingNotes: option.pricingNotes,
        source: option.source,
      });
      syncSelected(updated);
      setStayModal(null);
      showToast(`Night ${stayModal.stay.dayNumber} stay set to "${option.hotelName}"`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update hotel stay');
    }
  };

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setCreatingTrip(true);
    setActionError('');
    try {
      const computedDays = diffDaysInclusive(newTrip.startDate, newTrip.endDate);
      const created = await api.createTrip(user.token, {
        title: newTrip.title || `${newTrip.destination} Escape`,
        destination: newTrip.destination,
        days: computedDays,
        startDate: newTrip.startDate,
        endDate: newTrip.endDate,
        budgetInr: newTrip.budgetInr,
        stayBudgetShare: newTrip.stayBudgetShare,
        pace: newTrip.pace,
        interests: newTrip.interests,
        selectedHubs: selectedHubs.length > 0 ? selectedHubs : undefined,
      });
      setTrips((prev) => [created, ...prev]);
      setSelected(created);
      setActiveDay('ALL');
      setShowNewTrip(false);
      showToast(`Created "${created.title}" with hotels & AI itinerary`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to create trip');
    } finally {
      setCreatingTrip(false);
    }
  };

  const openReplanPreview = async (rainyDayFallback: boolean) => {
    if (!user || !selected) return;
    const targetBudget = rainyDayFallback
      ? selected.budgetInr
      : Math.round(selected.budgetInr * 0.8);
    setPreviewLoading(true);
    setActionError('');
    try {
      const preview = await api.previewReplan(user.token, selected.id, {
        newBudgetInr: targetBudget,
        newPace: selected.pace,
        rainyDayFallback,
      });
      setReplanPreview({
        preview,
        rainyDayFallback,
        targetBudget,
        title: rainyDayFallback ? 'Rainy-Day Indoor Switch' : 'Trim Budget by 20%',
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not preview re-plan');
    } finally {
      setPreviewLoading(false);
    }
  };

  const commitReplan = async () => {
    if (!user || !selected || !replanPreview) return;
    setCommittingReplan(true);
    try {
      const updated = await api.replanTrip(user.token, selected.id, {
        newBudgetInr: replanPreview.targetBudget,
        newPace: selected.pace,
        rainyDayFallback: replanPreview.rainyDayFallback,
      });
      syncSelected(updated);
      setReplanPreview(null);
      showToast('Re-plan applied! Locked stops preserved.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to apply re-plan');
    } finally {
      setCommittingReplan(false);
    }
  };

  const handleOptimizeDay = async (dayNum: number) => {
    if (!user || !selected) return;
    setOptimizingDay(dayNum);
    try {
      const res = await api.optimizeDay(user.token, selected.id, dayNum);
      syncSelected(res.trip);
      showToast(
        res.savedKm > 0.05
          ? `Day ${dayNum} optimized! Saved ${res.savedKm} km of travel.`
          : `Day ${dayNum} route is already optimal (${res.afterKm} km).`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Route optimization failed');
    } finally {
      setOptimizingDay(null);
    }
  };

  const handleDropOnDay = async (targetDay: number, targetSlot?: string) => {
    if (!user || !selected || dragItemId == null) return;
    const item = selected.items.find((i) => i.id === dragItemId);
    setDragItemId(null);
    if (!item || (item.dayNumber === targetDay && (!targetSlot || item.timeSlot === targetSlot))) {
      return;
    }
    try {
      const updated = await api.updateItem(user.token, selected.id, item.id, {
        dayNumber: targetDay,
        timeSlot: targetSlot || item.timeSlot,
      });
      syncSelected(updated);
      showToast(`Moved "${item.title}" to Day ${targetDay}`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to move item');
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selected || !itemTitle.trim()) return;
    try {
      const updated = await api.addItem(user.token, selected.id, {
        dayNumber: itemDay,
        timeSlot: itemSlot,
        title: itemTitle.trim(),
        description: `Added by ${user.fullName}`,
        category: itemIndoor ? 'INDOOR' : 'CULTURE',
        estimatedCostInr: Number(itemCost) || 0,
        indoor: itemIndoor,
      });
      syncSelected(updated);
      setItemTitle('');
      showToast('Added stop to itinerary');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to add stop');
    }
  };

  const handleShareCopy = () => {
    if (!selected) return;
    const url = `${window.location.origin}${window.location.pathname}?share=${selected.shareCode}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopiedShare(true);
    showToast('Read-only share link copied!');
    setTimeout(() => setCopiedShare(false), 2500);
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-5xl w-full grid lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-3xl p-7 sm:p-9 flex flex-col justify-between shadow-xs">
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-rose-600 flex items-center justify-center shadow-sm">
                    <Compass className="w-5 h-5 text-white" />
                  </div>
                  <span className="font-bold text-slate-900 text-base tracking-tight">TripSync AI</span>
                </div>
                <span className="text-[11px] font-semibold text-teal-700 bg-teal-50 border border-teal-200/80 px-2.5 py-1 rounded-full">
                  Live Collaborative OS
                </span>
              </div>

              <div className="space-y-3 pt-2">
                <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 leading-[1.12]">
                  Plan smarter trips together, in real time.
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Route-optimized day plans, drag-and-drop scheduling, weather-safe AI replanning with diff previews, and effortless group expense settlements.
                </p>
              </div>
            </div>

            <div className="pt-8 grid grid-cols-3 gap-3">
              {[
                { label: '2-Opt Routing', value: 'TSP Map' },
                { label: 'WebSockets', value: 'Live Sync' },
                { label: 'AI Diffs', value: 'Safe Replan' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl bg-[#F8F7F4] border border-slate-200/70 p-3.5"
                >
                  <div className="text-sm font-bold text-slate-900">{stat.value}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-3xl p-7 sm:p-9 shadow-xs space-y-6">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-2xl w-fit">
              {(['login', 'register'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setAuthMode(m)}
                  className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    authMode === m
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {m === 'login' ? 'Sign In' : 'Create Account'}
                </button>
              ))}
            </div>

            {authError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {authError}
              </div>
            )}

            <form onSubmit={handleAuth} className="space-y-4">
              {authMode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name</label>
                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Shubham Verma"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400"
                    required
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="rohan@tripsync.ai"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold shadow-sm transition cursor-pointer disabled:opacity-60"
              >
                {authLoading ? 'Signing in...' : authMode === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            </form>

            <div className="relative flex items-center">
              <div className="flex-grow border-t border-slate-200" />
              <span className="shrink mx-3 text-[11px] font-medium text-slate-400">OR</span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            <a
              href={`${(import.meta.env.VITE_API_URL || '').replace(/\/$/, '')}/oauth2/authorization/google`}
              className="w-full py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-sm shadow-2xs transition flex items-center justify-center gap-2.5"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
              </svg>
              Continue with Google
            </a>

            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Instant Demo Collaborators
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { name: 'Rohan', email: 'rohan@tripsync.ai' },
                  { name: 'Ananya', email: 'ananya@tripsync.ai' },
                ].map((demo) => (
                  <button
                    key={demo.email}
                    onClick={() => quickLogin(demo.email)}
                    disabled={authLoading}
                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-rose-300 hover:bg-rose-50/40 text-left transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-slate-900">{demo.name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{demo.email}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const days = selected ? Array.from({ length: selected.days }, (_, i) => i + 1) : [];
  const visibleItems: ItineraryItem[] = selected
    ? activeDay === 'ALL'
      ? selected.items
      : selected.items.filter((i) => i.dayNumber === activeDay)
    : [];

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-slate-900">
      {/* Live toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2 no-print">
          <Sparkles className="w-3.5 h-3.5 text-rose-400" />
          {toast}
        </div>
      )}

      {/* Replan diff preview modal */}
      {replanPreview && (
        <ReplanDiffModal
          preview={replanPreview.preview}
          title={replanPreview.title}
          committing={committingReplan}
          onConfirm={commitReplan}
          onCancel={() => setReplanPreview(null)}
        />
      )}

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-600 flex items-center justify-center shrink-0">
              <Compass className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm tracking-tight flex items-center gap-2">
                TripSync AI
                <span
                  className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                    wsConnected
                      ? 'bg-teal-50 border-teal-200 text-teal-700'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  {wsConnected ? <Wifi className="w-2.5 h-2.5" /> : <WifiOff className="w-2.5 h-2.5" />}
                  {wsConnected ? 'Live Sync' : 'Connecting'}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 truncate">{user.fullName}</div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setShowNewTrip(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Trip</span>
            </button>
            <button
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {actionError && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center justify-between gap-2">
            <span>{actionError}</span>
            <button onClick={() => setActionError('')} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Trip Switcher Strip */}
        {trips.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-print">
            {trips.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setSelected(t);
                  setActiveDay('ALL');
                }}
                className={`px-4 py-2 rounded-2xl text-xs font-semibold whitespace-nowrap transition cursor-pointer border ${
                  selected?.id === t.id
                    ? 'bg-slate-900 border-slate-900 text-white shadow-sm'
                    : 'bg-white border-slate-200/80 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {t.title}
                <span className="ml-1.5 opacity-65 font-normal">{t.days}d</span>
              </button>
            ))}
          </div>
        )}

        {!selected ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-4 shadow-xs">
            <Compass className="w-10 h-10 text-rose-600 mx-auto" />
            <h2 className="text-xl font-bold text-slate-900">No trips planned yet</h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Create your first AI-powered collaborative trip with route optimization, live weather, and expense splitting.
            </p>
            <button
              onClick={() => setShowNewTrip(true)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Create First Trip
            </button>
          </div>
        ) : (
          <>
            {/* Trip Hero Bar */}
            <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-rose-600">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {selected.destination}
                    </span>
                    {selected.startDate && selected.endDate && (
                      <>
                        <span className="text-slate-300">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {selected.startDate} → {selected.endDate} ({selected.days}d)
                        </span>
                      </>
                    )}
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-500 font-medium">{selected.pace} pace</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{selected.title}</h1>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {(selected.selectedHubs || []).map((hub) => (
                      <span
                        key={hub}
                        className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200/70 text-[11px] font-semibold text-rose-700"
                      >
                        {hub}
                      </span>
                    ))}
                    <span className="text-[11px] font-medium text-slate-500">
                      Budget ₹{Math.round(selected.budgetInr).toLocaleString()} · Hotels ₹
                      {Math.round(selected.totalStayCostInr || 0).toLocaleString()} + Stops ₹
                      {Math.round(selected.totalActivityCostInr || 0).toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Action Controls */}
                <div className="flex flex-wrap items-center gap-2 no-print">
                  <button
                    onClick={() => openReplanPreview(true)}
                    disabled={previewLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-sky-50 hover:border-sky-200 text-xs font-semibold text-slate-700 transition cursor-pointer disabled:opacity-60"
                  >
                    <CloudRain className="w-3.5 h-3.5 text-sky-600" />
                    Rainy-Day Diff
                  </button>
                  <button
                    onClick={() => openReplanPreview(false)}
                    disabled={previewLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-amber-50 hover:border-amber-200 text-xs font-semibold text-slate-700 transition cursor-pointer disabled:opacity-60"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    Trim 20% Diff
                  </button>
                  <button
                    onClick={handleShareCopy}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
                  >
                    {copiedShare ? (
                      <Check className="w-3.5 h-3.5 text-teal-600" />
                    ) : (
                      <Share2 className="w-3.5 h-3.5 text-slate-500" />
                    )}
                    {copiedShare ? 'Copied' : 'Share'}
                  </button>
                  <button
                    onClick={() => api.downloadIcs(user.token, selected.id, selected.title)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
                    title="Export ICS Calendar"
                  >
                    <Calendar className="w-3.5 h-3.5 text-slate-500" />
                    .ICS
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
                    title="Print / Save PDF"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-500" />
                  </button>
                </div>
              </div>

              {/* Weather & Tab Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-100">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-2xl no-print">
                  <button
                    onClick={() => setActiveTab('itinerary')}
                    className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      activeTab === 'itinerary'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Route className="w-3.5 h-3.5" /> Itinerary &amp; Map
                  </button>
                  <button
                    onClick={() => setActiveTab('expenses')}
                    className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      activeTab === 'expenses'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Wallet className="w-3.5 h-3.5" /> Expenses ({selected.expenses.length})
                  </button>
                </div>

                {selected.weather.length > 0 && (
                  <div className="flex items-center gap-2 overflow-x-auto">
                    {selected.weather.slice(0, 5).map((w, idx) => (
                      <div
                        key={w.date}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200/70 text-[11px] font-medium text-slate-700 whitespace-nowrap"
                      >
                        {w.rainy ? (
                          <CloudRain className="w-3 h-3 text-sky-600" />
                        ) : (
                          <Sun className="w-3 h-3 text-amber-500" />
                        )}
                        <span>D{idx + 1}</span>
                        <span className="font-semibold">{Math.round(w.maxTempC)}°</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {activeTab === 'expenses' ? (
              <ExpenseView
                trip={selected}
                onAddExpense={async (desc, amount, cat) => {
                  const updated = await api.addExpense(user.token, selected.id, {
                    description: desc,
                    amountInr: amount,
                    category: cat,
                    idempotencyKey: `exp-${user.userId}-${Date.now()}`,
                  });
                  syncSelected(updated);
                  showToast('Expense logged & balances updated');
                }}
                onToggleSettled={async (expenseId) => {
                  syncSelected(await api.toggleExpenseSettled(user.token, selected.id, expenseId));
                }}
                onDeleteExpense={async (expenseId) => {
                  syncSelected(await api.deleteExpense(user.token, selected.id, expenseId));
                  showToast('Expense removed');
                }}
              />
            ) : (
              <div className="grid lg:grid-cols-12 gap-6 items-start">
                {/* Left Itinerary Column */}
                <div className="lg:col-span-7 space-y-5">
                  {/* Day filter & Drop targets */}
                  <div className="flex flex-wrap items-center gap-2 no-print">
                    <button
                      onClick={() => setActiveDay('ALL')}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                        activeDay === 'ALL'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      All Days
                    </button>
                    {days.map((d) => {
                      const metric = selected.dayRoutes?.find((r) => r.dayNumber === d);
                      return (
                        <button
                          key={d}
                          onClick={() => setActiveDay(d)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => handleDropOnDay(d)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                            activeDay === d
                              ? 'bg-slate-900 text-white'
                              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          Day {d}
                          {metric && metric.distanceKm > 0 && (
                            <span className="text-[10px] opacity-70">{metric.distanceKm} km</span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Day Groups */}
                  {days
                    .filter((d) => activeDay === 'ALL' || activeDay === d)
                    .map((dayNum) => {
                      const dayItems = visibleItems.filter((i) => i.dayNumber === dayNum);
                      const metric = selected.dayRoutes?.find((r) => r.dayNumber === dayNum);
                      const dayDate = selected.startDate ? addDaysIso(selected.startDate, dayNum - 1) : '';
                      const dayStay = (selected.stays || []).find((s) => s.dayNumber === dayNum);
                      const prevStay = (selected.stays || []).find((s) => s.dayNumber === dayNum - 1);
                      return (
                        <div
                          key={dayNum}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => handleDropOnDay(dayNum)}
                          className="space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2 px-1">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <h2 className="text-sm font-bold text-slate-900">
                                Day {dayNum}
                                {dayDate && (
                                  <span className="ml-1.5 text-xs font-medium text-slate-500">
                                    · {dayDate}
                                  </span>
                                )}
                              </h2>
                              {dayStay && (
                                <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/70 text-[10px] font-semibold">
                                  {dayStay.hubName}
                                </span>
                              )}
                              {metric && (
                                <span className="text-[11px] font-medium text-slate-500">
                                  {metric.stopCount} stops · {metric.distanceKm} km · ~{metric.estimatedTravelMinutes} min transit
                                </span>
                              )}
                            </div>
                            {dayItems.length > 2 && (
                              <button
                                onClick={() => handleOptimizeDay(dayNum)}
                                disabled={optimizingDay === dayNum}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 border border-teal-200/80 text-teal-700 text-[11px] font-semibold transition cursor-pointer no-print disabled:opacity-60"
                              >
                                <Route className="w-3 h-3" />
                                {optimizingDay === dayNum ? 'Optimizing...' : 'Optimize Route'}
                              </button>
                            )}
                          </div>

                          <div className="space-y-2.5">
                            {dayItems.map((item, idx) => (
                              <div
                                key={item.id}
                                draggable
                                onDragStart={() => setDragItemId(item.id)}
                                onDragEnd={() => setDragItemId(null)}
                                onMouseEnter={() => setHighlightedItemId(item.id)}
                                onMouseLeave={() => setHighlightedItemId(null)}
                                className={`bg-white rounded-2xl border p-4 transition shadow-2xs ${
                                  highlightedItemId === item.id
                                    ? 'border-rose-300 shadow-sm'
                                    : item.locked
                                    ? 'border-teal-200/90 bg-teal-50/15'
                                    : 'border-slate-200/80 hover:border-slate-300'
                                }`}
                              >
                                <div className="flex items-start gap-3">
                                  <div className="flex flex-col items-center gap-1 pt-0.5 shrink-0 no-print">
                                    <GripVertical className="w-3.5 h-3.5 text-slate-300 cursor-grab active:cursor-grabbing" />
                                    <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center">
                                      {idx + 1}
                                    </span>
                                  </div>

                                  <div className="flex-1 min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex items-center gap-2">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                                          {item.timeSlot}
                                        </span>
                                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                          {item.indoor ? 'Indoor' : 'Outdoor'}
                                        </span>
                                        {item.locked && (
                                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-teal-100 text-teal-800">
                                            Locked
                                          </span>
                                        )}
                                      </div>
                                      <span className="text-xs font-bold text-slate-900">
                                        ₹{Math.round(item.estimatedCostInr).toLocaleString()}
                                      </span>
                                    </div>
                                    <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                                    {item.description && (
                                      <p className="text-xs text-slate-500 leading-relaxed">{item.description}</p>
                                    )}
                                  </div>
                                </div>

                                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 no-print">
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      onClick={async () =>
                                        syncSelected(await api.toggleVote(user.token, selected.id, item.id))
                                      }
                                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                                        item.votedByMe
                                          ? 'bg-rose-50 border-rose-200 text-rose-700'
                                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                      }`}
                                    >
                                      <ThumbsUp className="w-3 h-3" /> {item.voteCount}
                                    </button>
                                    <button
                                      onClick={async () =>
                                        syncSelected(await api.toggleLock(user.token, selected.id, item.id))
                                      }
                                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                                        item.locked
                                          ? 'bg-teal-50 border-teal-200 text-teal-700'
                                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                      }`}
                                    >
                                      {item.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                                      {item.locked ? 'Locked' : 'Lock'}
                                    </button>
                                  </div>
                                  <button
                                    onClick={async () => {
                                      syncSelected(await api.deleteItem(user.token, selected.id, item.id));
                                      showToast('Removed stop');
                                    }}
                                    title="Remove stop"
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}

                            {/* Per-Day Hotel Stay Card */}
                            {dayStay ? (
                              <div
                                className={`rounded-2xl border p-4 shadow-2xs space-y-2.5 ${
                                  dayStay.locked
                                    ? 'bg-indigo-50/70 border-indigo-300'
                                    : 'bg-gradient-to-br from-indigo-50/60 via-white to-slate-50 border-indigo-200/80'
                                }`}
                              >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                                        <BedDouble className="w-3.5 h-3.5" />
                                        Night {dayStay.dayNumber} Stay · {dayStay.stayDate} → {dayStay.checkOutDate}
                                      </span>
                                      <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-semibold">
                                        {dayStay.starTier.replace('_', ' ')}
                                      </span>
                                      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-600">
                                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                        {dayStay.rating.toFixed(1)}
                                      </span>
                                    </div>
                                    <h4 className="text-sm font-bold text-slate-900">{dayStay.hotelName}</h4>
                                    <p className="text-[11px] text-slate-500">
                                      {dayStay.address || dayStay.hubName}
                                      {dayStay.amenities ? ` · ${dayStay.amenities}` : ''}
                                    </p>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <div className="text-sm font-bold text-indigo-900">
                                      ₹{Math.round(dayStay.nightlyRateInr).toLocaleString()}
                                      <span className="text-[10px] font-medium text-slate-500">/night</span>
                                    </div>
                                    {dayStay.pricingNotes && (
                                      <div className="text-[10px] text-indigo-700/80 max-w-[200px]">
                                        {dayStay.pricingNotes}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="pt-2 border-t border-indigo-100/90 flex flex-wrap items-center justify-between gap-2 no-print">
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      onClick={async () =>
                                        syncSelected(
                                          await api.toggleStayLock(user.token, selected.id, dayStay.id)
                                        )
                                      }
                                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                                        dayStay.locked
                                          ? 'bg-indigo-600 border-indigo-600 text-white'
                                          : 'bg-white border-indigo-200 text-indigo-700 hover:bg-indigo-50'
                                      }`}
                                    >
                                      {dayStay.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                                      {dayStay.locked ? 'Hotel Locked' : 'Lock Hotel'}
                                    </button>
                                    <button
                                      onClick={() => openStayOptions(dayStay)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-indigo-200 bg-white hover:bg-indigo-50 text-indigo-700 transition cursor-pointer"
                                    >
                                      <RefreshCw className="w-3 h-3" />
                                      Change Hotel
                                    </button>
                                  </div>
                                  {dayStay.bookingUrl && (
                                    <a
                                      href={dayStay.bookingUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:text-indigo-900"
                                    >
                                      Check Live Dates <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                              </div>
                            ) : prevStay ? (
                              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-2.5 text-[11px] text-slate-600 flex items-center gap-2">
                                <BedDouble className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                <span>
                                  Morning check-out from <strong>{prevStay.hotelName}</strong> ({prevStay.checkOutDate}) · Departure day
                                </span>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}

                  {/* Quick Add Stop Form */}
                  <form
                    onSubmit={handleAddItem}
                    className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-3 no-print"
                  >
                    <div className="text-xs font-bold text-slate-900">Add Custom Stop</div>
                    <div className="grid sm:grid-cols-12 gap-2.5">
                      <input
                        value={itemTitle}
                        onChange={(e) => setItemTitle(e.target.value)}
                        placeholder="e.g. Sunset kayaking at Cola Beach"
                        className="sm:col-span-5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400"
                        required
                      />
                      <select
                        value={itemDay}
                        onChange={(e) => setItemDay(Number(e.target.value))}
                        className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                      >
                        {days.map((d) => (
                          <option key={d} value={d}>
                            Day {d}
                          </option>
                        ))}
                      </select>
                      <select
                        value={itemSlot}
                        onChange={(e) => setItemSlot(e.target.value)}
                        className="sm:col-span-3 px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                      >
                        {TIME_SLOTS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="0"
                        value={itemCost}
                        onChange={(e) => setItemCost(e.target.value)}
                        placeholder="₹"
                        className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={itemIndoor}
                          onChange={(e) => setItemIndoor(e.target.checked)}
                          className="rounded border-slate-300"
                        />
                        Indoor / Rain-safe
                      </label>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Stop
                      </button>
                    </div>
                  </form>
                </div>

                {/* Right Sticky Map + Live Activity Column */}
                <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
                  <TripMap
                    centerLat={selected.latitude}
                    centerLon={selected.longitude}
                    items={selected.items}
                    stays={selected.stays || []}
                    activeDay={activeDay}
                    highlightedItemId={highlightedItemId}
                    onSelectItem={setHighlightedItemId}
                    heightClass="h-[380px]"
                  />

                  <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-3 no-print">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
                        <Activity className="w-3.5 h-3.5 text-teal-600" />
                        Live Activity
                      </h3>
                      <span className="text-[11px] text-slate-400">
                        {selected.recentActivity?.length || 0} events
                      </span>
                    </div>
                    {!selected.recentActivity || selected.recentActivity.length === 0 ? (
                      <div className="text-xs text-slate-400 py-2">
                        Actions like locking, optimizing, and logging expenses appear here live.
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                        {selected.recentActivity.slice(0, 8).map((log) => (
                          <div key={log.id} className="text-xs flex items-start gap-2.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-teal-500 mt-1.5 shrink-0" />
                            <div className="min-w-0">
                              <span className="font-semibold text-slate-900">{log.actorName}</span>{' '}
                              <span className="text-slate-600">{log.message}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Hotel Options Swap Modal */}
      {stayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-xl w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                  Night {stayModal.stay.dayNumber} · {stayModal.stay.stayDate} → {stayModal.stay.checkOutDate}
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  Select Hotel in {stayModal.stay.hubName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setStayModal(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 max-h-[65vh] overflow-y-auto space-y-2.5">
              {stayModal.loading ? (
                <div className="text-xs text-slate-500 py-8 text-center">
                  Checking date-adjusted hotel availability...
                </div>
              ) : (
                stayModal.options.map((opt, idx) => {
                  const isCurrent = opt.hotelName === stayModal.stay.hotelName;
                  return (
                    <div
                      key={idx}
                      className={`rounded-2xl border p-4 flex items-start justify-between gap-3 transition ${
                        isCurrent
                          ? 'border-indigo-500 bg-indigo-50/40'
                          : 'border-slate-200 hover:border-indigo-300 bg-white'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{opt.hotelName}</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                            {opt.starTier.replace('_', ' ')}
                          </span>
                          {opt.withinBudget && (
                            <span className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200 text-[10px] font-semibold">
                              Fits Budget
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          ★ {opt.rating.toFixed(1)} · {opt.address || opt.hubName} · {opt.amenities}
                        </div>
                        <div className="text-[10px] text-indigo-700">{opt.pricingNotes}</div>
                      </div>
                      <div className="text-right shrink-0 space-y-2">
                        <div className="text-sm font-bold text-slate-900">
                          ₹{Math.round(opt.nightlyRateInr).toLocaleString()}
                          <span className="text-[10px] font-normal text-slate-500">/night</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSelectStay(opt)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                            isCurrent
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-900 hover:bg-slate-800 text-white'
                          }`}
                        >
                          {isCurrent ? 'Selected' : 'Choose'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* New Trip Modal */}
      {showNewTrip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateTrip}
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Create AI Trip</h2>
                <p className="text-[11px] text-slate-500">
                  Search a region to opt into nearby tourist hubs, pick dates, and match hotels + stops to your budget.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewTrip(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {QUICK_DESTINATIONS.map((dest) => (
                  <button
                    key={dest}
                    type="button"
                    onClick={() => {
                      setNewTrip((prev) => ({
                        ...prev,
                        destination: dest,
                        title: !prev.title || prev.title.endsWith(' Escape') ? `${dest} Escape` : prev.title,
                      }));
                      runDestinationExplore(dest);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition ${
                      newTrip.destination.toLowerCase() === dest.toLowerCase()
                        ? 'bg-rose-600 border-rose-600 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {dest}
                  </button>
                ))}
              </div>

              <div className="grid sm:grid-cols-12 gap-2.5">
                <input
                  value={newTrip.title}
                  onChange={(e) => setNewTrip({ ...newTrip, title: e.target.value })}
                  placeholder="Trip title (e.g. Sikkim Himalayan Circuit)"
                  className="sm:col-span-5 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  required
                />
                <div className="sm:col-span-7 flex gap-2">
                  <input
                    value={newTrip.destination}
                    onChange={(e) => setNewTrip({ ...newTrip, destination: e.target.value })}
                    placeholder="Destination or region (e.g. Sikkim, Goa, Manali)"
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => runDestinationExplore(newTrip.destination)}
                    disabled={exploringDest}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    <Search className="w-3.5 h-3.5" />
                    {exploringDest ? 'Searching...' : 'Discover Hubs'}
                  </button>
                </div>
              </div>

              {/* Pre-Itinerary Nearby Places Discovery & Opt-In */}
              {exploreResult && (
                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-900">
                      Popular places tourists visit near {exploreResult.resolvedName}
                    </div>
                    <span className="text-[10px] font-medium text-slate-500">
                      Opt in to include in your circuit ({selectedHubs.length} selected)
                    </span>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-0.5">
                    {exploreResult.popularNearbyPlaces.map((place) => {
                      const active = selectedHubs.includes(place.name);
                      return (
                        <button
                          key={place.name}
                          type="button"
                          onClick={() => toggleHubSelection(place.name)}
                          className={`text-left p-2.5 rounded-xl border transition cursor-pointer ${
                            active
                              ? 'bg-rose-50/70 border-rose-300 shadow-2xs'
                              : 'bg-white border-slate-200/80 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900 truncate">{place.name}</span>
                            <span
                              className={`w-4 h-4 rounded-md flex items-center justify-center text-[10px] shrink-0 ${
                                active
                                  ? 'bg-rose-600 text-white'
                                  : 'border border-slate-300 bg-white'
                              }`}
                            >
                              {active && <Check className="w-3 h-3" />}
                            </span>
                          </div>
                          <div className="text-[10px] font-medium text-rose-700 mt-0.5">
                            {place.driveTimeNote}
                            {place.distanceKm ? ` · ${place.distanceKm} km` : ''}
                          </div>
                          <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                            {place.highlight}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Travel Dates + Budget + Pace */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={newTrip.startDate}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setNewTrip((prev) => ({
                        ...prev,
                        startDate: nextStart,
                        endDate: prev.endDate < nextStart ? addDaysIso(nextStart, 2) : prev.endDate,
                      }));
                    }}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">End Date</label>
                  <input
                    type="date"
                    min={newTrip.startDate}
                    max={addDaysIso(newTrip.startDate, 13)}
                    value={newTrip.endDate}
                    onChange={(e) => setNewTrip({ ...newTrip, endDate: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Total Budget (₹)</label>
                  <input
                    type="number"
                    min="1000"
                    value={newTrip.budgetInr}
                    onChange={(e) => setNewTrip({ ...newTrip, budgetInr: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Pace</label>
                  <select
                    value={newTrip.pace}
                    onChange={(e) => setNewTrip({ ...newTrip, pace: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  >
                    <option value="RELAXED">Relaxed</option>
                    <option value="BALANCED">Balanced</option>
                    <option value="PACKED">Packed</option>
                  </select>
                </div>
              </div>

              {/* Stay Budget Allocation Preview */}
              {(() => {
                const tripDays = diffDaysInclusive(newTrip.startDate, newTrip.endDate);
                const nights = tripDays > 1 ? tripDays - 1 : 1;
                const stayTotal = Math.round(newTrip.budgetInr * newTrip.stayBudgetShare);
                const nightly = Math.round(stayTotal / nights);
                return (
                  <div className="rounded-2xl bg-indigo-50/60 border border-indigo-200/70 px-3.5 py-2.5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-indigo-900">
                        Hotel Budget Share ({Math.round(newTrip.stayBudgetShare * 100)}%) · {tripDays}d / {nights}n
                      </span>
                      <span className="font-bold text-indigo-700">
                        ~₹{nightly.toLocaleString()}/night · Food &amp; Sites ₹
                        {Math.round(newTrip.budgetInr - stayTotal).toLocaleString()}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.2"
                      max="0.6"
                      step="0.05"
                      value={newTrip.stayBudgetShare}
                      onChange={(e) =>
                        setNewTrip({ ...newTrip, stayBudgetShare: Number(e.target.value) })
                      }
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                  </div>
                );
              })()}

              <input
                value={newTrip.interests}
                onChange={(e) => setNewTrip({ ...newTrip, interests: e.target.value })}
                placeholder="Interests (e.g. Monasteries, Cafes, Lakes, Architecture)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewTrip(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingTrip}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {creatingTrip ? 'Finding Hotels & Planning...' : 'Generate Trip'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
