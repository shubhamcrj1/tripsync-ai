import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CloudRain,
  Compass,
  Github,
  Lock,
  MapPin,
  Menu,
  Route,
  Share2,
  Sparkles,
  Users,
  Wallet,
  Wifi,
  X,
} from 'lucide-react';
import { api } from '../api';
import type { AuthUser } from '../types';

interface Props {
  onLogin: (user: AuthUser) => void;
}

interface DemoRouteStop {
  id: number;
  name: string;
  slot: string;
  x: number;
  y: number;
  locked?: boolean;
}

interface DestinationDemo {
  id: string;
  name: string;
  subtitle: string;
  budget: string;
  rawKm: string;
  optimizedKm: string;
  savedKm: string;
  stopsRaw: DemoRouteStop[];
  stopsOptimized: DemoRouteStop[];
  liveEvent: string;
}

const DESTINATIONS: DestinationDemo[] = [
  {
    id: 'goa',
    name: 'Goa · 3 Days',
    subtitle: 'Beaches, Heritage & Coastal Cafes',
    budget: '₹28,500',
    rawKm: '24.8 km',
    optimizedKm: '16.2 km',
    savedKm: '8.6 km saved',
    liveEvent: 'Ananya voted on Fort Aguada · +1',
    stopsRaw: [
      { id: 1, name: 'Chapora Fort', slot: '09:00', x: 58, y: 36, locked: true },
      { id: 2, name: 'Fontainhas Walk', slot: '13:00', x: 185, y: 124 },
      { id: 3, name: 'Anjuna Flea Market', slot: '16:00', x: 76, y: 66 },
      { id: 4, name: 'Dona Paula Jetty', slot: '19:00', x: 222, y: 142 },
    ],
    stopsOptimized: [
      { id: 1, name: 'Chapora Fort', slot: '09:00', x: 58, y: 36, locked: true },
      { id: 2, name: 'Anjuna Flea Market', slot: '12:00', x: 76, y: 66 },
      { id: 3, name: 'Fontainhas Walk', slot: '15:30', x: 185, y: 124 },
      { id: 4, name: 'Dona Paula Jetty', slot: '18:30', x: 222, y: 142 },
    ],
  },
  {
    id: 'jaipur',
    name: 'Jaipur · 4 Days',
    subtitle: 'Forts, Bazaars & Stepwells',
    budget: '₹22,000',
    rawKm: '31.4 km',
    optimizedKm: '19.5 km',
    savedKm: '11.9 km saved',
    liveEvent: 'Rohan logged ₹1,450 · Chokhi Dhani',
    stopsRaw: [
      { id: 1, name: 'Amber Fort', slot: '08:30', x: 214, y: 34, locked: true },
      { id: 2, name: 'Patrika Gate', slot: '12:30', x: 64, y: 142 },
      { id: 3, name: 'Hawa Mahal', slot: '15:30', x: 156, y: 78 },
      { id: 4, name: 'Nahargarh Sunset', slot: '18:00', x: 96, y: 52 },
    ],
    stopsOptimized: [
      { id: 1, name: 'Amber Fort', slot: '08:30', x: 214, y: 34, locked: true },
      { id: 2, name: 'Hawa Mahal', slot: '12:00', x: 156, y: 78 },
      { id: 3, name: 'Nahargarh Sunset', slot: '15:30', x: 96, y: 52 },
      { id: 4, name: 'Patrika Gate', slot: '19:00', x: 64, y: 142 },
    ],
  },
  {
    id: 'tokyo',
    name: 'Tokyo · 5 Days',
    subtitle: 'Shibuya, Asakusa & Ramen Alleys',
    budget: '₹94,000',
    rawKm: '29.0 km',
    optimizedKm: '18.4 km',
    savedKm: '10.6 km saved',
    liveEvent: '2-Opt TSP reordered Day 2 · 409-safe',
    stopsRaw: [
      { id: 1, name: 'Senso-ji Temple', slot: '09:00', x: 224, y: 42, locked: true },
      { id: 2, name: 'Meiji Jingu', slot: '13:00', x: 62, y: 112 },
      { id: 3, name: 'teamLab Planets', slot: '16:00', x: 196, y: 138 },
      { id: 4, name: 'Shibuya Sky', slot: '19:00', x: 86, y: 136 },
    ],
    stopsOptimized: [
      { id: 1, name: 'Senso-ji Temple', slot: '09:00', x: 224, y: 42, locked: true },
      { id: 2, name: 'teamLab Planets', slot: '12:30', x: 196, y: 138 },
      { id: 3, name: 'Shibuya Sky', slot: '16:00', x: 86, y: 136 },
      { id: 4, name: 'Meiji Jingu', slot: '18:30', x: 62, y: 112 },
    ],
  },
];

