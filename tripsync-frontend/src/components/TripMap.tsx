import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { ItineraryItem } from '../types';

interface Props {
  centerLat?: number;
  centerLon?: number;
  items: ItineraryItem[];
}

export function TripMap({ centerLat = 35.6762, centerLon = 139.6503, items }: Props) {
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
    map.setView([centerLat, centerLon], 12);

    // Clear existing circle markers
    map.eachLayer((layer) => {
      if (layer instanceof L.CircleMarker) {
        map.removeLayer(layer);
      }
    });

    const colors = ['#14b8a6', '#38bdf8', '#f59e0b', '#f43f5e', '#a855f7'];
    items.forEach((item) => {
      if (item.latitude != null && item.longitude != null) {
        const color = colors[(item.dayNumber - 1) % colors.length];
        L.circleMarker([item.latitude, item.longitude], {
          radius: 8,
          fillColor: color,
          color: '#ffffff',
          weight: 2,
          opacity: 1,
          fillOpacity: 0.9,
        })
          .bindPopup(
            `<strong>Day ${item.dayNumber} (${item.timeSlot})</strong><br/>${item.title}<br/>₹${item.estimatedCostInr}`
          )
          .addTo(map);
      }
    });
  }, [centerLat, centerLon, items]);

  return <div ref={containerRef} className="w-full h-64 rounded-xl overflow-hidden border border-slate-800 z-0" />;
}
