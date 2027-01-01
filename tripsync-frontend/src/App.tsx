import { useEffect, useState } from 'react';
import { Client } from '@stomp/stompjs';
import {
  ArrowRight,
  CloudRain,
  Compass,
  Lock,
  LogOut,
  MapPin,
  Plus,
  RefreshCw,
  Sun,
  ThumbsUp,
  Unlock,
  Users,
  Wallet,
  Wifi,
} from 'lucide-react';
import { api } from './api';
import { TripMap } from './components/TripMap';
import type { AuthUser, TripDetail } from './types';

const QUICK_DESTINATIONS = ['Goa', 'Jaipur', 'Manali', 'Mumbai', 'Udaipur', 'Tokyo'];

export default function App() {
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

  // Auth form
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // New trip form
  const [showNewTrip, setShowNewTrip] = useState(false);
  const [creatingTrip, setCreatingTrip] = useState(false);
  const [replanning, setReplanning] = useState(false);
  const [actionError, setActionError] = useState('');
  const [newTrip, setNewTrip] = useState({
    title: '',
    destination: 'Goa',
    days: 3,
    budgetInr: 30000,
    pace: 'BALANCED',
    interests: 'Beaches, Heritage, Local Food',
  });

  // New expense form
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');

  // Custom item form
  const [itemTitle, setItemTitle] = useState('');
  const [itemDay, setItemDay] = useState(1);
  const [itemCost, setItemCost] = useState('800');

  const loadTrips = async (token: string, selectId?: number) => {
    const list = await api.listTrips(token);
    setTrips(list);
    if (selectId) {
      const found = list.find((t) => t.id === selectId);
      if (found) setSelected(found);
    } else if (list.length > 0 && !selected) {
      setSelected(list[0]);
    }
  };

  useEffect(() => {
    if (user) {
      loadTrips(user.token);
    }
  }, [user]);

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
        client.subscribe(`/topic/trips/${selected.id}`, () => {
          api.getTrip(user.token, selected.id).then((updated) => {
            setSelected(updated);
            setTrips((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
          });
        });
      },
      onDisconnect: () => setWsConnected(false),
    });
    client.activate();
    return () => {
      client.deactivate();
      setWsConnected(false);
    };
  }, [user, selected?.id]);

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

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setCreatingTrip(true);
    setActionError('');
    try {
      const created = await api.createTrip(user.token, newTrip);
      setTrips((prev) => [created, ...prev]);
      setSelected(created);
      setShowNewTrip(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to create trip');
    } finally {
      setCreatingTrip(false);
    }
  };

  const handleReplan = async (rainyDayFallback: boolean) => {
    if (!user || !selected) return;
    setReplanning(true);
    try {
      const updated = await api.replanTrip(user.token, selected.id, {
        newBudgetInr: rainyDayFallback ? selected.budgetInr : Math.round(selected.budgetInr * 0.8),
        newPace: selected.pace,
        rainyDayFallback,
      });
      setSelected(updated);
    } finally {
      setReplanning(false);
    }
  };

  const handleVote = async (itemId: number) => {
    if (!user || !selected) return;
    setSelected(await api.toggleVote(user.token, selected.id, itemId));
  };

  const handleLock = async (itemId: number) => {
    if (!user || !selected) return;
    setSelected(await api.toggleLock(user.token, selected.id, itemId));
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selected || !itemTitle.trim()) return;
    const updated = await api.addItem(user.token, selected.id, {
      dayNumber: itemDay,
      timeSlot: 'AFTERNOON',
      title: itemTitle,
      description: 'Added by ' + user.fullName,
      category: 'CULTURE',
      estimatedCostInr: Number(itemCost) || 0,
      indoor: false,
    });
    setSelected(updated);
    setItemTitle('');
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selected || !expDesc.trim()) return;
    const updated = await api.addExpense(user.token, selected.id, {
      description: expDesc,
      amountInr: Number(expAmount),
      idempotencyKey: `exp-${user.userId}-${Date.now()}`,
    });
    setSelected(updated);
    setExpDesc('');
    setExpAmount('');
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-5xl w-full grid lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-rose-600 flex items-center justify-center">
                    <Compass className="w-4 h-4 text-white" />
                  </div>
                  <span className="font-bold text-slate-900 tracking-tight">TripSync AI</span>
                </div>
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium">
                  Live WebSockets + AI
                </span>
              </div>

              <div className="pt-2">
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-tight">
                  Plan group trips with live maps &amp; split expenses
                </h1>
                <p className="text-sm text-slate-600 mt-2.5 leading-relaxed">
                  AI-curated itineraries with Open-Meteo weather re-planning, OpenStreetMap pins, collaborative voting, and automatic group settlement.
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-6">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Instant Collaborator Demo
              </p>
              <button
                onClick={() => quickLogin('rohan@tripsync.ai')}
                disabled={authLoading}
                className="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 hover:bg-teal-50/60 border border-slate-200 hover:border-teal-300 text-left transition cursor-pointer disabled:opacity-60"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center">
                    <Users className="w-4 h-4 text-teal-600" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-slate-900">Rohan Mehta</div>
                    <div className="text-xs text-slate-500">rohan@tripsync.ai</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                onClick={() => quickLogin('ananya@tripsync.ai')}
                disabled={authLoading}
                className="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 hover:bg-rose-50/60 border border-slate-200 hover:border-rose-300 text-left transition cursor-pointer disabled:opacity-60"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center">
                    <Users className="w-4 h-4 text-rose-600" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-slate-900">Ananya Verma</div>
                    <div className="text-xs text-slate-500">ananya@tripsync.ai</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 shadow-xs flex flex-col justify-center">
            <form onSubmit={handleAuth} className="space-y-4">
              <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => { setAuthMode('login'); setAuthError(''); }}
                  className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition cursor-pointer ${
                    authMode === 'login' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode('register'); setAuthError(''); }}
                  className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition cursor-pointer ${
                    authMode === 'register' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Create Account
                </button>
              </div>

              {authError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {authError}
                </div>
              )}

              {authMode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aarav Sharma"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-600"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-600"
                />
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold shadow-xs transition disabled:opacity-50 cursor-pointer"
              >
                {authLoading ? 'Authenticating...' : authMode === 'login' ? 'Sign In' : 'Create Account'}
              </button>

              <p className="text-[11px] text-center text-slate-400 pt-1">
                Note: Free-tier backend may take ~30s to wake on the first request.
              </p>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-900">
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-600 flex items-center justify-center shadow-sm">
              <Compass className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="font-bold text-sm text-slate-900 tracking-tight">TripSync AI</div>
              <div className="text-xs text-slate-500">{user.fullName}</div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${
                wsConnected
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-slate-100 border-slate-200 text-slate-500'
              }`}
            >
              <Wifi className="w-3 h-3" />
              {wsConnected ? 'Live Sync' : 'Connecting'}
            </span>
            <button
              onClick={() => setShowNewTrip(!showNewTrip)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white shadow-2xs transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New AI Trip
            </button>
            <button
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {actionError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
            {actionError}
          </div>
        )}

        {showNewTrip && (
          <form onSubmit={handleCreateTrip} className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-slate-900">Create New AI Itinerary</div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_DESTINATIONS.map((city) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() =>
                      setNewTrip({
                        ...newTrip,
                        destination: city,
                        title: newTrip.title || `${city} Getaway`,
                      })
                    }
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition cursor-pointer ${
                      newTrip.destination.toLowerCase() === city.toLowerCase()
                        ? 'bg-rose-50 border-rose-300 text-rose-700'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {city}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-6 gap-3">
              <input
                required
                placeholder="Trip Title (e.g. Goa Beach Escape)"
                value={newTrip.title}
                onChange={(e) => setNewTrip({ ...newTrip, title: e.target.value })}
                className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-rose-600"
              />
              <input
                required
                placeholder="Destination (e.g. Goa, Jaipur, Mumbai)"
                value={newTrip.destination}
                onChange={(e) => setNewTrip({ ...newTrip, destination: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-rose-600"
              />
              <input
                type="number"
                min={1}
                max={10}
                value={newTrip.days}
                onChange={(e) => setNewTrip({ ...newTrip, days: Number(e.target.value) })}
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-rose-600"
                placeholder="Days"
              />
              <input
                type="number"
                value={newTrip.budgetInr}
                onChange={(e) => setNewTrip({ ...newTrip, budgetInr: Number(e.target.value) })}
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-rose-600"
                placeholder="Budget INR"
              />
              <button
                disabled={creatingTrip}
                className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-2xs transition disabled:opacity-50 cursor-pointer"
              >
                {creatingTrip ? 'Planning...' : 'Generate Plan'}
              </button>
            </div>
          </form>
        )}

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-3 space-y-2.5">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-1">Your Trips</h2>
            {trips.map((t) => (
              <button
                key={t.id}
                onClick={() => setSelected(t)}
                className={`w-full text-left p-4 rounded-2xl border transition cursor-pointer ${
                  selected?.id === t.id
                    ? 'bg-white border-rose-400 shadow-xs'
                    : 'bg-white/70 border-slate-200/80 hover:border-slate-300 hover:bg-white'
                }`}
              >
                <div className="font-semibold text-sm text-slate-900">{t.title}</div>
                <div className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                  <MapPin className="w-3 h-3 text-rose-500" />
                  {t.destination} · {t.days}d
                </div>
                <div className="text-[11px] font-semibold text-teal-700 mt-2">
                  Budget: ₹{t.budgetInr.toLocaleString()}
                </div>
              </button>
            ))}
          </div>

          {selected && (
            <div className="lg:col-span-9 space-y-5">
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">{selected.title}</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    {selected.destination} · {selected.pace} Pace · Est.{' '}
                    <span className="font-semibold text-slate-800">
                      ₹{selected.totalEstimatedCostInr.toLocaleString()}
                    </span>{' '}
                    / ₹{selected.budgetInr.toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => handleReplan(true)}
                    disabled={replanning}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-xs font-medium transition cursor-pointer disabled:opacity-50"
                  >
                    <CloudRain className="w-3.5 h-3.5" />
                    Rainy-Day Indoor Re-Plan
                  </button>
                  <button
                    onClick={() => handleReplan(false)}
                    disabled={replanning}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-medium transition cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${replanning ? 'animate-spin' : ''}`} />
                    Trim Budget (-20%)
                  </button>
                </div>
              </div>

              <div className="grid md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <TripMap centerLat={selected.latitude} centerLon={selected.longitude} items={selected.items} />
                </div>
                <div className="bg-white border border-slate-200/90 rounded-2xl p-4 space-y-2.5 shadow-2xs">
                  <div className="text-xs font-semibold text-slate-900">Open-Meteo Forecast</div>
                  {selected.weather.map((w, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs"
                    >
                      <span className="text-slate-600 font-medium">{w.date}</span>
                      <span className="flex items-center gap-1.5 font-semibold text-slate-900">
                        {w.rainy ? (
                          <CloudRain className="w-3.5 h-3.5 text-sky-500" />
                        ) : (
                          <Sun className="w-3.5 h-3.5 text-amber-500" />
                        )}
                        {Math.round(w.maxTempC)}°C ({w.precipitationProb}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 border-b border-slate-200 pb-3">
                <button
                  onClick={() => setActiveTab('itinerary')}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    activeTab === 'itinerary'
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Itinerary &amp; Voting ({selected.items.length})
                </button>
                <button
                  onClick={() => setActiveTab('expenses')}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    activeTab === 'expenses'
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5" />
                  Split Expenses ({selected.expenses.length})
                </button>
              </div>

              {activeTab === 'itinerary' ? (
                <div className="space-y-4">
                  <form onSubmit={handleAddItem} className="flex flex-wrap gap-2 bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-2xs">
                    <input
                      value={itemTitle}
                      onChange={(e) => setItemTitle(e.target.value)}
                      placeholder="Suggest a custom stop..."
                      className="flex-1 min-w-[180px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-rose-600"
                    />
                    <input
                      type="number"
                      min={1}
                      max={selected.days}
                      value={itemDay}
                      onChange={(e) => setItemDay(Number(e.target.value))}
                      className="w-20 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                    />
                    <input
                      type="number"
                      value={itemCost}
                      onChange={(e) => setItemCost(e.target.value)}
                      placeholder="Cost ₹"
                      className="w-24 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                    />
                    <button className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs text-white font-semibold transition cursor-pointer">
                      + Add Stop
                    </button>
                  </form>

                  <div className="space-y-2.5">
                    {selected.items.map((item) => (
                      <div
                        key={item.id}
                        className="p-4 rounded-2xl bg-white border border-slate-200/90 flex flex-wrap sm:flex-nowrap items-start justify-between gap-4 shadow-2xs"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
                              Day {item.dayNumber} · {item.timeSlot}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                              {item.category}
                            </span>
                            {item.indoor && (
                              <span className="px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 font-medium">
                                Indoor
                              </span>
                            )}
                          </div>
                          <div className="font-semibold text-sm text-slate-900 mt-2">{item.title}</div>
                          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{item.description}</p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-bold text-teal-700 mr-1">
                            ₹{item.estimatedCostInr.toLocaleString()}
                          </span>
                          <button
                            onClick={() => handleVote(item.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${
                              item.votedByMe
                                ? 'bg-teal-50 border-teal-300 text-teal-700'
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <ThumbsUp className="w-3 h-3" />
                            {item.voteCount}
                          </button>
                          <button
                            onClick={() => handleLock(item.id)}
                            title="Lock item so re-plan keeps it"
                            className={`p-1.5 rounded-xl border transition cursor-pointer ${
                              item.locked
                                ? 'bg-amber-50 border-amber-300 text-amber-700'
                                : 'bg-slate-50 border-slate-200 text-slate-400 hover:text-slate-700'
                            }`}
                          >
                            {item.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-3 shadow-2xs">
                    <div className="font-semibold text-sm text-slate-900">Log Group Expense</div>
                    <form onSubmit={handleAddExpense} className="flex gap-2">
                      <input
                        required
                        value={expDesc}
                        onChange={(e) => setExpDesc(e.target.value)}
                        placeholder="e.g. Beach Shack Dinner"
                        className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-rose-600"
                      />
                      <input
                        required
                        type="number"
                        value={expAmount}
                        onChange={(e) => setExpAmount(e.target.value)}
                        placeholder="₹ Amount"
                        className="w-24 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                      />
                      <button className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer">
                        Add
                      </button>
                    </form>
                    <div className="space-y-2 pt-2">
                      {selected.expenses.map((ex) => (
                        <div
                          key={ex.id}
                          className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-slate-900">{ex.description}</div>
                            <div className="text-[11px] text-slate-500">Paid by {ex.paidByName}</div>
                          </div>
                          <span className="font-bold text-teal-700">₹{ex.amountInr.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-3 shadow-2xs">
                    <div className="font-semibold text-sm text-slate-900">Simplified Settlements</div>
                    {selected.settlements.length === 0 ? (
                      <p className="text-xs text-slate-500">All settled up!</p>
                    ) : (
                      selected.settlements.map((s, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between text-xs"
                        >
                          <span className="text-slate-700">
                            <strong className="text-rose-700">{s.fromUser}</strong> pays{' '}
                            <strong className="text-emerald-700">{s.toUser}</strong>
                          </span>
                          <span className="font-bold text-slate-900">₹{s.amountInr.toLocaleString()}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
