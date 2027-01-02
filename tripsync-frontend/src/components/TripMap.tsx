import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { ItineraryItem, TripStay } from '../types';

interface Props {
  centerLat?: number;
  centerLon?: number;
  items: ItineraryItem[];
  stays?: TripStay[];
  activeDay?: number | 'ALL';
  highlightedItemId?: number | null;
  onSelectItem?: (itemId: number) => void;
  heightClass?: string;
}

const DAY_COLORS = ['#e11d48', '#0d9488', '#d97706', '#2563eb', '#059669', '#dc2626', '#0891b2'];

export function TripMap({
  centerLat = 28.6139,
  centerLon = 77.209,
  items,
  stays = [],
  activeDay = 'ALL',
  highlightedItemId = null,
  onSelectItem,
  heightClass = 'h-80',
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current, {
        zoomControl: true,
        scrollWheelZoom: false,
      }).setView([centerLat, centerLon], 12);

      // Keyless OpenStreetMap basemap for reliable pin/route readability
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(mapRef.current);

      layerGroupRef.current = L.layerGroup().addTo(mapRef.current);
    }

    const map = mapRef.current;
    const layerGroup = layerGroupRef.current!;
    layerGroup.clearLayers();

    const visibleItems =
      activeDay === 'ALL' ? items : items.filter((item) => item.dayNumber === activeDay);

    const visibleStays =
      activeDay === 'ALL' ? stays : stays.filter((s) => s.dayNumber === activeDay);

    const byDay = new Map<number, ItineraryItem[]>();
    visibleItems.forEach((item) => {
      if (item.latitude == null || item.longitude == null) return;
      if (Math.abs(item.latitude) < 0.0001 && Math.abs(item.longitude) < 0.0001) return;
      const list = byDay.get(item.dayNumber) || [];
      list.push(item);
      byDay.set(item.dayNumber, list);
    });

    const allCoords: [number, number][] = [];

    byDay.forEach((dayItems, dayNum) => {
      const color = DAY_COLORS[(dayNum - 1) % DAY_COLORS.length];
      const dayCoords: [number, number][] = dayItems.map((it) => [it.latitude!, it.longitude!]);
      dayCoords.forEach((c) => allCoords.push(c));

      if (dayCoords.length > 1) {
        L.polyline(dayCoords, {
          color,
          weight: activeDay === 'ALL' ? 2.5 : 3.5,
          opacity: 0.72,
          dashArray: '6, 8',
          lineCap: 'round',
        }).addTo(layerGroup);
      }

      dayItems.forEach((item, idx) => {
        const isHighlighted = item.id === highlightedItemId;
        const size = isHighlighted ? 32 : 26;
        const icon = L.divIcon({
          className: 'tripsync-numbered-pin',
          html: `<div style="
            width:${size}px;height:${size}px;border-radius:9999px;
            background:${color};color:#fff;font-weight:700;font-size:${isHighlighted ? 13 : 11}px;
            display:flex;align-items:center;justify-content:center;
            border:2.5px solid #fff;
            box-shadow:${isHighlighted ? '0 0 0 4px rgba(15,23,42,0.18), 0 6px 16px rgba(15,23,42,0.28)' : '0 3px 10px rgba(15,23,42,0.22)'};
            transition:transform .15s ease;
            transform:${isHighlighted ? 'scale(1.12)' : 'scale(1)'};
          ">${idx + 1}</div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });

        const marker = L.marker([item.latitude!, item.longitude!], {
          icon,
          zIndexOffset: isHighlighted ? 1000 : 100,
        })
          .bindPopup(
            `<div style="font-family:Inter,sans-serif;min-width:160px;">
              <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:${color};margin-bottom:2px;">
                Day ${item.dayNumber} · Stop ${idx + 1} · ${item.timeSlot}
              </div>
              <div style="font-size:13px;font-weight:700;color:#0f172a;margin-bottom:2px;">${item.title}</div>
              <div style="font-size:11px;color:#475569;">₹${item.estimatedCostInr.toLocaleString()} · ${item.indoor ? 'Indoor' : 'Outdoor'}</div>
            </div>`
          )
          .addTo(layerGroup);

        marker.on('click', () => {
          onSelectItem?.(item.id);
        });
      });
    });

    // Plot hotel stay pins
    visibleStays.forEach((stay) => {
      if (stay.latitude == null || stay.longitude == null) return;
      if (Math.abs(stay.latitude) < 0.0001 && Math.abs(stay.longitude) < 0.0001) return;
      allCoords.push([stay.latitude, stay.longitude]);

      const hotelIcon = L.divIcon({
        className: 'tripsync-hotel-pin',
        html: `<div style="
          width:28px;height:28px;border-radius:8px;
          background:#1e1b4b;color:#fef08a;font-weight:800;font-size:11px;
          display:flex;align-items:center;justify-content:center;
          border:2px solid #fff;
          box-shadow:0 3px 10px rgba(30,27,75,0.32);
        ">H${stay.dayNumber}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      L.marker([stay.latitude, stay.longitude], { icon: hotelIcon, zIndexOffset: 200 })
        .bindPopup(
          `<div style="font-family:Inter,sans-serif;min-width:170px;">
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#4338ca;margin-bottom:2px;">
              Night ${stay.dayNumber} Stay · ${stay.stayDate}
            </div>
            <div style="font-size:13px;font-weight:700;color:#0f172a;margin-bottom:2px;">${stay.hotelName}</div>
            <div style="font-size:11px;color:#475569;">${stay.hubName} · ₹${Math.round(stay.nightlyRateInr).toLocaleString()}/night</div>
          </div>`
        )
        .addTo(layerGroup);
    });

    if (allCoords.length > 1) {
      map.fitBounds(L.latLngBounds(allCoords), { padding: [36, 36], maxZoom: 13 });
    } else if (allCoords.length === 1) {
      map.setView(allCoords[0], 13);
    } else {
      map.setView([centerLat, centerLon], 12);
    }
  }, [centerLat, centerLon, items, stays, activeDay, highlightedItemId, onSelectItem]);

  useEffect(() => {
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200/90 shadow-xs z-0 bg-slate-100`}
    />
  );
}
