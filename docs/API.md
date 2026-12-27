# Milk Data Monitoring System — REST API Documentation

## Base URL

- **Local Development:** `http://localhost:5000`
- **Production:** `https://your-domain.com` (or your Node.js server origin)
- **API Prefix:** `/api/v1`

---

## Authentication

Incoming data ingestion (`POST /api/v1/records`) is protected by API Key authentication.

### Required Headers (Ingestion)

| Header | Value | Description |
|---|---|---|
| `Content-Type` | `application/json` | Required JSON content type |
| `x-api-key` | `YOUR_API_KEY` | Shared secret configured via `API_KEY` in `.env` |

> **Local Development Toggle:** Setting `REQUIRE_API_KEY=false` in `.env` disables API key verification for local testing only. Always set `REQUIRE_API_KEY=true` in production.

---

## Endpoints Summary

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/records` | `x-api-key` | Validate and store a new milk collection record |
| `GET` | `/api/v1/records` | Public / Dashboard | List records with filtering, sorting, pagination, and summary |
| `GET` | `/api/v1/records/:id` | Public / Dashboard | Retrieve a single record by internal database ID |
| `GET` | `/api/v1/stations` | Public / Dashboard | List distinct `StationID` values and record counts |
| `GET` | `/api/v1/health` | Public / Dashboard | Check API and PostgreSQL database connectivity |
| `GET` | `/api/v1/events` | Public / Dashboard | Server-Sent Events (SSE) stream for live record updates |

---

## 1. Create Record — `POST /api/v1/records`

Receives a single telemetry record from an external dairy analyzer, weighing terminal, or collection software, validates all 17 fields strictly, stores it in PostgreSQL with an auto-generated primary key (`id`) and `receivedAt` timestamp, and broadcasts a `record:created` SSE event to connected dashboards.

### Field Contract & Validation Rules

All 17 fields are **required**. Exact field names (including `Protine`) must be preserved.

| Field | JSON Type | Allowed Values / Range | Validation Notes |
|---|---|---|---|
| `SRNO` | Integer | `1` – `9999` | Must be a whole integer |
| `IDNO` | Integer | `1` – `9999` | Must be a whole integer |
| `TIME` | String | `HH:MM` (24-hour) | Regex `^([01]\d\|2[0-3]):[0-5]\d$` (e.g., `00:00` to `23:59`) |
| `SHIFT` | String (1 char) | `M` or `E` | Case-sensitive (`M` = Morning, `E` = Evening) |
| `Animal` | String (1 char) | `C`, `B`, `M`, or `A` | Case-sensitive |
| `RecordType` | Integer | `0` – `99` | Must be a whole integer |
| `FatVal` | Number | `0.00` – `99.99` | Max 2 decimal places |
| `FEntry` | String (1 char) | `A` or `M` | Case-sensitive (`A` = Auto, `M` = Manual) |
| `SnfVal` | Number | `0.00` – `99.99` | Max 2 decimal places |
| `ClrVal` | Number | `0.00` – `99.99` | Max 2 decimal places |
| `Water` | Integer | `0` – `9999` | Must be a whole integer |
| `Ltr` | Number | `0.00` – `5000.00` | Max 2 decimal places |
| `Rate` | Number | `0.00` – `999.99` | Max 2 decimal places |
| `Rs` | Number | `0.00` – `99999.99` | Max 2 decimal places |
| `Protine` | Number | `0.00` – `99.99` | Max 2 decimal places (exact spelling `Protine`) |
| `Lacto` | Number | `0.00` – `99.99` | Max 2 decimal places |
| `StationID` | String | `1` – `40` characters | Non-blank string, max 40 characters |

### Example Request Body

```json
{
  "SRNO": 1001,
  "IDNO": 205,
  "TIME": "10:35",
  "SHIFT": "M",
  "Animal": "C",
  "RecordType": 1,
  "FatVal": 4.25,
  "FEntry": "A",
  "SnfVal": 8.55,
  "ClrVal": 28.50,
  "Water": 0,
  "Ltr": 12.50,
  "Rate": 42.50,
  "Rs": 531.25,
  "Protine": 3.25,
  "Lacto": 4.75,
  "StationID": "STATION_001"
}
```

### Successful Response (`201 Created`)

```json
{
  "success": true,
  "message": "Record saved successfully",
  "data": {
    "id": 1,
    "SRNO": 1001,
    "IDNO": 205,
    "TIME": "10:35",
    "SHIFT": "M",
    "Animal": "C",
    "RecordType": 1,
    "FatVal": 4.25,
    "FEntry": "A",
    "SnfVal": 8.55,
    "ClrVal": 28.5,
    "Water": 0,
    "Ltr": 12.5,
    "Rate": 42.5,
    "Rs": 531.25,
    "Protine": 3.25,
    "Lacto": 4.75,
    "StationID": "STATION_001",
    "receivedAt": "2026-12-27T06:45:12.345Z"
  }
}
```

### Validation Error Response (`400 Bad Request`)

```json
{
  "success": false,
  "message": "Validation failed for incoming record",
  "errors": [
    {
      "field": "TIME",
      "message": "TIME must be a valid 24-hour string in HH:MM format (00:00-23:59)"
    },
    {
      "field": "FatVal",
      "message": "FatVal must have at most 2 decimal places"
    }
  ]
}
```

### Authentication Error Responses

- **Missing Header (`401 Unauthorized`):**
```json
{
  "success": false,
  "message": "Missing x-api-key header"
}
```
- **Invalid Key (`403 Forbidden`):**
```json
{
  "success": false,
  "message": "Invalid API key"
}
```

---

## 2. List Records — `GET /api/v1/records`

Retrieves paginated records from PostgreSQL with optional server-side filtering and sorting, plus filtered summary metrics.

### Query Parameters

| Parameter | Default | Description |
|---|---|---|
| `shift` | *(all)* | Filter by `M` or `E` |
| `stationId` | *(all)* | Case-insensitive partial or exact match against `StationID` |
| `page` | `1` | 1-based page number |
| `limit` | `25` | Records per page (`1` – `200`) |
| `sortBy` | `receivedAt` | One of: `id`, `receivedAt`, or any of the 17 field names |
| `sortOrder` | `DESC` | `ASC` or `DESC` |

### Successful Response (`200 OK`)

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "SRNO": 1001,
      "IDNO": 205,
      "TIME": "10:35",
      "SHIFT": "M",
      "Animal": "C",
      "RecordType": 1,
      "FatVal": 4.25,
      "FEntry": "A",
      "SnfVal": 8.55,
      "ClrVal": 28.5,
      "Water": 0,
      "Ltr": 12.5,
      "Rate": 42.5,
      "Rs": 531.25,
      "Protine": 3.25,
      "Lacto": 4.75,
      "StationID": "STATION_001",
      "receivedAt": "2026-12-27T06:45:12.345Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 25,
    "totalRecords": 1,
    "totalPages": 1
  },
  "summary": {
    "totalRecords": 1,
    "morningRecords": 1,
    "eveningRecords": 0,
    "activeStations": 1,
    "lastReceivedAt": "2026-12-27T06:45:12.345Z"
  }
}
```

