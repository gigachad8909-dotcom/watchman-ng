# Watchman NG — Security Intelligence Platform

Real-time AI-powered security intelligence for Nigeria. Tactical map, live incident feed, daily AI briefs, proximity alerts, PDF export, and user reporting.

---

## Quick Start (One Command)

### Prerequisites
- Node.js 20+
- PostgreSQL 16 (via Homebrew: `brew install postgresql@16`)
- An OpenAI API key

### 1. Clone & Install

```bash
git clone <repo-url>
cd Watchman-ng
npm install
```

### 2. Configure Environment

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env`:
```
DATABASE_URL=postgresql://yourusername@localhost:5432/Watchman_ng
OPENAI_API_KEY=sk-your-key-here
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4o-mini
```

### 3. Setup Database

```bash
brew services start postgresql@16
createdb Watchman_ng
npm run db:migrate
```

### 4. Start Everything

```bash
npm run dev
```

That's it. One command starts both backend + frontend:
- **Frontend** → http://localhost:3000
- **Backend**  → http://localhost:4000

The scraper begins pulling from 170+ Nigerian news sources immediately. Incidents appear on the map within minutes.

---

## Stack

| Layer | Tech |
|-------|------|
| Frontend | React 18 · TypeScript · Vite · Tailwind · Leaflet · Zustand · Socket.io |
| Backend  | Node.js · Express · TypeScript · PostgreSQL · Socket.io |
| AI       | OpenAI GPT-4o-mini (incident extraction + classification) |
| Geocoding | Nominatim (OpenStreetMap) — free, no API key needed |
| Infrastructure | Single `npm run dev` command |

---

## Features

- **Tactical Map** — Clustered incident markers with drill-down from state → district → street level. Smooth Google Earth-style zoom with no white flash. Home button to reset view.
- **Live Intel Feed** — 170+ Nigerian RSS sources, AI-extracted, deduplicated, color-coded by incident type. Wide panel with time/state filters.
- **Daily Intelligence Brief** — Full detailed brief with date navigation (Today / Yesterday / custom), threat level, key developments with actual news, hotspot states, incident breakdown by type, clickable incidents that zoom the map.
- **PDF Export** — Generate beautiful weekly intelligence reports with all incident data.
- **Real-time Alerts** — Socket.io push notifications filtered by proximity to your location.
- **User Reporting** — 3-step report modal with map pin + reverse geocode.
- **Search** — Global search bar with debounced real-time filtering across all incidents.
- **Error Handling** — Error boundaries, loading skeletons, connection retry UI.
- **Mobile Responsive** — Collapsible sidebar, adaptive layout for all screen sizes.

---

## News Sources (170+)

The scraper polls **170+ RSS feeds** across:

- **Tier 1 Nationals**: Vanguard, Punch, Premium Times, The Nation, Guardian, Channels TV, Daily Trust, This Day, Leadership, Tribune, Daily Post, Arise TV, TVC News
- **Tier 2 Investigative**: HumAngle, The Cable, Sahara Reporters, The Whistler, ICIR, Gazettengr, Dataphyte, BudgIT
- **Tier 3 Digital**: PM News, Independent, Sun, BusinessDay, Blueprint, Pulse Nigeria, Nairametrics, Legit.ng, TechCabal, Nigeria Info FM
- **Tier 4 Regional**: All 36 states + FCT covered with dedicated outlets
- **Tier 5 International**: BBC Africa, Al Jazeera, VOA, DW, Reuters, AP, France24, AfricaNews
- **Tier 6 Security**: ReliefWeb, ACLED, Crisis Group, Africa Center, OSAC, IISS, SIPRI, CTC West Point
- **Tier 7 Citizen**: Nairaland, Nigerian Eye, Linda Ikeji, BellaNaija
- **Tier 8 Broadcast**: TVC News, Silverbird, AIT, Herald, News Express, Peoples Daily
- **Tier 9 Social**: Twitter/X accounts via RSSHub (Police, DSS, key journalists), Telegram channels

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/incidents` | List incidents (paginated, filterable) |
| GET | `/api/incidents/:id` | Single incident detail |
| GET | `/api/incidents/nearby?lat=&lng=&radiusKm=` | Incidents near coordinates |
| POST | `/api/reports` | Submit user report |
| GET | `/api/brief?date=YYYY-MM-DD` | Daily AI intelligence brief |
| GET | `/api/geocode?q=` | Forward geocode |
| GET | `/api/geocode/reverse?lat=&lng=` | Reverse geocode |
| GET | `/api/health` | Health check |

---

## Socket Events

| Event | Direction | Payload |
|-------|-----------|---------|
| `alerts:subscribe` | Client → Server | `{ lat, lng, radiusKm }` |
| `incident:new` | Server → Client | `Incident` |
| `incident:updated` | Server → Client | `Incident` |
| `alert:new` | Server → Client | `Alert` |
| `brief:updated` | Server → Client | `DailyBrief` |

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start backend + frontend (one command) |
| `npm run build` | Production build |
| `npm run db:migrate` | Run database migrations |

---

## Notes

- **Scraper interval**: Priority feeds every 3 min, full cycle every 20 min.
- **AI rate limit**: ~12 req/min for GPT-4o-mini. Configurable via `AI_MIN_INTERVAL_MS`.
- **No Docker required**: PostgreSQL via Homebrew, everything runs natively.