function useRevealObserver() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const elements = root.querySelectorAll('.reveal-section');
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return containerRef;
}

export function LandingPage({ onLogin }: Props) {
  const pageRef = useRevealObserver();
  const [destIdx, setDestIdx] = useState(0);
  const [optimized, setOptimized] = useState(true);
  const [replanMode, setReplanMode] = useState<'rain' | 'budget'>('rain');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Auth form state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [oauthNotice, setOauthNotice] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const dest = DESTINATIONS[destIdx];
  const activeStops = optimized ? dest.stopsOptimized : dest.stopsRaw;
  const polylinePoints = activeStops.map((s) => `${s.x},${s.y}`).join(' ');
  const apiOrigin = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setOauthNotice('');
    setAuthLoading(true);
    try {
      const authUser =
        authMode === 'login'
          ? await api.login(email, password)
          : await api.register(email, password, fullName);
      onLogin(authUser);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const quickLogin = async (demoEmail: string) => {
    setAuthError('');
    setOauthNotice('');
    setAuthLoading(true);
    try {
      const authUser = await api.login(demoEmail, 'password123');
      onLogin(authUser);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const openAuth = (targetMode: 'login' | 'register') => {
    setAuthMode(targetMode);
    setAuthError('');
    setOauthNotice('');
    setAuthModalOpen(true);
  };

  const handleSecondaryOAuth = (providerName: string) => {
    setOauthNotice(
      `${providerName} OAuth is ready for enterprise configuration. Use Google OAuth or an instant demo collaborator below to jump right in.`
    );
  };

  const renderAuthCard = (inModal = false) => (
    <div className={inModal ? 'space-y-4' : 'bg-white border border-slate-200/80 rounded-3xl p-7 sm:p-9 shadow-sm space-y-5'}>
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-2xl w-fit">
        {(['login', 'register'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setAuthMode(m);
              setAuthError('');
              setOauthNotice('');
            }}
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

      {oauthNotice && (
        <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-medium">
          {oauthNotice}
        </div>
      )}

      <form onSubmit={handleAuth} className="space-y-3.5">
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
          {authLoading ? 'Signing in...' : authMode === 'login' ? 'Sign In to TripSync' : 'Create TripSync Account'}
        </button>
      </form>

      <div className="relative flex items-center">
        <div className="flex-grow border-t border-slate-200" />
        <span className="shrink mx-3 text-[11px] font-medium text-slate-400">OR CONTINUE WITH</span>
        <div className="flex-grow border-t border-slate-200" />
      </div>

      <div className="grid sm:grid-cols-2 gap-2.5">
        <a
          href={`${apiOrigin}/oauth2/authorization/google`}
          className="py-2.5 px-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs sm:text-sm shadow-2xs transition flex items-center justify-center gap-2"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
            <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
          </svg>
          Google
        </a>
        <button
          type="button"
          onClick={() => handleSecondaryOAuth('GitHub')}
          className="py-2.5 px-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs sm:text-sm shadow-2xs transition flex items-center justify-center gap-2 cursor-pointer"
        >
          <Github className="w-4 h-4 text-slate-800 shrink-0" />
          GitHub
        </button>
      </div>
    </div>
  );

  return (
    <div ref={pageRef} className="min-h-screen bg-[#FAF8F5] text-slate-900 overflow-x-hidden">
      {/* Auth Modal */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setAuthModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 shadow-2xl animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-rose-600 flex items-center justify-center">
                  <Compass className="w-4 h-4 text-white" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">TripSync AI</div>
                  <div className="text-[11px] text-slate-500">Collaborative Travel OS</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderAuthCard(true)}
          </div>
        </div>
      )}

      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-rose-600 flex items-center justify-center shadow-xs">
              <Compass className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="font-bold text-slate-900 tracking-tight text-base">TripSync AI</span>
              <span className="hidden sm:inline-flex ml-2 items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-teal-700 text-[11px] font-semibold">
                <Wifi className="w-3 h-3" />
                Live STOMP Sync
              </span>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-rose-600 transition">Features</a>
            <a href="#replan-preview" className="hover:text-rose-600 transition">AI Re-Plan Diffs</a>
            <a href="#auth" className="hover:text-rose-600 transition">Collaborate</a>
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <button
              type="button"
              id="nav-signin-btn"
              onClick={() => openAuth('login')}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              id="nav-signup-btn"
              onClick={() => openAuth('register')}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold shadow-xs transition cursor-pointer"
            >
              Start Planning
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-xl border border-slate-200 text-slate-700 cursor-pointer"
            aria-label="Toggle navigation"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-slate-200 px-4 py-4 space-y-3">
            <a href="#features" onClick={() => setMobileMenuOpen(false)} className="block text-sm font-medium text-slate-700">
              Features
            </a>
            <a href="#replan-preview" onClick={() => setMobileMenuOpen(false)} className="block text-sm font-medium text-slate-700">
              AI Re-Plan Diffs
            </a>
            <a href="#auth" onClick={() => setMobileMenuOpen(false)} className="block text-sm font-medium text-slate-700">
              Collaborate
            </a>
            <div className="pt-2 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAuth('login');
                }}
                className="flex-1 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAuth('register');
                }}
                className="flex-1 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold"
              >
                Start Planning
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6 animate-fade-up">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-600">
              <Route className="w-4 h-4" />
              2-Opt TSP Routing · WebSockets · Settlement OS
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 leading-[1.08]">
              Plan Smarter Trips Together, in Real Time.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              TripSync AI combines geographic 2-Opt route optimization, live WebSocket collaboration, weather-safe AI replanning with diff previews, and effortless Who-Pays-Whom settlements.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#auth"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm shadow-sm transition"
              >
                Launch Group Trip
                <ArrowRight className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={() => openAuth('register')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-sm shadow-2xs transition cursor-pointer"
              >
                Create Free Account
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200/80 max-w-lg">
              <div>
                <div className="text-lg font-bold text-slate-900 font-mono-num">2-Opt</div>
                <div className="text-xs text-slate-500">Haversine TSP Solver</div>
              </div>
              <div>
                <div className="text-lg font-bold text-slate-900 font-mono-num">STOMP</div>
                <div className="text-xs text-slate-500">409-Safe Live Sync</div>
              </div>
              <div>
                <div className="text-lg font-bold text-slate-900 font-mono-num">₹ / .ics</div>
                <div className="text-xs text-slate-500">Ledger &amp; Offline Export</div>
              </div>
            </div>
          </div>

          {/* Interactive 2-Opt Route & Live Collaboration Simulator */}
          <div className="lg:col-span-6 animate-fade-up" style={{ animationDelay: '120ms' }}>
            <div className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 shadow-lg space-y-4 animate-float-slow">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Interactive Route Optimizer
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">{dest.subtitle}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  {DESTINATIONS.map((d, idx) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDestIdx(idx)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                        idx === destIdx
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {d.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Animated SVG Route Canvas */}
              <div className="relative rounded-2xl bg-[#F4F6F4] border border-slate-200/80 p-4 overflow-hidden">
                <div className="flex items-center justify-between mb-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-teal-700 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-full">
                    <Sparkles className="w-3 h-3" />
                    {dest.liveEvent}
                  </div>
                  <button
                    type="button"
                    onClick={() => setOptimized((v) => !v)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      optimized
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {optimized ? '2-Opt Active' : 'Run 2-Opt Optimize'}
                  </button>
                </div>

                <svg viewBox="0 0 280 175" className="w-full h-44" aria-hidden="true">
                  <polyline
                    key={`${dest.id}-${optimized}`}
                    points={polylinePoints}
                    fill="none"
                    stroke={optimized ? '#E11D48' : '#94A3B8'}
                    strokeWidth="2.8"
                    strokeDasharray={optimized ? '6 4' : '4 4'}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="animate-draw-route"
                  />
                  {activeStops.map((stop, idx) => (
                    <g key={stop.id}>
                      <circle
                        cx={stop.x}
                        cy={stop.y}
                        r="11"
                        fill={optimized ? '#E11D48' : '#475569'}
                        stroke="#ffffff"
                        strokeWidth="2.5"
                      />
                      <text
                        x={stop.x}
                        y={stop.y + 3.5}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="10"
                        fontWeight="700"
                      >
                        {idx + 1}
                      </text>
                    </g>
                  ))}
                </svg>

                <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200/70">
                  <div className="text-slate-600">
                    Day 1 Distance:{' '}
                    <span className="font-mono-num font-bold text-slate-900">
                      {optimized ? dest.optimizedKm : dest.rawKm}
                    </span>
                  </div>
                  <div className="font-mono-num font-bold text-teal-700">
                    {optimized ? dest.savedKm : 'Unoptimized order'}
                  </div>
                </div>
              </div>

              {/* Stop Cards Strip */}
              <div className="grid grid-cols-2 gap-2.5">
                {activeStops.map((stop, idx) => (
                  <div
                    key={stop.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono-num text-slate-400">
                        Stop #{idx + 1} · {stop.slot}
                      </div>
                      <div className="text-xs font-semibold text-slate-900 truncate">{stop.name}</div>
                    </div>
                    {stop.locked && <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-slate-200/80">
        <div className="reveal-section max-w-2xl mb-10">
          <div className="text-xs font-semibold uppercase tracking-wider text-rose-600 mb-2">
            Built for Real Groups
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Everything your crew needs from first pin to final settlement
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-2.5">
            No more scattered spreadsheets, broken map links, or awkward expense math at the end of a trip.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: MapPin,
              title: '2-Opt TSP Route Map',
              desc: 'Carto Voyager basemap with numbered stop pins, day polylines, and Nearest-Neighbor + 2-opt local search optimization.',
              accent: 'text-rose-600 bg-rose-50',
            },
            {
              icon: Users,
              title: 'Live STOMP Collaboration',
              desc: 'Typed WebSocket deltas sync votes, drag-and-drop reschedules, and locks with JPA @Version 409 Conflict protection.',
              accent: 'text-teal-600 bg-teal-50',
            },
            {
              icon: CloudRain,
              title: 'Safe AI Re-Plan Diffs',
              desc: 'Preview replaced vs. added stops, preserved locked anchors, and exact ₹ budget deltas before committing any AI change.',
              accent: 'text-amber-600 bg-amber-50',
            },
            {
              icon: Wallet,
              title: 'Who Pays Whom Ledger',
              desc: 'Idempotent expense logging, category burn-down charts, settle toggles, and simplified greedy settlement graphs.',
              accent: 'text-sky-600 bg-sky-50',
            },
          ].map((feat, idx) => (
            <div
              key={feat.title}
              className="reveal-section bg-white border border-slate-200/90 rounded-2xl p-6 shadow-2xs hover:shadow-md hover:-translate-y-1 transition-all duration-300"
              style={{ transitionDelay: `${idx * 70}ms` }}
            >
              <div className={`w-10 h-10 rounded-xl ${feat.accent} flex items-center justify-center mb-4`}>
                <feat.icon className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">{feat.title}</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive AI Re-Plan Diff & Export Showcase */}
      <section id="replan-preview" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="reveal-section bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-10 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8 border-b border-slate-100">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-rose-600 mb-1">
                Safe AI Re-Planning
              </div>
              <h2 className="text-2xl font-bold text-slate-900">
                Inspect every diff before your itinerary changes
              </h2>
            </div>
            <div className="inline-flex p-1 rounded-xl bg-slate-100 w-fit">
              <button
                type="button"
                onClick={() => setReplanMode('rain')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  replanMode === 'rain' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Rainy Day Fallback
              </button>
              <button
                type="button"
                onClick={() => setReplanMode('budget')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  replanMode === 'budget' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Budget Trim (-20%)
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-6 pt-8">
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                  Locked Preserved
                </span>
                <Lock className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-sm font-bold text-slate-900">Chapora Fort Morning</div>
              <p className="text-xs text-slate-600">
                Locked stops are never overwritten by AI replanning—your group&apos;s must-do anchors stay intact.
              </p>
            </div>

            <div className="rounded-2xl bg-rose-50/60 border border-rose-200/80 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-700 bg-white border border-rose-200 px-2.5 py-0.5 rounded-full">
                  Replaced Stop
                </span>
                <span className="text-xs font-mono-num font-bold text-rose-700">
                  {replanMode === 'rain' ? 'Outdoor → Indoor' : '₹3,200 → ₹1,400'}
                </span>
              </div>
              <div className="text-sm font-bold text-slate-900 line-through decoration-rose-400">
                {replanMode === 'rain' ? 'Baga Beach Kayaking' : 'Private Yacht Sunset Cruise'}
              </div>
              <div className="text-sm font-bold text-teal-800">
                → {replanMode === 'rain' ? 'Houses of Goa Museum & Cafe' : 'Dona Paula Coastal Walk & Street Food'}
              </div>
            </div>

            <div className="rounded-2xl bg-teal-50/60 border border-teal-200/80 p-5 space-y-3 flex flex-col justify-between">
              <div>
                <div className="text-xs font-bold text-teal-800 uppercase tracking-wider">
                  Share &amp; Offline Ready
                </div>
                <div className="text-sm font-bold text-slate-900 mt-1.5">
                  Budget Delta: <span className="font-mono-num text-teal-700">{replanMode === 'rain' ? '-₹450' : '-₹1,800'}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-600 pt-2">
                <Share2 className="w-3.5 h-3.5 text-teal-700" />
                <span>Read-only share links + .ics calendar + print PDF</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Auth & Demo Collaborators Section */}
      <section id="auth" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="reveal-section grid lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-3xl p-7 sm:p-9 flex flex-col justify-between shadow-sm">
            <div className="space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-rose-600">
                Instant Demo Collaborators
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                Jump into a live collaborative trip in one click
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Open two browser tabs as Rohan and Ananya to experience real-time WebSocket sync, voting, drag-and-drop scheduling, and expense settlements.
              </p>
            </div>

            <div className="pt-6 space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                {[
                  { name: 'Rohan', role: 'Trip Organizer', email: 'rohan@tripsync.ai' },
                  { name: 'Ananya', role: 'Co-Planner', email: 'ananya@tripsync.ai' },
                ].map((demo) => (
                  <button
                    key={demo.email}
                    type="button"
                    onClick={() => quickLogin(demo.email)}
                    disabled={authLoading}
                    className="p-4 rounded-2xl border border-slate-200 hover:border-rose-300 hover:bg-rose-50/50 text-left transition cursor-pointer disabled:opacity-60"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900">{demo.name}</span>
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                    </div>
                    <div className="text-xs text-rose-600 font-medium mt-0.5">{demo.role}</div>
                    <div className="text-[11px] text-slate-500 truncate mt-1">{demo.email}</div>
                  </button>
                ))}
              </div>

              <div className="rounded-2xl bg-[#FAF8F5] border border-slate-200/80 p-4 flex items-center gap-3 text-xs text-slate-600">
                <Calendar className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Includes pre-seeded Goa &amp; Jaipur itineraries, Leaflet route maps, and sample group expenses.</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">{renderAuthCard(false)}</div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-rose-600" />
            <span className="font-semibold text-slate-800">TripSync AI</span>
            <span>· Java 21 · Spring Boot 3.4 · STOMP WebSockets · Leaflet</span>
          </div>
          <div>Collaborative travel itinerary, 2-Opt routing &amp; expense settlement platform.</div>
        </div>
      </footer>
    </div>
  );
}
