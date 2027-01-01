import { useEffect, useState } from 'react';
import { Client } from '@stomp/stompjs';
import {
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
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  // New trip form
  const [showNewTrip, setShowNewTrip] = useState(false);
  const [newTrip, setNewTrip] = useState({
    title: '',
    destination: '',
    days: 3,
    budgetInr: 30000,
    pace: 'BALANCED',
    interests: 'Food, Heritage, Cafes',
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

  // Real-time STOMP WebSocket subscription
  useEffect(() => {
    if (!user || !selected) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const client = new Client({
      brokerURL: `${protocol}//${window.location.host}/ws`,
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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const u = await api.login(email, password);
      localStorage.setItem('tripsync_user', JSON.stringify(u));
      setUser(u);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login failed');
    }
  };

  const quickLogin = async (demoEmail: string) => {
    const u = await api.login(demoEmail, 'password123');
    localStorage.setItem('tripsync_user', JSON.stringify(u));
    setUser(u);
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
    const created = await api.createTrip(user.token, newTrip);
    setTrips((prev) => [created, ...prev]);
    setSelected(created);
    setShowNewTrip(false);
  };

  const handleReplan = async (rainyDayFallback: boolean) => {
    if (!user || !selected) return;
    const updated = await api.replanTrip(user.token, selected.id, {
      newBudgetInr: rainyDayFallback ? selected.budgetInr : Math.round(selected.budgetInr * 0.8),
      newPace: selected.pace,
      rainyDayFallback,
    });
    setSelected(updated);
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
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="max-w-3xl w-full grid md:grid-cols-2 gap-6 bg-slate-900 border border-slate-800 rounded-2xl p-8">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-medium">
              <Compass className="w-3.5 h-3.5" />
              Real-Time WebSockets + AI Planner
            </div>
            <h1 className="text-3xl font-bold text-white">TripSync AI</h1>
            <p className="text-sm text-slate-400">
              Collaborative smart travel planner with live STOMP WebSocket sync, Open-Meteo weather
              re-planning, OpenStreetMap pins, group voting, and idempotent expense splitting.
            </p>
            <div className="space-y-2.5 pt-2">
              <p className="text-xs font-semibold uppercase text-slate-400">1-Click Collaborator Demo</p>
              <button
                onClick={() => quickLogin('rohan@tripsync.ai')}
                className="w-full flex items-center gap-3 p-3 rounded-xl bg-slate-800 hover:bg-slate-700/80 border border-slate-700 text-left"
              >
                <Users className="w-4 h-4 text-teal-400" />
                <div>
                  <div className="text-sm font-medium text-white">Rohan Mehta</div>
                  <div className="text-xs text-slate-400">rohan@tripsync.ai</div>
                </div>
              </button>
              <button
                onClick={() => quickLogin('ananya@tripsync.ai')}
                className="w-full flex items-center gap-3 p-3 rounded-xl bg-slate-800 hover:bg-slate-700/80 border border-slate-700 text-left"
              >
                <Users className="w-4 h-4 text-sky-400" />
                <div>
                  <div className="text-sm font-medium text-white">Ananya Verma</div>
                  <div className="text-xs text-slate-400">ananya@tripsync.ai</div>
                </div>
              </button>
            </div>
          </div>

          <form onSubmit={handleLogin} className="bg-slate-950/60 border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="font-semibold text-white">Sign In</h2>
            {authError && <div className="text-xs text-rose-400">{authError}</div>}
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
            />
            <button className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium">
              Sign In
            </button>
            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-slate-800"></div>
              <span className="shrink mx-3 text-[11px] text-slate-500 uppercase">or</span>
              <div className="flex-grow border-t border-slate-800"></div>
            </div>
            <a
              href="/oauth2/authorization/google"
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-900 font-medium text-sm transition"
            >
              Continue with Google
            </a>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-20 bg-slate-900/90 backdrop-blur border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Compass className="w-6 h-6 text-indigo-400" />
            <div>
              <div className="font-bold text-sm text-white">TripSync AI</div>
              <div className="text-[11px] text-slate-400">{user.fullName}</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border ${
                wsConnected
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              <Wifi className="w-3 h-3" />
              {wsConnected ? 'Live Sync' : 'Connecting'}
            </span>
            <button
              onClick={() => setShowNewTrip(!showNewTrip)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              New AI Trip
            </button>
            <button
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {showNewTrip && (
          <form onSubmit={handleCreateTrip} className="bg-slate-900 border border-slate-800 rounded-xl p-5 grid sm:grid-cols-6 gap-3">
            <input
              required
              placeholder="Trip Title (e.g. Goa Beach Escape)"
              value={newTrip.title}
              onChange={(e) => setNewTrip({ ...newTrip, title: e.target.value })}
              className="sm:col-span-2 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
            />
            <input
              required
              placeholder="Destination (e.g. Goa, Tokyo, Paris)"
              value={newTrip.destination}
              onChange={(e) => setNewTrip({ ...newTrip, destination: e.target.value })}
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
            />
            <input
              type="number"
              min={1}
              max={10}
              value={newTrip.days}
              onChange={(e) => setNewTrip({ ...newTrip, days: Number(e.target.value) })}
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
              placeholder="Days"
            />
            <input
              type="number"
              value={newTrip.budgetInr}
              onChange={(e) => setNewTrip({ ...newTrip, budgetInr: Number(e.target.value) })}
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
              placeholder="Budget INR"
            />
            <button className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-medium">
              Generate Plan
            </button>
          </form>
        )}

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Sidebar Trips */}
          <div className="lg:col-span-3 space-y-3">
            <h2 className="text-xs font-semibold uppercase text-slate-400">Your Trips</h2>
            {trips.map((t) => (
              <button
                key={t.id}
                onClick={() => setSelected(t)}
                className={`w-full text-left p-4 rounded-xl border transition ${
                  selected?.id === t.id
                    ? 'bg-indigo-500/10 border-indigo-500/50'
                    : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="font-semibold text-sm text-white">{t.title}</div>
                <div className="text-xs text-slate-400 flex items-center gap-1 mt-1">
                  <MapPin className="w-3 h-3" />
                  {t.destination} • {t.days}d
                </div>
                <div className="text-[11px] text-teal-400 mt-2">
                  Budget: ₹{t.budgetInr.toLocaleString()}
                </div>
              </button>
            ))}
          </div>

          {/* Main Trip Workspace */}
          {selected && (
            <div className="lg:col-span-9 space-y-5">
              {/* Header + Re-plan Actions */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-white">{selected.title}</h2>
                  <p className="text-xs text-slate-400 mt-1">
                    {selected.destination} • {selected.pace} Pace • Est. ₹
                    {selected.totalEstimatedCostInr.toLocaleString()} / ₹{selected.budgetInr.toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => handleReplan(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-300 text-xs"
                  >
                    <CloudRain className="w-3.5 h-3.5" />
                    Rainy-Day Indoor Re-Plan
                  </button>
                  <button
                    onClick={() => handleReplan(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-300 text-xs"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Trim Budget (-20%)
                  </button>
                </div>
              </div>

              {/* Map + Weather */}
              <div className="grid md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <TripMap centerLat={selected.latitude} centerLon={selected.longitude} items={selected.items} />
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-300">Open-Meteo Forecast</div>
                  {selected.weather.map((w, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 rounded-lg bg-slate-950 border border-slate-800 text-xs"
                    >
                      <span className="text-slate-300">{w.date}</span>
                      <span className="flex items-center gap-1.5">
                        {w.rainy ? (
                          <CloudRain className="w-3.5 h-3.5 text-sky-400" />
                        ) : (
                          <Sun className="w-3.5 h-3.5 text-amber-400" />
                        )}
                        {Math.round(w.maxTempC)}°C ({w.precipitationProb}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tabs */}
              <div className="flex gap-2 border-b border-slate-800 pb-2">
                <button
                  onClick={() => setActiveTab('itinerary')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-medium ${
                    activeTab === 'itinerary' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400'
                  }`}
                >
                  Itinerary &amp; Group Voting ({selected.items.length})
                </button>
                <button
                  onClick={() => setActiveTab('expenses')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 ${
                    activeTab === 'expenses' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400'
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5" />
                  Split Expenses &amp; Settlements ({selected.expenses.length})
                </button>
              </div>

              {activeTab === 'itinerary' ? (
                <div className="space-y-4">
                  <form onSubmit={handleAddItem} className="flex flex-wrap gap-2 bg-slate-900 border border-slate-800 rounded-xl p-3">
                    <input
                      value={itemTitle}
                      onChange={(e) => setItemTitle(e.target.value)}
                      placeholder="Suggest a custom stop..."
                      className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                    />
                    <input
                      type="number"
                      min={1}
                      max={selected.days}
                      value={itemDay}
                      onChange={(e) => setItemDay(Number(e.target.value))}
                      className="w-20 px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                    />
                    <input
                      type="number"
                      value={itemCost}
                      onChange={(e) => setItemCost(e.target.value)}
                      placeholder="Cost ₹"
                      className="w-24 px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                    />
                    <button className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs text-white font-medium">
                      + Add Stop
                    </button>
                  </form>

                  <div className="space-y-2.5">
                    {selected.items.map((item) => (
                      <div
                        key={item.id}
                        className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-start justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-semibold">
                              Day {item.dayNumber} • {item.timeSlot}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300">{item.category}</span>
                            {item.indoor && (
                              <span className="px-2 py-0.5 rounded bg-sky-500/10 text-sky-300">Indoor</span>
                            )}
                          </div>
                          <div className="font-semibold text-sm text-white mt-1.5">{item.title}</div>
                          <p className="text-xs text-slate-400 mt-0.5">{item.description}</p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-medium text-teal-400 mr-1">
                            ₹{item.estimatedCostInr.toLocaleString()}
                          </span>
                          <button
                            onClick={() => handleVote(item.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs ${
                              item.votedByMe
                                ? 'bg-teal-500/20 border-teal-500/40 text-teal-300'
                                : 'bg-slate-950 border-slate-800 text-slate-300'
                            }`}
                          >
                            <ThumbsUp className="w-3 h-3" />
                            {item.voteCount}
                          </button>
                          <button
                            onClick={() => handleLock(item.id)}
                            title="Lock item so re-plan keeps it"
                            className={`p-1.5 rounded-lg border ${
                              item.locked
                                ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                                : 'bg-slate-950 border-slate-800 text-slate-400'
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
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
                    <div className="font-semibold text-sm text-white">Log Group Expense</div>
                    <form onSubmit={handleAddExpense} className="flex gap-2">
                      <input
                        required
                        value={expDesc}
                        onChange={(e) => setExpDesc(e.target.value)}
                        placeholder="e.g. Ramen Dinner"
                        className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                      />
                      <input
                        required
                        type="number"
                        value={expAmount}
                        onChange={(e) => setExpAmount(e.target.value)}
                        placeholder="₹ Amount"
                        className="w-24 px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                      />
                      <button className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium">
                        Add
                      </button>
                    </form>
                    <div className="space-y-2 pt-2">
                      {selected.expenses.map((ex) => (
                        <div
                          key={ex.id}
                          className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs"
                        >
                          <div>
                            <div className="font-medium text-white">{ex.description}</div>
                            <div className="text-[11px] text-slate-400">Paid by {ex.paidByName}</div>
                          </div>
                          <span className="font-semibold text-teal-400">₹{ex.amountInr.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
                    <div className="font-semibold text-sm text-white">Simplified Settlements</div>
                    {selected.settlements.length === 0 ? (
                      <p className="text-xs text-slate-400">All settled up!</p>
                    ) : (
                      selected.settlements.map((s, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-xs"
                        >
                          <span>
                            <strong className="text-amber-300">{s.fromUser}</strong> pays{' '}
                            <strong className="text-emerald-300">{s.toUser}</strong>
                          </span>
                          <span className="font-bold text-white">₹{s.amountInr.toLocaleString()}</span>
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
