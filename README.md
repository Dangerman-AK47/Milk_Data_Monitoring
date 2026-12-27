# Milk Data Monitoring System

A production-ready full-stack web application for ingesting, validating, storing, and monitoring real-time milk collection telemetry from external hardware devices or collection software.

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Vite, Lucide Icons
- **Backend:** Node.js, Express.js, TypeScript, Server-Sent Events (SSE)
- **Database:** MongoDB Atlas (`mongodb` official driver with `Decimal128` precision & indexes) or PostgreSQL (`pg` parameterized queries, `NUMERIC/DECIMAL` precision, SQL migrations)
- **Testing & Quality:** Vitest, Supertest

---

## Project Structure

```text
API_Based_Project/
├── .env.example                     # Environment variable template
├── render.yaml                      # Render Blueprint (Web Service + MongoDB Atlas ready)
├── package.json                     # Workspace scripts (dev, build, start, migrate, seed, test)
├── docs/
│   ├── API.md                       # Complete REST API specification & cURL/Postman examples
│   └── postman_collection.json      # Importable Postman collection
├── backend/
│   ├── src/
│   │   ├── app.ts                   # Express app wiring (CORS, Helmet, rate limits, routes, static UI)
│   │   ├── index.ts                 # HTTP server & graceful shutdown
│   │   ├── config/env.ts            # Environment config loader (MongoDB Atlas / PostgreSQL)
│   │   ├── db/
│   │   │   ├── mongo.ts             # MongoDB Atlas connection, ping check & automatic index setup
│   │   │   ├── pool.ts              # PostgreSQL connection pool & health check
│   │   │   ├── migrate.ts           # PostgreSQL SQL migration runner
│   │   │   ├── seed.ts              # Development-only sample data seeder (MongoDB & PostgreSQL)
│   │   │   └── migrations/
│   │   │       └── 001_create_records_table.sql
│   │   ├── middleware/
│   │   │   ├── apiKeyAuth.ts        # Timing-safe x-api-key auth
│   │   │   ├── errorHandler.ts      # Structured JSON error handling
│   │   │   └── rateLimiter.ts       # Ingestion & dashboard read rate limiters
│   │   ├── modules/
│   │   │   ├── events/              # SSE real-time stream manager & routes
│   │   │   ├── health/              # API & DB health check endpoint
│   │   │   └── records/             # Types, validation, Mongo/PG/memory repositories, service, tests
│   │   └── utils/logger.ts          # Structured logger with secret redaction
└── frontend/
    └── src/
        ├── App.tsx                  # Dashboard layout
        ├── components/              # Header, SummaryCards, FilterBar, DataTable, Pagination, Modals
        ├── hooks/                   # Dashboard state, SSE realtime updates, theme persistence
        ├── services/api.ts          # Typed REST API client
        └── types/record.ts          # TypeScript contracts
```

---

## Deploying to Render + MongoDB Atlas (Recommended)

This repository includes a ready-to-use [render.yaml](./render.yaml) Blueprint that builds both the React dashboard and Express API into a single Render Web Service connected to **MongoDB Atlas**.

### Step 1: Set Up MongoDB Atlas

