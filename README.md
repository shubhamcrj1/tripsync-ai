# TripSync AI — Collaborative Smart Travel & Budget Planner

Full-stack **Java 21 + Spring Boot 3.4 + React/TypeScript + Leaflet** collaborative travel platform:

- **Real-Time Collaboration (STOMP WebSockets):** Live multi-tab sync for itinerary edits, group votes, item locks, and expenses.
- **AI Itinerary & Dynamic Re-Planning:** Constraint-aware day-by-day planning with **Rainy-Day Indoor Re-Plan** and **Budget Trim** (locked items are preserved!).
- **100% Free Maps & Weather:** Interactive **OpenStreetMap / Leaflet** pins + **Open-Meteo** live forecasts (zero API keys required).
- **Idempotent Expense Splitting:** Prevents duplicate charges on retries (`idempotencyKey`) and computes simplified "Who Pays Whom" settlements.
- **Concurrency Safety:** JPA `@Version` optimistic locking on trips and itinerary items.

## Quick Start

### Local Dev Mode
```bash
# Terminal 1 (Backend on :8081)
cd tripsync-backend && mvn spring-boot:run

# Terminal 2 (Frontend on :5174)
cd tripsync-frontend && npm install && npm run dev
```

### Docker Compose
```bash
docker compose up --build
```

### Demo Accounts (Password: `password123`)
- `rohan@tripsync.ai`
- `ananya@tripsync.ai`