---

## 3. Get Single Record — `GET /api/v1/records/:id`

Retrieves one record by its internal primary key `id`. Returns `404 Not Found` if it does not exist.

---

## 4. List Distinct Stations — `GET /api/v1/stations`

Returns distinct `StationID` values sorted alphabetically along with record counts and last received timestamp per station.

---

## 5. Health Check — `GET /api/v1/health`

Returns `200 OK` when API and PostgreSQL are healthy (`status: "healthy"`), or `503 Service Unavailable` when PostgreSQL is unreachable (`status: "degraded"`).

---

## 6. Real-Time Events (SSE) — `GET /api/v1/events`

Server-Sent Events stream. Emits:
- `event: connected` upon initial handshake
- `event: record:created` with the full JSON record whenever `POST /api/v1/records` stores a record
- `: heartbeat <timestamp>` comments every 25 seconds to keep proxy connections alive

---

## cURL Examples

### Send a New Record

```bash
curl -X POST http://localhost:5000/api/v1/records \
  -H "Content-Type: application/json" \
  -H "x-api-key: YOUR_API_KEY" \
  -d '{
    "SRNO": 1001,
    "IDNO": 205,
    "TIME": "10:35",
    "SHIFT": "M",
    "Animal": "C",
    "RecordType": 1,
    "FatVal": 4.25,
    "FEntry": "A",
    "SnfVal": 8.55,
    "ClrVal": 28.50,
    "Water": 0,
    "Ltr": 12.50,
    "Rate": 42.50,
    "Rs": 531.25,
    "Protine": 3.25,
    "Lacto": 4.75,
    "StationID": "STATION_001"
  }'
```

### Query Filtered Records

```bash
curl "http://localhost:5000/api/v1/records?shift=M&stationId=STATION&page=1&limit=25&sortBy=receivedAt&sortOrder=DESC"
```

### Check Health

```bash
curl http://localhost:5000/api/v1/health
```

---

## Postman Setup

Import the included [postman_collection.json](./postman_collection.json) file directly into Postman:
1. Open Postman → **Import** → select `docs/postman_collection.json`.
2. Update the collection variables `baseUrl` (default `http://localhost:5000`) and `apiKey` (matching your `.env` `API_KEY`).
3. Run **Create Record**, **List Records**, **Filter by SHIFT & StationID**, **List Stations**, and **Health Check**.
