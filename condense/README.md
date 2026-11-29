# Zeliot Condense Integration Guide for PulseFleet

This guide documents how to configure **Zeliot Condense** as the streaming transformation and anomaly-detection pipeline between `KAFKA_INPUT_TOPIC` and `KAFKA_OUTPUT_TOPIC`.

> **Important Note on Condense Platform Boundaries:**  
> Per official Zeliot Condense documentation (`condense.io` / `zeliot.in`), Condense pipelines are authored and monitored in the Condense Workspace UI (and GitOps-linked Custom Transform repositories) over Apache Kafka topics and connectors. PulseFleet does **not** assume or fabricate an undocumented external Condense management REST API. Instead, PulseFleet integrates cleanly across the Kafka topic contract (`KAFKA_INPUT_TOPIC` -> Condense -> `KAFKA_OUTPUT_TOPIC`) and optionally via Condense's **HTTP Output Connector** sink.

---

## Architecture Flow

```text
Ambulance Telemetry Simulator (or Condense Data Simulator)
        ↓  (JSON matching condense/schemas/raw-telemetry.schema.json)
Apache Kafka Input Topic (KAFKA_INPUT_TOPIC = pulsefleet.telemetry.raw)
        ↓
Zeliot Condense Pipeline
  ├─ Input:  Apache Kafka (Input, Stream)  [or Data Simulator (Input, Stream)]
  ├─ Logic:  Data Utility + Alert Utility  [or Custom Transform in condense/custom-transform/]
  └─ Output: Apache Kafka (Output, Stream) [or HTTP Output Connector]
        ↓  (JSON matching condense/schemas/processed-telemetry.schema.json)
Apache Kafka Output Topic (KAFKA_OUTPUT_TOPIC = pulsefleet.telemetry.processed)
        ↓
PulseFleet Node.js + Express Backend (KafkaCondenseAdapter)
        ↓
PostgreSQL + Socket.IO -> React Dashboard
```

---

## Step-by-Step Condense Workspace Setup Checklist

### 1. Configure Input Connector (Source)
Choose **either** external Kafka ingestion (recommended with the PulseFleet Simulator) **or** Condense's built-in Data Simulator:

- **Option A — `Apache Kafka (Input, Stream)`**
  - **Title:** `PulseFleet Raw Telemetry Kafka Input`
  - **Bootstrap Servers:** Your reachable Kafka broker host:port list (`KAFKA_BROKERS`)
  - **Topic Name:** `pulsefleet.telemetry.raw` (`KAFKA_INPUT_TOPIC`)
  - **Security Protocol:** `PLAINTEXT`, `SSL`, `SASL_PLAINTEXT`, or `SASL_SSL` (matching your Kafka cluster)
  - **Username / Password / SASL Mechanism:** Supply when using SASL
  - **Condense Output Topic:** `condense.pulsefleet.telemetry.raw`

- **Option B — `Data Simulator (Input, Stream)` (Built-in Condense Testing)**
  - **Title:** `PulseFleet Condense Built-in Data Simulator`
  - **Payload Template:** Use `condense/schemas/raw-telemetry.schema.json`
  - **Condense Output Topic:** `condense.pulsefleet.telemetry.raw`

### 2. Configure Stream Processing inside Condense
Condense auto-materializes pipeline links whenever a component's output topic matches the next component's input topic.

- **Option A — No-Code Utilities (`Data Utility` + `Alert Utility`)**
  1. Add **Data Utility** reading from `condense.pulsefleet.telemetry.raw` and writing to `condense.pulsefleet.telemetry.normalized`:
     - Ensure `recordedAt` maps from `timestamp` if absent.
     - Set `pipelineMetadata.source = "condense-data-utility"` and `pipelineMetadata.processedAt`.
  2. Add **Alert Utility** reading from `condense.pulsefleet.telemetry.normalized` and writing to `condense.pulsefleet.alerts`:
     - **Group By:** `vehicleId`
     - **Duration:** `5` seconds (prevents transient sensor spikes from triggering false positives)
     - **Rule Groups (`AND`/`OR`):**
       - `engineTemperature > 108`
       - `batteryVoltage < 12.0 OR fuelLevel < 20`
       - `tirePressure < 26 OR tirePressure > 44 OR gpsStatus == "DISCONNECTED"`

