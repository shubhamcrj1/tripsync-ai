# TripSync AI — Collaborative Smart Travel & Budget OS

A full-stack **Java 21 + Spring Boot 3.4 + React 18/TypeScript + Leaflet** collaborative travel platform engineered for real-time group planning, geographic route optimization, and safe AI re-planning.

## Key Capabilities

- **Geographic Route Optimization (2-Opt TSP):** Computes per-day Haversine travel distances & transit estimates, and optimizes stop ordering using Nearest-Neighbor + 2-opt local search (`POST /api/v1/trips/{id}/days/{day}/optimize`).
- **Interactive Route Map (`TripMap`):** Carto Voyager basemap with numbered stop markers, color-coded dashed day polylines, day filtering, and bidirectional hover/click highlighting with itinerary cards.
- **Real-Time Collaboration (Typed STOMP WebSockets):** Live multi-user sync via typed JSON event deltas (`TripEventDto`), live toast notifications, persistent `trip_activity_logs` feed, and JPA `@Version` optimistic locking returning `409 Conflict` on concurrent edits.
- **AI Re-Plan Diff Preview:** Before mutating the itinerary, `POST /api/v1/trips/{id}/replan/preview` shows a side-by-side before/after diff of replaced vs. added stops, locked stops preserved, and the exact ₹ budget delta.
- **Drag-and-Drop Scheduling:** Drag itinerary cards directly onto Day tabs or sections to reschedule across days via `PATCH /api/v1/trips/{id}/items/{itemId}`.
- **Budget Burn-Down & Settlement Ledger:** Idempotent expense logging (`idempotencyKey`), category spend breakdowns, settle/unsettle toggles, and simplified greedy **Who Pays Whom** settlements over unsettled expenses.
- **Zero-Friction Sharing & Offline Export:** Public read-only share links (`/trips/shared/{shareCode}`), RFC 5545 `.ics` calendar export, and print-ready PDF styling.

## Architecture

```mermaid
flowchart LR
  UI["React 18 + TypeScript + Leaflet"] -->|REST + JWT| API["Spring Boot 3.4 API"]
  UI <-->|STOMP WebSocket Deltas| WS["/ws Broker"]
  API --> TS["TripService"]
  TS --> OPT["RouteOptimizerService (2-opt TSP)"]
  TS --> SET["ExpenseSettlementService"]
  TS --> AI["AiTripPlannerRouter (Gemini / Mock)"]
  TS --> WX["Open-Meteo Weather Service"]
  TS --> DB[("PostgreSQL / H2")]
```

## Quick Start

### Local Dev Mode
```bash
# Backend (:8081)
cd tripsync-backend && mvn spring-boot:run

# Frontend (:5174)
cd tripsync-frontend && npm install && npm run dev
```

### Docker Compose
```bash
docker compose up --build
```

### Demo Accounts (Password: `password123`)
- `rohan@tripsync.ai`
- `ananya@tripsync.ai`
