import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  CloudRain,
  Compass,
  Github,
  Heart,
  Lock,
  MapPin,
  Menu,
  Route,
  Share2,
  Sparkles,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { api } from '../api';
import mapIllustration from '../assets/tripsync-map.jpg';
import coastalScene from '../assets/tripsync-scene.jpg';
import type { AuthUser } from '../types';

interface Props {
  onLogin: (user: AuthUser) => void;
}

interface DestinationShowcase {
  id: string;
  label: string;
  subtitle: string;
  budget: string;
  timeSaved: string;
  liveNote: string;
  stops: { name: string; time: string; locked?: boolean }[];
}

const DESTINATIONS: DestinationShowcase[] = [
  {
    id: 'goa',
    label: 'Goa · 3 Days',
    subtitle: 'Beaches, Heritage & Coastal Cafes',
    budget: '₹28,500',
    timeSaved: 'Saves ~35 mins of driving',
    liveNote: 'Ananya voted on Chapora Fort · +1',
    stops: [
      { name: 'Chapora Fort Sunset', time: '09:00 AM', locked: true },
      { name: 'Anjuna Coastal Walk', time: '12:00 PM' },
      { name: 'Fontainhas Latin Quarter', time: '03:30 PM' },
      { name: 'Dona Paula Jetty', time: '06:30 PM' },
    ],
  },
  {
    id: 'jaipur',
    label: 'Jaipur · 4 Days',
    subtitle: 'Forts, Bazaars & Stepwells',
    budget: '₹22,000',
    timeSaved: 'Saves ~45 mins of driving',
    liveNote: 'Rohan added ₹1,450 · Dinner split',
    stops: [
      { name: 'Amber Fort Courtyard', time: '08:30 AM', locked: true },
      { name: 'Hawa Mahal & Old City', time: '12:00 PM' },
      { name: 'Nahargarh Overlook', time: '04:00 PM' },
      { name: 'Patrika Gate', time: '07:00 PM' },
    ],
  },
  {
    id: 'tokyo',
    label: 'Tokyo · 5 Days',
    subtitle: 'Shibuya, Asakusa & Ramen Alleys',
    budget: '₹94,000',
    timeSaved: 'Saves ~40 mins on transit',
    liveNote: '3 friends viewing Day 2 live',
    stops: [
      { name: 'Senso-ji Temple', time: '09:00 AM', locked: true },
      { name: 'teamLab Planets', time: '12:30 PM' },
      { name: 'Shibuya Sky', time: '04:00 PM' },
      { name: 'Meiji Jingu Shrine', time: '06:30 PM' },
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
      `${providerName} sign-in can be enabled in your workspace settings. Use Google Sign-In or a demo account below to start right away.`
    );
  };

  const renderAuthCard = (inModal = false) => (
    <div
      className={
        inModal
          ? 'space-y-4'
          : 'bg-white border border-stone-200/90 rounded-3xl p-7 sm:p-9 shadow-[0_12px_40px_-12px_rgba(15,23,42,0.08)] space-y-5'
      }
    >
      <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-2xl w-fit">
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
              className="w-full px-4 py-2.5 rounded-xl border border-stone-200 bg-stone-50/40 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400 transition"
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
            className="w-full px-4 py-2.5 rounded-xl border border-stone-200 bg-stone-50/40 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400 transition"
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
            className="w-full px-4 py-2.5 rounded-xl border border-stone-200 bg-stone-50/40 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400 transition"
            required
          />
        </div>
        <button
          type="submit"
          disabled={authLoading}
          className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold shadow-sm transition cursor-pointer disabled:opacity-60"
        >
          {authLoading ? 'Signing in...' : authMode === 'login' ? 'Sign In to TripSync' : 'Create Free Account'}
        </button>
      </form>

      <div className="relative flex items-center">
        <div className="flex-grow border-t border-stone-200" />
        <span className="shrink mx-3 text-[11px] font-medium text-slate-400">OR CONTINUE WITH</span>
        <div className="flex-grow border-t border-stone-200" />
      </div>

      <div className="grid sm:grid-cols-2 gap-2.5">
        <a
          href={`${apiOrigin}/oauth2/authorization/google`}
          className="py-2.5 px-3 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-slate-700 font-semibold text-xs sm:text-sm shadow-2xs transition flex items-center justify-center gap-2"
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
          className="py-2.5 px-3 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-slate-700 font-semibold text-xs sm:text-sm shadow-2xs transition flex items-center justify-center gap-2 cursor-pointer"
        >
          <Github className="w-4 h-4 text-slate-800 shrink-0" />
          GitHub
        </button>
      </div>
    </div>
  );

  return (
    <div
      ref={pageRef}
      className="min-h-screen bg-gradient-to-b from-[#FAF7F2] via-[#FAF8F5] to-[#F3EFE8] text-slate-900 overflow-x-hidden"
    >
      {/* Auth Modal */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setAuthModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl border border-stone-200 max-w-md w-full p-6 shadow-2xl animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-rose-600 flex items-center justify-center">
                  <Compass className="w-4 h-4 text-white" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">TripSync AI</div>
                  <div className="text-[11px] text-slate-500">Group Travel &amp; Expense Planner</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-stone-100 transition cursor-pointer"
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
      <header className="sticky top-0 z-40 bg-[#FAF7F2]/85 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-rose-600 flex items-center justify-center shadow-xs">
              <Compass className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-slate-900 tracking-tight text-base">TripSync AI</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-rose-600 transition">How It Works</a>
            <a href="#replan-preview" className="hover:text-rose-600 transition">Weather &amp; Budget</a>
            <a href="#auth" className="hover:text-rose-600 transition">Try Live Demo</a>
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <button
              type="button"
              id="nav-signin-btn"
              onClick={() => openAuth('login')}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:text-slate-900 hover:bg-stone-200/50 transition cursor-pointer"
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
            className="md:hidden p-2 rounded-xl border border-stone-200 text-slate-700 cursor-pointer"
            aria-label="Toggle navigation"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-stone-200 px-4 py-4 space-y-3">
            <a href="#features" onClick={() => setMobileMenuOpen(false)} className="block text-sm font-medium text-slate-700">
              How It Works
            </a>
            <a href="#replan-preview" onClick={() => setMobileMenuOpen(false)} className="block text-sm font-medium text-slate-700">
              Weather &amp; Budget
            </a>
            <a href="#auth" onClick={() => setMobileMenuOpen(false)} className="block text-sm font-medium text-slate-700">
              Try Live Demo
            </a>
            <div className="pt-2 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAuth('login');
                }}
                className="flex-1 py-2 rounded-xl border border-stone-200 text-sm font-semibold text-slate-700"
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
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-16 lg:pt-16 lg:pb-24">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-6 animate-fade-up">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-600">
              <Compass className="w-4 h-4" />
              Collaborative Group Travel
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 leading-[1.08]">
              Plan Smarter Trips Together, in Real Time.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
              Build day-by-day itineraries with friends, automatically order stops so you spend less time in traffic, adapt plans for rain or budget changes, and split every expense fairly.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#auth"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm shadow-sm transition"
              >
                Plan a Group Trip
                <ArrowRight className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={() => openAuth('register')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-slate-800 font-semibold text-sm shadow-2xs transition cursor-pointer"
              >
                Create Free Account
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-5 border-t border-stone-200/80">
              <div>
                <div className="text-sm font-bold text-slate-900">Smart Routes</div>
                <div className="text-xs text-slate-500 mt-0.5">Less backtracking</div>
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900">Live Voting</div>
                <div className="text-xs text-slate-500 mt-0.5">Plan side by side</div>
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900">Fair Splits</div>
                <div className="text-xs text-slate-500 mt-0.5">Zero spreadsheet math</div>
              </div>
            </div>
          </div>

          {/* Rich Map Visual + Floating Interactive Trip Card */}
          <div className="lg:col-span-7 animate-fade-up" style={{ animationDelay: '120ms' }}>
            <div className="relative bg-white border border-stone-200/90 rounded-3xl p-4 sm:p-5 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.14)] space-y-4">
              {/* Destination Selector Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-rose-600">{dest.subtitle}</div>
                  <div className="text-sm font-bold text-slate-900">
                    Trip Budget: <span className="font-mono-num">{dest.budget}</span> · {dest.timeSaved}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {DESTINATIONS.map((d, idx) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDestIdx(idx)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        idx === destIdx
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'bg-stone-100 text-slate-600 hover:bg-stone-200'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Real Illustrated Map Image with Floating Live Activity */}
              <div className="relative rounded-2xl overflow-hidden border border-stone-200/80 aspect-[16/10] bg-stone-100">
                <img
                  src={mapIllustration}
                  alt="Illustrated coastal route map with scenic stops"
                  className="w-full h-full object-cover transition-transform duration-700 hover:scale-[1.02]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/55 via-transparent to-slate-900/15 pointer-events-none" />

                {/* Floating Live Collaborator Toast */}
                <div className="absolute top-3.5 left-3.5 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-md shadow-md text-xs font-semibold text-slate-800 animate-float-slow">
                  <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                  <span>{dest.liveNote}</span>
                </div>

                {/* Floating Route Order Pill */}
                <div className="absolute bottom-3.5 left-3.5 right-3.5 flex flex-wrap items-center justify-between gap-2 bg-white/95 backdrop-blur-md rounded-2xl px-4 py-2.5 shadow-lg">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <Route className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>Day 1 Route Automatically Ordered</span>
                  </div>
                  <span className="text-[11px] font-bold text-teal-700 bg-teal-50 px-2.5 py-0.5 rounded-full">
                    {dest.timeSaved}
                  </span>
                </div>
              </div>

              {/* Clean 4-Stop Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {dest.stops.map((stop, idx) => (
                  <div
                    key={stop.name}
                    className="rounded-xl border border-stone-200/80 bg-[#FAF8F5] px-3 py-2.5 flex flex-col justify-between gap-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-rose-600">Stop {idx + 1}</span>
                      {stop.locked && <Lock className="w-3 h-3 text-amber-600" />}
                    </div>
                    <div className="text-xs font-semibold text-slate-900 truncate">{stop.name}</div>
                    <div className="text-[11px] text-slate-500">{stop.time}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-stone-200/80">
        <div className="reveal-section max-w-2xl mb-10">
          <div className="text-xs font-semibold uppercase tracking-wider text-rose-600 mb-2">
            Designed for Real Groups
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Everything your crew needs from first idea to final split
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-2.5">
            No more scattered group chats, messy spreadsheets, or awkward expense math at the end of a trip.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: MapPin,
              title: 'Interactive Trip Map',
              desc: 'See every stop pinned by day on an interactive map, and reorder stops automatically to cut down travel time.',
              accent: 'text-rose-600 bg-rose-50',
            },
            {
              icon: Users,
              title: 'Live Group Planning',
              desc: 'Vote on places together, drag activities between days, and see updates from your friends as they happen.',
              accent: 'text-teal-600 bg-teal-50',
            },
            {
              icon: CloudRain,
              title: 'Weather & Budget Backup',
              desc: 'Rain in the forecast? Preview smart indoor swaps and exact cost changes before anything on your schedule changes.',
              accent: 'text-amber-600 bg-amber-50',
            },
            {
              icon: Wallet,
              title: 'Effortless Expense Splits',
              desc: 'Log who paid for hotels, cabs, or dinners and get the simplest summary of who owes whom.',
              accent: 'text-sky-600 bg-sky-50',
            },
          ].map((feat, idx) => (
            <div
              key={feat.title}
              className="reveal-section bg-white border border-stone-200/90 rounded-2xl p-6 shadow-2xs hover:shadow-lg hover:-translate-y-1 transition-all duration-300"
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

      {/* Editorial Smart Re-Plan Section with Real Image & Sleek Timeline */}
      <section id="replan-preview" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="reveal-section bg-white border border-stone-200/90 rounded-3xl overflow-hidden shadow-[0_20px_50px_-15px_rgba(15,23,42,0.08)] grid lg:grid-cols-12">
          {/* Left Visual Column */}
          <div className="lg:col-span-5 relative min-h-[280px] lg:min-h-full">
            <img
              src={coastalScene}
              alt="Friends relaxing at a sunlit coastal courtyard cafe"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent" />
            <div className="absolute bottom-6 left-6 right-6 text-white space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                Flexible When Plans Change
              </span>
              <h3 className="text-xl font-bold leading-snug">
                Keep your must-do spots locked. Swap the rest in seconds.
              </h3>
            </div>
          </div>

          {/* Right Interactive Timeline Preview */}
          <div className="lg:col-span-7 p-6 sm:p-9 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-5">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-rose-600 mb-1">
                  Preview Before You Commit
                </div>
                <h2 className="text-2xl font-bold text-slate-900">Smart Itinerary Adjustments</h2>
              </div>
              <div className="inline-flex p-1 rounded-xl bg-stone-100 w-fit">
                <button
                  type="button"
                  onClick={() => setReplanMode('rain')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    replanMode === 'rain' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Rainy Day Backup
                </button>
                <button
                  type="button"
                  onClick={() => setReplanMode('budget')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    replanMode === 'budget' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Trim Budget (-20%)
                </button>
              </div>
            </div>

            {/* Sleek Timeline Rows */}
            <div className="space-y-3.5">
              {/* Row 1: Locked Stop */}
              <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#FAF8F5] border border-stone-200/80">
                <div className="flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900">Chapora Fort Morning</div>
                    <div className="text-xs text-slate-500">Pinned by your group — stays untouched</div>
                  </div>
                </div>
                <span className="shrink-0 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                  Kept
                </span>
              </div>

              {/* Row 2: Swapped Stop */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-stone-200 shadow-2xs">
                <div className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-4 h-4" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs text-slate-400 line-through">
                      {replanMode === 'rain' ? 'Baga Beach Kayaking (Outdoor)' : 'Private Yacht Sunset Cruise (₹3,200)'}
                    </div>
                    <div className="text-sm font-bold text-slate-900">
                      {replanMode === 'rain'
                        ? 'Houses of Goa Museum & Courtyard Cafe'
                        : 'Dona Paula Coastal Walk & Street Food'}
                    </div>
                    <div className="text-xs text-teal-700 font-medium">
                      {replanMode === 'rain'
                        ? 'Swapped to a cozy indoor spot for rainy weather'
                        : 'Great local vibe at less than half the price'}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 w-fit text-xs font-bold font-mono-num text-teal-700 bg-teal-50 border border-teal-200 px-3 py-1 rounded-full">
                  {replanMode === 'rain' ? 'Saves ₹450' : 'Saves ₹1,800'}
                </span>
              </div>
            </div>

            {/* Bottom Share & Export Bar */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 border-t border-stone-100">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-rose-600" />
                <span>Share a read-only trip link with anyone, or export to your calendar &amp; PDF.</span>
              </div>
              <button
                type="button"
                onClick={() => openAuth('register')}
                className="font-semibold text-rose-600 hover:text-rose-700 transition cursor-pointer"
              >
                Try it free →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Auth & Demo Collaborators Section */}
      <section id="auth" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="reveal-section grid lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 bg-white border border-stone-200/80 rounded-3xl p-7 sm:p-9 flex flex-col justify-between shadow-sm">
            <div className="space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-rose-600">
                Try It Right Now
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                Jump into a live group trip in one click
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Sign in as Rohan or Ananya to explore pre-built Goa &amp; Jaipur itineraries, interactive maps, live voting, and group expense splits.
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
                    className="p-4 rounded-2xl border border-stone-200 hover:border-rose-300 hover:bg-rose-50/50 text-left transition cursor-pointer disabled:opacity-60"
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

              <div className="rounded-2xl bg-[#FAF8F5] border border-stone-200/80 p-4 flex items-center gap-3 text-xs text-slate-600">
                <Calendar className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Includes sample itineraries, interactive map routes, and group expense logs.</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">{renderAuthCard(false)}</div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-stone-200/80 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-rose-600" />
            <span className="font-semibold text-slate-800">TripSync AI</span>
            <span>· Collaborative Trip &amp; Expense Planner</span>
          </div>
          <div>Plan routes, adapt to weather, and split expenses together.</div>
        </div>
      </footer>
    </div>
  );
}
