# PulseFleet REST & Socket.IO API Reference

Base URL: `http://localhost:4000/api`  
Authentication: Bearer JWT (`Authorization: Bearer <token>`) for operational endpoints.

## REST Endpoints

### Authentication
- `POST /api/auth/login` — `{ email, password }` -> `{ token, user }`
- `POST /api/auth/register` — `{ name, email, password }` -> `{ token, user }`
- `GET /api/auth/me` *(Auth)* — Current authenticated operator profile

### Ambulances
- `GET /api/ambulances` *(Auth)* — List fleet units (`?status=ACTIVE&search=AMB`) with latest telemetry and alert counts
- `POST /api/ambulances` *(Auth: ADMIN, DISPATCHER)* — Register a new ambulance
- `GET /api/ambulances/:id` *(Auth)* — Fetch ambulance by UUID or `vehicleId` (`AMB-101`) with recent telemetry, alerts, maintenance, missions
- `PATCH /api/ambulances/:id` *(Auth: ADMIN, DISPATCHER, MAINTENANCE)* — Update unit metadata or operational status

### Telemetry
- `GET /api/telemetry/latest` *(Auth)* — Latest telemetry across all ambulances (or `?vehicleId=AMB-101`)
- `GET /api/telemetry/history/:vehicleId` *(Auth)* — Historical time-series (`?limit=60&from=ISO&to=ISO`)

### Alerts
- `GET /api/alerts` *(Auth)* — Alert list & history (`?status=ACTIVE&severity=CRITICAL&vehicleId=AMB-101&limit=100`)
- `GET /api/alerts/active` *(Auth)* — Open (`ACTIVE` + `ACKNOWLEDGED`) alerts
- `POST /api/alerts/:id/acknowledge` *(Auth)* — Acknowledge alert (`{ note? }`)
- `POST /api/alerts/:id/resolve` *(Auth)* — Manually resolve alert

### Maintenance & Missions
- `GET /api/maintenance` *(Auth)* — List maintenance records (`?status=SCHEDULED&vehicleId=AMB-108`)
- `POST /api/maintenance` *(Auth)* — Create maintenance record
- `PATCH /api/maintenance/:id` *(Auth)* — Update status (`SCHEDULED | IN_PROGRESS | COMPLETED | OVERDUE`) or fault notes
- `GET /api/missions` *(Auth)* — List dispatch missions
- `POST /api/missions` *(Auth)* — Create dispatch mission

### Fleet Stats, Pipeline & System Health
- `GET /api/stats/fleet` *(Auth)* — Aggregate fleet KPIs and health score
- `GET /api/system/health` — Public system health check (PostgreSQL, Kafka, Condense status, ingestion counters, thresholds)
- `POST /api/pipeline/condense/ingest` — Webhook sink for Condense `HTTP Output Connector` (requires `x-condense-secret`)
- `POST /api/dev/simulation/telemetry` — Local development simulator ingest (strictly returns `403` unless `TELEMETRY_MODE=local-simulation`)

## Socket.IO Events
Connect to `http://localhost:4000`:
- `telemetry:update` — Broadcast when validated telemetry is persisted
- `alert:created` / `alert:updated` / `alert:resolved` — Real-time alert lifecycle updates
- `fleet:stats` — Periodic aggregate KPI snapshot
- `system:status` — Real-time Kafka/Condense pipeline status update
