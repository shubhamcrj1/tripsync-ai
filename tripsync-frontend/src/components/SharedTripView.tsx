import { useEffect, useState } from 'react';
import { ArrowLeft, Compass, Lock, MapPin, Wallet } from 'lucide-react';
import { api } from '../api';
import type { TripDetail } from '../types';
import { TripMap } from './TripMap';

export function SharedTripView({ shareCode }: { shareCode: string }) {
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [error, setError] = useState('');
  const [activeDay, setActiveDay] = useState<number | 'ALL'>('ALL');

  useEffect(() => {
    api
      .getSharedTrip(shareCode)
      .then(setTrip)
      .catch(() => setError('This shared itinerary link could not be found or has expired.'));
  }, [shareCode]);

  if (error) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 max-w-md w-full text-center space-y-4 shadow-xs">
          <Compass className="w-8 h-8 text-rose-600 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900">Trip Not Found</h1>
          <p className="text-sm text-slate-500">{error}</p>
          <a
            href={window.location.pathname}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Open TripSync AI
          </a>
        </div>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center text-sm text-slate-500">
        Loading shared itinerary...
      </div>
    );
  }

  const days = Array.from({ length: trip.days }, (_, i) => i + 1);
  const visibleItems =
    activeDay === 'ALL' ? trip.items : trip.items.filter((i) => i.dayNumber === activeDay);

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-slate-900">
      <header className="bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-600 flex items-center justify-center">
              <Compass className="w-4 h-4 text-white" />
            </div>
            <div className="text-sm font-bold tracking-tight">
              TripSync AI <span className="text-slate-400 font-normal">· Read-Only Share</span>
            </div>
          </div>
          <a
            href={window.location.pathname}
            className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
          >
            Plan Your Own Trip
          </a>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600">
              <MapPin className="w-3.5 h-3.5" />
              {trip.destination}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{trip.title}</h1>
            <p className="text-xs text-slate-500">
              {trip.startDate && trip.endDate ? `${trip.startDate} → ${trip.endDate} · ` : ''}
              {trip.days} days · {trip.pace} pace · Planned by {trip.createdByName}
            </p>
          </div>
          <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200/70">
            <Wallet className="w-4 h-4 text-teal-600" />
            <div>
              <div className="text-[11px] text-slate-500">Est. Total (Stays + Stops)</div>
              <div className="text-sm font-bold text-slate-900">
                ₹{Math.round(trip.totalEstimatedCostInr).toLocaleString()}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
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
          {days.map((d) => (
            <button
              key={d}
              onClick={() => setActiveDay(d)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                activeDay === d
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              Day {d}
            </button>
          ))}
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            {visibleItems.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-rose-600 uppercase tracking-wider">
                    Day {item.dayNumber} · {item.timeSlot}
                  </span>
                  <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
                    {item.locked && <Lock className="w-3 h-3 text-teal-600" />}
                    <span>₹{Math.round(item.estimatedCostInr).toLocaleString()}</span>
                  </div>
                </div>
                <div className="text-sm font-bold text-slate-900">{item.title}</div>
                <p className="text-xs text-slate-500">{item.description}</p>
              </div>
            ))}
            {(trip.stays || [])
              .filter((s) => activeDay === 'ALL' || s.dayNumber === activeDay)
              .map((stay) => (
                <div
                  key={`stay-${stay.id}`}
                  className="bg-indigo-50/50 rounded-2xl border border-indigo-200/80 p-4 shadow-2xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-indigo-700">
                    <span>Night {stay.dayNumber} Stay · {stay.stayDate} → {stay.checkOutDate} · {stay.hubName}</span>
                    <span>₹{Math.round(stay.nightlyRateInr).toLocaleString()}/night</span>
                  </div>
                  <div className="text-sm font-bold text-slate-900">{stay.hotelName}</div>
                  <div className="text-xs text-slate-600">{stay.starTier} · {stay.amenities}</div>
                </div>
              ))}
          </div>
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <TripMap
              centerLat={trip.latitude}
              centerLon={trip.longitude}
              items={trip.items}
              stays={trip.stays || []}
              activeDay={activeDay}
              heightClass="h-[460px]"
            />
          </div>
        </div>
      </main>
    </div>
  );
}
