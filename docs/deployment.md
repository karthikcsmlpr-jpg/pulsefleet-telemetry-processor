# Production Deployment Guide

## 1. Pre-Deployment Security Checklist
- Set `NODE_ENV=production`
- Set `TELEMETRY_MODE=kafka-condense` (disables local simulation HTTP endpoint)
- Generate a unique `JWT_SECRET` (minimum 64 hex characters)
- Configure `DATABASE_URL` with SSL (`?sslmode=require`) if hosting PostgreSQL remotely
- Configure `KAFKA_SECURITY_PROTOCOL=SASL_SSL` (or `SSL`) with real credentials stored in your secret manager
- Do **not** run `prisma:seed` in production (`ALLOW_DEV_SEED` defaults to disabled)

## 2. Build All Workspaces
```powershell
npm ci
npm run prisma:generate
npm run prisma:deploy
npm run build
```

## 3. Running Compiled Services
- **Backend API:** `node backend/dist/server.js` (expose behind TLS reverse proxy such as Nginx, Caddy, or AWS ALB supporting WebSocket upgrades for `/socket.io`)
- **Frontend Static Bundle:** Serve `frontend/dist/` via CDN, Nginx, or object storage with SPA fallback to `index.html`
- **Condense Custom Transform (if deployed via Condense GitOps):** Push `condense/custom-transform/` to your Git repository linked in Zeliot Condense IDE, configure environment variables in Condense, build, and deploy onto the pipeline canvas
- **Telemetry Producer:** Connect ambulance OBD/GPS edge gateways (or simulator for load testing) to `KAFKA_INPUT_TOPIC`

## 4. Health & Readiness Probe
Configure load balancer health checks against `GET /api/system/health`:
- Returns HTTP `200` when PostgreSQL is reachable (`503` if PostgreSQL connection fails)
- Reports `status: "degraded"` if `TELEMETRY_MODE=kafka-condense` and Kafka consumer is disconnected
