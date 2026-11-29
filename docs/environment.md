# Environment Variables Reference

Copy `.env.example` to `.env` at the monorepo root before starting services.

| Variable | Default | Description |
| :--- | :--- | :--- |
| `NODE_ENV` | `development` | Runtime environment (`development`, `test`, `production`) |
| `PORT` | `4000` | Backend HTTP + Socket.IO listening port |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed frontend origin(s), comma-separated |
| `TELEMETRY_MODE` | `local-simulation` | `kafka-condense` (streaming pipeline) or `local-simulation` (dev HTTP endpoint) |
| `DATABASE_URL` | — | PostgreSQL connection string (`postgresql://user:pass@host:5432/pulsefleet?schema=public`) |
| `JWT_SECRET` | — | Signing secret for JWT tokens (required in production; ephemeral generated in dev if placeholder) |
| `JWT_EXPIRES_IN` | `12h` | JWT expiry duration |
| `CONDENSE_WEBHOOK_SECRET` | — | Shared secret header (`x-condense-secret`) if using Condense HTTP Output Connector |
| `KAFKA_BROKERS` | `localhost:9092` | Comma-separated Kafka broker `host:port` list |
| `KAFKA_CLIENT_ID` | `pulsefleet-platform` | Kafka client identifier prefix |
| `KAFKA_GROUP_ID` | `pulsefleet-backend-consumer` | Backend Kafka consumer group ID |
| `KAFKA_INPUT_TOPIC` | `pulsefleet.telemetry.raw` | Raw telemetry topic consumed by Condense |
| `KAFKA_OUTPUT_TOPIC` | `pulsefleet.telemetry.processed` | Processed telemetry topic emitted by Condense and consumed by Backend |
| `KAFKA_ALERTS_TOPIC` | `pulsefleet.alerts.events` | Optional topic for Custom Transform anomaly events |
| `KAFKA_SECURITY_PROTOCOL` | `PLAINTEXT` | `PLAINTEXT`, `SSL`, `SASL_PLAINTEXT`, or `SASL_SSL` |
| `KAFKA_SASL_MECHANISM` | `PLAIN` | `PLAIN`, `SCRAM-SHA-256`, or `SCRAM-SHA-512` |
| `KAFKA_SASL_USERNAME` | — | SASL username (never commit real values) |
| `KAFKA_SASL_PASSWORD` | — | SASL password/token (never commit real values) |
| `KAFKA_SSL_REJECT_UNAUTHORIZED` | `true` | Set `false` only for self-signed test brokers |
| `KAFKA_SSL_CA_PATH` | — | Optional path to custom CA certificate PEM file |
| `CONDENSE_WORKSPACE_NAME` | `pulsefleet-dev` | Condense workspace label displayed in System Monitoring |
| `CONDENSE_PIPELINE_NAME` | `ambulance-telemetry-pipeline` | Condense pipeline name label |
| `CONDENSE_INGEST_MODE` | `kafka-output` | `kafka-output` (primary) or `http-output` (webhook) |
| `ALERT_ENGINE_TEMP_WARNING_C` | `98` | Engine coolant warning threshold (°C) |
| `ALERT_ENGINE_TEMP_CRITICAL_C` | `108` | Engine coolant critical threshold (°C) |
| `ALERT_BATTERY_WARNING_V` | `12.0` | Low battery warning threshold (V) |
| `ALERT_BATTERY_CRITICAL_V` | `11.3` | Low battery critical threshold (V) |
| `ALERT_FUEL_WARNING_PCT` | `20` | Low fuel warning threshold (%) |
| `ALERT_FUEL_CRITICAL_PCT` | `10` | Low fuel critical threshold (%) |
| `ALERT_TIRE_MIN_WARNING_PSI` | `28` | Minimum tire pressure warning bound (PSI) |
| `ALERT_TIRE_MIN_CRITICAL_PSI` | `24` | Minimum tire pressure critical bound (PSI) |
| `ALERT_TIRE_MAX_WARNING_PSI` | `42` | Maximum tire pressure warning bound (PSI) |
| `ALERT_TIRE_MAX_CRITICAL_PSI` | `46` | Maximum tire pressure critical bound (PSI) |
| `ALERT_OVERSPEED_WARNING_KMH` | `95` | Speed warning threshold (km/h) |
| `ALERT_OVERSPEED_CRITICAL_KMH` | `115` | Speed critical threshold (km/h) |
| `ALERT_OFFLINE_TIMEOUT_SECONDS` | `15` | Seconds of telemetry silence before marking vehicle `OFFLINE` |
| `SIMULATOR_MODE` | `local-http` | `local-http` or `kafka` |
| `SIMULATOR_INTERVAL_MS` | `1500` | Simulator tick interval (1000–2000ms) |
| `SIMULATOR_VEHICLE_COUNT` | `12` | Number of simulated ambulances (minimum 10) |
| `VITE_API_BASE_URL` | `http://localhost:4000/api` | Backend REST API URL used by React frontend |
| `VITE_SOCKET_URL` | `http://localhost:4000` | Backend Socket.IO URL used by React frontend |
