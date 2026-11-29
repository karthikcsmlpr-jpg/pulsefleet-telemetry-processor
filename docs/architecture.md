# PulseFleet Architecture

## 1. End-to-End Streaming Design
PulseFleet decouples telemetry generation, stream transformation/enrichment, persistence/alerting, and real-time visualization across strict contract boundaries:

1. **Ambulance Telemetry Simulator (`simulator/`)**
   - Emulates 12 ambulance units (`AMB-101`..`AMB-112`) generating GPS coordinates, speed, engine coolant temperature, battery voltage, fuel level, 4-wheel tire pressures, heartbeat status, GPS lock status, and mission status every 1.5 seconds.
   - Injects normal driving progressions as well as 7 abnormal states (`ENGINE_OVERHEAT`, `LOW_BATTERY`, `LOW_FUEL`, `ABNORMAL_TIRE_PRESSURE`, `GPS_DISCONNECTED`, `VEHICLE_OFFLINE`, `OVERSPEEDING`).
   - Publishes JSON payloads to `KAFKA_INPUT_TOPIC` via `KafkaJS` when `SIMULATOR_MODE=kafka`, or to `/api/dev/simulation/telemetry` when `SIMULATOR_MODE=local-http`.

2. **Zeliot Condense Processing Pipeline (`condense/`)**
   - Consumes raw events from `KAFKA_INPUT_TOPIC` via Condense's `Apache Kafka (Input, Stream)` connector (or generates synthetic telemetry inside Condense using `Data Simulator (Input, Stream)`).
   - Processes events through either Condense's no-code **Data Utility + Alert Utility** or the GitOps-deployed TypeScript **Custom Transform** (`condense/custom-transform/`), normalizing field casing, computing deterministic `healthScore`, and tagging `pipelineMetadata`.
   - Emits processed events onto `KAFKA_OUTPUT_TOPIC` via Condense's `Apache Kafka (Output, Stream)` connector (or pushes to `/api/pipeline/condense/ingest` via `HTTP Output Connector`).

3. **Backend Ingestion & Alert Engine (`backend/`)**
   - `TelemetryPipelineAdapter` abstracts ingestion so Condense/Kafka integration can be swapped or extended without modifying controllers or routes:
     - `KafkaCondenseAdapter` (`TELEMETRY_MODE=kafka-condense`) consumes `KAFKA_OUTPUT_TOPIC` with SASL/SSL support, tracks consumer heartbeats, and normalizes Condense payloads.
     - `LocalSimulationAdapter` (`TELEMETRY_MODE=local-simulation`) accepts explicit local-dev simulation HTTP events and accurately reports Condense/Kafka as disabled.
   - `TelemetryIngestionService` validates every event with Zod, updates `Ambulance` state, inserts immutable `Telemetry` history rows in PostgreSQL, evaluates rules via `AlertEngineService`, and emits Socket.IO updates.
   - `AlertEngineService` supports modular `AnomalyDetector` plugins (rule-based built in, ML anomaly scorers pluggable via `registerDetector()`), deduplicates active breaches by `dedupeKey`, escalates severities, resolves cleared conditions using hysteresis bands, and monitors silence timeouts with an offline watchdog.

4. **React Operations Dashboard (`frontend/`)**
   - Authenticates operators with JWT (`POST /api/auth/login`).
   - Hydrates state over REST and subscribes to Socket.IO events (`telemetry:update`, `alert:created`, `alert:updated`, `alert:resolved`, `fleet:stats`, `system:status`) across 6 pages: Overview, Live Fleet Map (Leaflet), Vehicle Details (Recharts), Alerts Center, Maintenance, and System Monitoring.
