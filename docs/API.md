# Milk Data Monitoring System — REST API Documentation

## Base URL

- **Local Development:** `http://localhost:5000`
- **Production:** `https://your-domain.com` (or your Node.js server origin)
- **API Prefix:** `/api/v1`

---

## Required Headers (Ingestion)

| Header | Value | Description |
|---|---|---|
| `Content-Type` | `application/json` | Required JSON content type |

---

## Endpoints Summary

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/v1/records` | Validate and store a new milk collection record |
| `GET` | `/api/v1/records` | List records with filtering, sorting, pagination, and summary |
| `GET` | `/api/v1/records/:id` | Retrieve a single record by internal database ID |
| `GET` | `/api/v1/stations` | List distinct `StationID` values and record counts |
| `GET` | `/api/v1/farmers` | List farmers with `stationId`, `search`, `enable`, sorting, and pagination |
| `POST` | `/api/v1/farmers` | Create a new farmer record |
| `PUT` | `/api/v1/farmers/:id` | Update an existing farmer record |
| `DELETE` | `/api/v1/farmers/:id` | Delete a farmer record |
| `POST` | `/api/v1/farmers/import` | Bulk import/upsert farmer records (up to 5,000 rows) |
| `GET` | `/api/v1/farmers/export` | Export matching farmer records as CSV |
| `GET` | `/api/v1/health` | Check API and database connectivity |
| `GET` | `/api/v1/events` | Server-Sent Events (SSE) stream for live record updates |

---

## 1. Create Record — `POST /api/v1/records`

Receives a single telemetry record from an external dairy analyzer, weighing terminal, or collection software, validates all 17 fields strictly, stores it in PostgreSQL with an auto-generated primary key (`id`) and `receivedAt` timestamp, and broadcasts a `record:created` SSE event to connected dashboards.

### Field Contract & Validation Rules

All 17 fields are **required**. Exact field names (including `Protine`) must be preserved.

| Field | JSON Type | Allowed Values / Range | Validation Notes |
|---|---|---|---|
| `SRNO` | Integer | `1` – `9999` | Must be a whole integer |
| `IDNO` | Integer | `1` – `9999` | Must be a whole integer |
| `TIME` | String | `YYYY-MM-DD HH:MM` (or `DD-MM-YYYY HH:MM` / `HH:MM`) | 24-hour time (`00:00`–`23:59`) with valid calendar date |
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
  "TIME": "2026-12-27 10:35",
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
    "TIME": "2026-12-27 10:35",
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
      "TIME": "2026-12-27 10:35",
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

## 7. Farmer Master Endpoints — `/api/v1/farmers`

### Field Contract & Validation Rules

| Field | JSON Type | Allowed Values / Range | Validation Notes |
|---|---|---|---|
| `stationId` | String | `1` – `40` characters | Required, non-blank |
| `farmerCode` | String | `1` – `20` characters | Required, unique per `stationId` |
| `farmerName` | String | `1` – `100` characters | Required, non-blank |
| `mobileNumber` | String | `7` – `20` phone chars or `""` | Optional; accepts digits, `+`, `-`, spaces, parentheses |
| `enable` | String | `"Yes"` or `"No"` | Defaults to `"Yes"` if omitted |

### List Farmers — `GET /api/v1/farmers`

Supports server-side filtering, searching, sorting, and pagination:
- `stationId`: Exact Station ID filter
- `search`: Case-insensitive partial match on `farmerName` or `farmerCode`
- `enable`: `"Yes"` or `"No"`
- `page` (default `1`), `limit` (default `25`, max `200`)
- `sortBy`: `id`, `stationId`, `farmerCode`, `farmerName`, `mobileNumber`, `enable`, `updatedAt`
- `sortOrder`: `ASC` or `DESC`

### Create Farmer — `POST /api/v1/farmers`

Example Request:

```json
{
  "stationId": "STATION_001",
  "farmerCode": "1100",
  "farmerName": "Ramesh Patel",
  "mobileNumber": "9876543210",
  "enable": "Yes"
}
```

Returns `201 Created` on success, `400 Bad Request` on validation failure, or `409 Conflict` if `farmerCode` already exists for that `stationId`.

### Update & Delete Farmer

- `PUT /api/v1/farmers/:id` — Updates a farmer record (same JSON body as `POST`). Returns `404` if not found or `409` on duplicate `(stationId, farmerCode)`.
- `DELETE /api/v1/farmers/:id` — Deletes a farmer record by `id`. Returns `404` if not found.

### Bulk Import Farmers — `POST /api/v1/farmers/import`

Supports **three** request formats (up to `5000` farmer records per request, max `2 MB`, upserted by `(stationId, farmerCode)`):

1. **Direct File Upload (`multipart/form-data`):** Upload a `.csv` or `.json` file in any file field (e.g., `file`).
2. **Raw CSV (`Content-Type: text/csv`):** Send CSV text with header `Station ID,Farmer Code,Farmer Name,Mobile Number,Enable`.
3. **JSON (`Content-Type: application/json`):**

```json
{
  "farmers": [
    {
      "stationId": "STATION_001",
      "farmerCode": "101",
      "farmerName": "Suresh Kumar",
      "mobileNumber": "9876543211",
      "enable": "Yes"
    }
  ]
}
```

### Export Farmers CSV — `GET /api/v1/farmers/export`

Accepts the same `stationId`, `search`, `enable`, `sortBy`, and `sortOrder` query parameters and responds with `Content-Type: text/csv; charset=utf-8` (`farmers_export.csv`).

---

## cURL Examples

### Send a New Record

```bash
curl -X POST http://localhost:5000/api/v1/records \
  -H "Content-Type: application/json" \
  -d '{
    "SRNO": 1001,
    "IDNO": 205,
    "TIME": "2026-12-27 10:35",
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
2. Update the collection variable `baseUrl` (default `http://localhost:5000`).
3. Run **Create Record**, **List Records**, **Filter by SHIFT & StationID**, **List Stations**, and **Health Check**.
