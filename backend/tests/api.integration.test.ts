import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createPipelineAdapter } from '../src/integrations/condense/pipelineFactory.js';
import { NoopRealtimeEmitter } from '../src/realtime/socket.js';
import { AlertEngineService } from '../src/services/alertEngine.js';
import { TelemetryIngestionService } from '../src/services/telemetryIngestionService.js';
import { createInMemoryPrisma } from './helpers/mockPrisma.js';

function createTestServer(mode: 'local-simulation' | 'kafka-condense' = 'local-simulation') {
  const { prisma, stores } = createInMemoryPrisma();
  const emitter = new NoopRealtimeEmitter();
  const alertEngine = new AlertEngineService();
  const ingestionService = new TelemetryIngestionService(prisma, alertEngine, emitter);
  const pipelineAdapter = createPipelineAdapter(ingestionService, mode);

  const app = createApp({
    prisma,
    emitter,
    alertEngine,
    ingestionService,
    pipelineAdapter,
    startedAt: Date.now(),
  });

  return { app, prisma, stores };
}

describe('PulseFleet REST API Integration Tests', () => {
  it('enforces JWT authentication, supports ambulance CRUD, telemetry ingestion, alert ack, and maintenance', async () => {
    const { app } = createTestServer('local-simulation');

    // Public health endpoint succeeds
    const healthRes = await request(app).get('/api/system/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.telemetryMode).toBe('local-simulation');
    expect(healthRes.body.database.connected).toBe(true);

    // Protected route rejects unauthenticated calls
    const unauthRes = await request(app).get('/api/ambulances');
    expect(unauthRes.status).toBe(401);

    // Register & login
    const regRes = await request(app).post('/api/auth/register').send({
      email: 'operator@pulsefleet.dev',
      password: 'StrongTestPassword123',
      name: 'Test Operator',
    });
    expect(regRes.status).toBe(201);
    const token = regRes.body.token as string;

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('operator@pulsefleet.dev');

    // Ingest local simulation telemetry with critical engine temp
    const simRes = await request(app).post('/api/dev/simulation/telemetry').send({
      vehicleId: 'AMB-901',
      registrationNumber: 'KA-01-EM-9001',
      latitude: 12.95,
      longitude: 77.61,
      speed: 74,
      engineTemperature: 112,
      batteryVoltage: 13.4,
      fuelLevel: 68,
      tirePressure: 34,
      heartbeatStatus: 'HEALTHY',
      gpsStatus: 'CONNECTED',
      missionStatus: 'EN_ROUTE',
      timestamp: new Date().toISOString(),
    });
    expect(simRes.status).toBe(202);
    expect(simRes.body.vehicleId).toBe('AMB-901');
    expect(simRes.body.alertSummary.created).toBe(1);

    // Query ambulances & telemetry history
    const ambList = await request(app)
      .get('/api/ambulances')
      .set('Authorization', `Bearer ${token}`);
    expect(ambList.status).toBe(200);
    expect(ambList.body.ambulances).toHaveLength(1);

    const historyRes = await request(app)
      .get('/api/telemetry/history/AMB-901')
      .set('Authorization', `Bearer ${token}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.count).toBe(1);

    // Query active alerts and acknowledge it
    const activeAlerts = await request(app)
      .get('/api/alerts/active')
      .set('Authorization', `Bearer ${token}`);
    expect(activeAlerts.status).toBe(200);
    expect(activeAlerts.body.alerts).toHaveLength(1);
    const alertId = activeAlerts.body.alerts[0].id as string;

    const ackRes = await request(app)
      .post(`/api/alerts/${alertId}/acknowledge`)
      .set('Authorization', `Bearer ${token}`)
      .send({ note: 'Cooling fan check ordered' });
    expect(ackRes.status).toBe(200);
    expect(ackRes.body.alert.status).toBe('ACKNOWLEDGED');

    // Maintenance creation and completion
    const maintRes = await request(app)
      .post('/api/maintenance')
      .set('Authorization', `Bearer ${token}`)
      .send({
        vehicleId: 'AMB-901',
        title: 'Radiator Flush & Thermostat Swap',
        maintenanceType: 'EMERGENCY_REPAIR',
        faultCode: 'DTC-P0128',
        priority: 'CRITICAL',
        scheduledDate: new Date().toISOString(),
      });
    expect(maintRes.status).toBe(201);
    const maintId = maintRes.body.record.id as string;

    const completeRes = await request(app)
      .patch(`/api/maintenance/${maintId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'COMPLETED' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.record.status).toBe('COMPLETED');

    // Fleet stats check
    const statsRes = await request(app)
      .get('/api/stats/fleet')
      .set('Authorization', `Bearer ${token}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.totalAmbulances).toBe(1);
    expect(statsRes.body.criticalAlerts).toBe(1);
  });

  it('rejects local simulation endpoint when running in kafka-condense mode', async () => {
    const { app } = createTestServer('kafka-condense');
    const res = await request(app).post('/api/dev/simulation/telemetry').send({
      vehicleId: 'AMB-901',
      registrationNumber: 'KA-01-EM-9001',
      latitude: 12.95,
      longitude: 77.61,
      speed: 50,
      engineTemperature: 88,
      batteryVoltage: 13.6,
      fuelLevel: 70,
      tirePressure: 34,
      heartbeatStatus: 'HEALTHY',
      gpsStatus: 'CONNECTED',
      missionStatus: 'IDLE',
    });
    expect(res.status).toBe(403);
  });
});