1. Create a free or dedicated cluster in [MongoDB Atlas](https://www.mongodb.com/atlas).
2. In **Database Access**, create a database user with `readWrite` privileges on `milk_monitoring` (note the username and password).
3. In **Network Access**, add Render's outbound IPs (or `0.0.0.0/0` if using dynamic Render IPs on the free/starter tiers, protected by strong Atlas credentials).
4. Click **Connect → Drivers → Node.js** and copy your connection string:
   ```text
   mongodb+srv://<username>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority&appName=MilkMonitoring
   ```
   *(Collections `records` and `counters` plus all performance indexes are created automatically on server startup.)*

### Step 2: Deploy on Render

**Option A — Using `render.yaml` Blueprint:**
1. Push this repository to GitHub.
2. In the [Render Dashboard](https://dashboard.render.com/), click **New → Blueprint** and select this repository.
3. When prompted, paste your MongoDB Atlas connection string into `MONGODB_URI`.
4. Render auto-generates a strong `API_KEY` (you can view/copy it in **Environment** to configure your external devices).

**Option B — Manual Web Service Setup:**
- **Runtime:** Node
- **Build Command:**
  ```bash
  npm --prefix backend install --include=dev && npm --prefix frontend install --include=dev && npm run build
  ```
- **Start Command:**
  ```bash
  npm start
  ```
- **Health Check Path:** `/api/v1/health`
- **Required Environment Variables:**
  - `NODE_ENV=production`
  - `SERVE_FRONTEND=true`
  - `TRUST_PROXY=true`
  - `DB_CLIENT=mongodb`
  - `MONGODB_URI=<your-atlas-connection-string>`
  - `MONGODB_DB_NAME=milk_monitoring`
  - `REQUIRE_API_KEY=true`
  - `API_KEY=<your-strong-random-api-key>`

### Step 3: Verify Deployment

1. Visit `https://<your-service>.onrender.com/api/v1/health` — confirm `"status": "healthy"` and `"database": { "status": "connected", "provider": "mongodb" }`.
2. Open `https://<your-service>.onrender.com/` to view the **Milk Data Monitoring System** dashboard.
3. Send a test record using `curl` with your Render `API_KEY`:
   ```bash
   curl -X POST https://<your-service>.onrender.com/api/v1/records \
     -H "Content-Type: application/json" \
     -H "x-api-key: YOUR_RENDER_API_KEY" \
     -d '{
       "SRNO": 1001, "IDNO": 205, "TIME": "10:35", "SHIFT": "M",
       "Animal": "C", "RecordType": 1, "FatVal": 4.25, "FEntry": "A",
       "SnfVal": 8.55, "ClrVal": 28.50, "Water": 0, "Ltr": 12.50,
       "Rate": 42.50, "Rs": 531.25, "Protine": 3.25, "Lacto": 4.75,
       "StationID": "STATION_001"
     }'
   ```

---

## Quick Start (Local Development)

### 1. Prerequisites

- **Node.js** `>= 20.0.0` (tested on Node v24)
- **MongoDB Atlas** URI (or local **PostgreSQL** `>= 14`)

### 2. Install Dependencies

```bash
npm run install:all
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env` in the project root:

```bash
cp .env.example .env
```

- **For MongoDB Atlas:** Set `DB_CLIENT=mongodb`, `MONGODB_URI=...`, `MONGODB_DB_NAME=milk_monitoring`, and `API_KEY=...`.
- **For PostgreSQL:** Set `DB_CLIENT=postgres`, `PG_HOST`, `PG_PORT`, `PG_DATABASE`, `PG_USER`, `PG_PASSWORD` (or `DATABASE_URL`), then run `npm run migrate`.
- **For temporary local UI testing without a database:** Run with `USE_IN_MEMORY_DB=true` (`NODE_ENV=development` only).

### 4. Optional Development Seed

*(Development/Demo only — refuses to run when `NODE_ENV=production`)*:

```bash
npm run seed
```

### 5. Run Development Servers

Start both the Express API (`http://localhost:5000`) and Vite React dashboard (`http://localhost:5173`):

```bash
npm run dev
```

### 6. Run Automated Tests & Typechecks

```bash
npm test
npm run typecheck
```

---

## Connecting External Devices or Software

External milk analyzers, IoT gateways, or desktop collection software should send an HTTP `POST` request per record to:

- **URL:** `https://<your-render-service>.onrender.com/api/v1/records` (or `http://localhost:5000/api/v1/records` locally)
- **Method:** `POST`
- **Headers:**
  - `Content-Type: application/json`
  - `x-api-key: <your-configured-API_KEY>`

See [docs/API.md](./docs/API.md) for the exact 17-field JSON contract, validation constraints, error codes, and Postman/cURL examples.
