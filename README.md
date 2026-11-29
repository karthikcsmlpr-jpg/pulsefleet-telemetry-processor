# PulseFleet

**PulseFleet** is a full-stack, real-time ambulance fleet monitoring and intelligent incident response platform inspired by Lifeline emergency telemetry architectures.

It integrates an ambulance telemetry simulator, Apache Kafka streaming topics, a **Zeliot Condense** processing pipeline adapter & Custom Transform, a Node.js + Express + Socket.IO + Prisma backend, PostgreSQL persistence, and a tactical dark-theme React operations dashboard.

---

## Architecture

```text
Ambulance Telemetry Simulator (12 vehicles, 1.5s interval)
        ↓  (or Condense Data Simulator)
Apache Kafka Input Topic (KAFKA_INPUT_TOPIC)
        ↓
Zeliot Condense Processing Pipeline
  ├─ Input:  Apache Kafka (Input, Stream) / Data Simulator
  ├─ Logic:  Data Utility + Alert Utility / Custom Transform (condense/custom-transform/)
  └─ Output: Apache Kafka (Output, Stream) / HTTP Output Connector
        ↓
Apache Kafka Processed Output Topic (KAFKA_OUTPUT_TOPIC)
        ↓
Node.js + Express Backend (KafkaCondenseAdapter + AlertEngine + Socket.IO)
        ↓
PostgreSQL Database (Prisma ORM)
        ↓
React Dashboard (Vite + Tailwind + Recharts + Leaflet + Socket.IO)
```

> **Development Simulation Mode vs Streaming Pipeline:**  
> PulseFleet provides an explicit `TELEMETRY_MODE=local-simulation` mode for local development without a Kafka broker or Condense workspace. Both the backend (`/api/system/health`) and dashboard top banner clearly label local simulation mode so it is never confused with real Kafka + Condense ingestion.

---

## Monorepo Structure

```text
pulsefleet/
  frontend/                 React + Vite + TypeScript + Tailwind + Leaflet + Recharts dashboard
  backend/                  Express + TypeScript + Prisma + KafkaJS + Socket.IO + JWT API
  simulator/                12-vehicle ambulance telemetry simulator (Kafka producer + local-http dev mode)
  condense/                 Zeliot Condense schemas, pipeline config, Custom Transform, and guide
  database/                 Prisma schema, SQL migrations, and non-production seed script
  docs/                     Architecture, environment variables, Kafka setup, API, deployment guides
  docker-compose.yml        PostgreSQL + Apache Kafka (KRaft) + Kafka UI
  .env.example              Complete environment configuration template
```

---

## Windows PowerShell Quick Start

### 1. Prerequisites
- **Node.js 20+** (verified on v24.x) and **npm 10+**
- **PostgreSQL 16+** (local PostgreSQL service or `docker compose up -d postgres`)
- *(Optional for local Kafka)* **Docker Desktop** for `docker-compose.yml` Kafka broker

### 2. Clone & Install Dependencies
```powershell
cd c:\Users\DELL\OneDrive\Documents\PulseFleet
npm install
```

### 3. Configure Environment Variables
```powershell
Copy-Item .env.example .env
```
Edit `.env` in your editor and configure:
- `DATABASE_URL` with your PostgreSQL username, password, and database (`pulsefleet`).
- `JWT_SECRET` (generate a strong secret, e.g. via `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).

### 4. Set Up PostgreSQL Database, Migrations, and Seed Data
Ensure your PostgreSQL database `pulsefleet` exists:
```powershell
# Add PostgreSQL bin to PATH for the current PowerShell session if psql is not globally in PATH
$env:PATH += ";C:\Program Files\PostgreSQL\18\bin"
psql -U postgres -c "CREATE DATABASE pulsefleet;"
```
Generate Prisma client, run migrations, and seed sample fleet & non-production dev accounts:
```powershell
npm run prisma:generate
npm run prisma:deploy
npm run prisma:seed
```
> **Non-Production Dev Accounts (Created by `prisma:seed`):**  
> - `admin@pulsefleet.dev` (`ADMIN`)  
> - `dispatcher@pulsefleet.dev` (`DISPATCHER`)  
> - `maintenance@pulsefleet.dev` (`MAINTENANCE`)  
> Password defaults to `DEV_SEED_PASSWORD` in `.env` (or the development fallback documented in `database/seed.ts`). Never use these in production.

### 5A. Run in Local Development Simulation Mode (No Kafka / Condense Required)
Ensure `.env` has `TELEMETRY_MODE=local-simulation` and `SIMULATOR_MODE=local-http`. Open 3 PowerShell terminals:

```powershell
# Terminal 1: Backend API + Socket.IO + Alert Engine
npm run dev:backend

# Terminal 2: React Operations Dashboard (http://localhost:5173)
npm run dev:frontend

# Terminal 3: 12-Vehicle Ambulance Telemetry Simulator
npm run dev:simulator:local
```

### 5B. Run with Apache Kafka & Condense Pipeline
1. Start local Kafka (if using Docker):
   ```powershell
   docker compose up -d kafka kafka-ui
   ```
   Or point `KAFKA_BROKERS`, `KAFKA_SECURITY_PROTOCOL`, `KAFKA_SASL_USERNAME`, and `KAFKA_SASL_PASSWORD` in `.env` to your managed/Condense Kafka cluster.
2. Follow [condense/README.md](condense/README.md) to configure your Condense Input Connector, Data/Alert Utility (or Custom Transform), and Output Connector.
3. Set `TELEMETRY_MODE=kafka-condense` and `SIMULATOR_MODE=kafka` in `.env`.
4. Start the components:
   ```powershell
   npm run dev:backend
   npm run dev:frontend
   npm run dev:simulator:kafka
   # Optional if testing Custom Transform locally without Condense cloud:
   npm run dev:transform
   ```

---

## Testing & Verification

Run all test suites and TypeScript/Vite builds across workspaces:
```powershell
npm run test
npm run build
```

---

## Documentation Index

- [Architecture & Data Flow](docs/architecture.md)
- [Environment Variables Reference](docs/environment.md)
- [Zeliot Condense Configuration Guide](condense/README.md)
- [Apache Kafka Setup & Security Guide](docs/kafka-setup.md)
- [Backend REST & Socket.IO API Reference](docs/api-reference.md)
- [Production Deployment Guide](docs/deployment.md)
