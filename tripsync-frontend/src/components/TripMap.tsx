import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { ItineraryItem } from '../types';

interface Props {
  centerLat?: number;
  centerLon?: number;
  items: ItineraryItem[];
}

export function TripMap({ centerLat = 28.6139, centerLon = 77.209, items }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current).setView([centerLat, centerLon], 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(mapRef.current);
    }

    const map = mapRef.current;

    map.eachLayer((layer) => {
      if (layer instanceof L.CircleMarker) {
        map.removeLayer(layer);
      }
    });

    const colors = ['#0d9488', '#e11d48', '#d97706', '#0284c7', '#059669'];
    const coords: [number, number][] = [];

    items.forEach((item) => {
      if (item.latitude != null && item.longitude != null && (item.latitude !== 0 || item.longitude !== 0)) {
        coords.push([item.latitude, item.longitude]);
        const color = colors[(item.dayNumber - 1) % colors.length];
        L.circleMarker([item.latitude, item.longitude], {
          radius: 8,
          fillColor: color,
          color: '#ffffff',
          weight: 2.5,
          opacity: 1,
          fillOpacity: 0.95,
        })
          .bindPopup(
            `<strong>Day ${item.dayNumber} · ${item.timeSlot}</strong><br/>${item.title}<br/>₹${item.estimatedCostInr.toLocaleString()}`
          )
          .addTo(map);
      }
    });

    if (coords.length > 1) {
      map.fitBounds(L.latLngBounds(coords), { padding: [28, 28], maxZoom: 13 });
    } else if (coords.length === 1) {
      map.setView(coords[0], 13);
    } else {
      map.setView([centerLat, centerLon], 12);
    }
  }, [centerLat, centerLon, items]);

  return (
    <div
      ref={containerRef}
      className="w-full h-72 rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs z-0"
    />
  );
}