- **Option B — Code-Based `Custom Transform` (Recommended for Full Enrichment)**
  - Connect your Git repository containing `condense/custom-transform/` inside Condense's Custom Transformation Framework IDE.
  - Set environment variables in the Condense Application configuration:
    - `CONDENSE_INPUT_TOPIC=condense.pulsefleet.telemetry.raw`
    - `CONDENSE_OUTPUT_TOPIC=condense.pulsefleet.telemetry.normalized`
    - `KAFKA_ALERTS_TOPIC=condense.pulsefleet.alerts`
    - `CONDENSE_WORKSPACE_NAME` / `CONDENSE_PIPELINE_NAME`
  - Build and deploy the Custom Transform onto the Condense canvas. It normalizes raw events, computes deterministic `healthScore` (0–100), attaches `detectedAnomalies[]`, and stamps `pipelineMetadata`.

### 3. Configure Output Connector (Sink)
- **Primary Path — `Apache Kafka (Output, Stream)`**
  - **Title:** `PulseFleet Processed Telemetry Kafka Output`
  - **Bootstrap Servers:** Your external Kafka broker endpoints (`KAFKA_BROKERS`)
  - **Topic Name:** `pulsefleet.telemetry.processed` (`KAFKA_OUTPUT_TOPIC`)
  - **Security Protocol:** `PLAINTEXT`, `SSL`, or `SASL_SSL`
  - **Username / Password:** Required for SASL
  - **Condense Topic (Input):** `condense.pulsefleet.telemetry.normalized`

- **Alternative Path — `HTTP Output Connector` (Webhook Sink)**
  - **Condense Topic (Input):** `condense.pulsefleet.telemetry.normalized`
  - **Target URL:** `https://<YOUR_BACKEND_HOST>/api/pipeline/condense/ingest`
  - **Method:** `POST`
  - **Header:** `x-condense-secret: <CONDENSE_WEBHOOK_SECRET>`

### 4. Configure PulseFleet Backend
In `.env`:
```env
TELEMETRY_MODE=kafka-condense
KAFKA_BROKERS=<your-kafka-brokers>
KAFKA_INPUT_TOPIC=pulsefleet.telemetry.raw
KAFKA_OUTPUT_TOPIC=pulsefleet.telemetry.processed
KAFKA_SECURITY_PROTOCOL=SASL_SSL # or PLAINTEXT for local Docker Kafka
```

### 5. Running the Custom Transform Locally Against Docker Kafka (Without Condense Cloud)
If you want to verify the exact Kafka input -> transform -> Kafka output topology locally with `docker-compose.yml`:
```powershell
npm run dev:transform
```
This runs `condense/custom-transform` directly against your local Kafka broker using `KAFKA_INPUT_TOPIC` -> `KAFKA_OUTPUT_TOPIC`.

---

## Transform source layout (pure handler vs. local Kafka harness)

The transform workspace separates the **pure event logic** from **Kafka connectivity**:

| File | Responsibility |
|------|----------------|
| `condense/custom-transform/src/transformer.ts` | Pure, framework-free normalization + health scoring + anomaly rules. No I/O. |
| `condense/custom-transform/src/index.ts` | Thin per-event handler: `handleTelemetryEvent(raw) -> { output, alerts }`. **No Kafka.** Also provides a STDIN line-per-event harness and `validateEnv()`. |
| `condense/custom-transform/src/localKafkaRunner.ts` | **Local dev harness only.** The KafkaJS consumer/producer loop that reads the input topic, calls the handler, and writes the output + alerts topics. |

> **Important:** The STDIN harness in `src/index.ts` is *not* a native Condense Custom Transform runtime contract — no such SDK/contract was found in this project. In Condense, the platform owns the Input/Output connectors; the transform itself is the pure `handleTelemetryEvent` function.

The pure handler can be imported and unit-tested **without any Kafka credentials** — only the local harness needs `KAFKA_*` variables.

### Scripts
```bash
npm --workspace=condense/custom-transform run dev        # local Kafka pipeline (same as dev:kafka)
npm --workspace=condense/custom-transform run dev:kafka  # local Kafka pipeline
npm --workspace=condense/custom-transform run dev:handler # STDIN per-event harness
npm --workspace=condense/custom-transform run test        # vitest
npm --workspace=condense/custom-transform run build       # tsc -> dist/
```
