import type { Prisma, PrismaClient } from '@prisma/client';
import type { RealtimeEmitter } from '../realtime/socket.js';
import { telemetryPayloadSchema, type ValidatedTelemetryInput } from '../validators/schemas.js';
import { AlertEngineService, computeVehicleHealthScore } from './alertEngine.js';

export interface IngestionStatsSnapshot {
  totalEventsIngested: number;
  validationFailures: number;
  deduplicatedAlertsCount: number;
  lastTelemetryAt: string | null;
  lastSourcePipeline: string | null;
  eventsLastMinute: number;
}

export class TelemetryIngestionService {
  private readonly prisma: PrismaClient;
  private readonly alertEngine: AlertEngineService;
  private readonly emitter: RealtimeEmitter;

  private totalEventsIngested = 0;
  private validationFailures = 0;
  private deduplicatedAlertsCount = 0;
  private lastTelemetryAt: string | null = null;
  private lastSourcePipeline: string | null = null;
  private recentTimestamps: number[] = [];

  constructor(prisma: PrismaClient, alertEngine: AlertEngineService, emitter: RealtimeEmitter) {
    this.prisma = prisma;
    this.alertEngine = alertEngine;
    this.emitter = emitter;
  }

  public recordValidationFailure(): void {
    this.validationFailures += 1;
  }

  public getStats(): IngestionStatsSnapshot {
    const cutoff = Date.now() - 60_000;
    this.recentTimestamps = this.recentTimestamps.filter((ts) => ts >= cutoff);

    return {
      totalEventsIngested: this.totalEventsIngested,
      validationFailures: this.validationFailures,
      deduplicatedAlertsCount: this.deduplicatedAlertsCount,
      lastTelemetryAt: this.lastTelemetryAt,
      lastSourcePipeline: this.lastSourcePipeline,
      eventsLastMinute: this.recentTimestamps.length,
    };
  }

  public async ingestTelemetry(rawPayload: unknown, sourcePipeline: string) {
    const parsed = telemetryPayloadSchema.safeParse(rawPayload);
    if (!parsed.success) {
      this.validationFailures += 1;
      throw parsed.error;
    }

    const payload: ValidatedTelemetryInput = parsed.data;
    const recordedAt = new Date(payload.recordedAt ?? payload.timestamp ?? new Date().toISOString());
    const healthScore =
      typeof payload.healthScore === 'number'
        ? payload.healthScore
        : computeVehicleHealthScore(payload, this.alertEngine.thresholds);

    const ambulanceStatus =
      payload.missionStatus === 'OFFLINE' || payload.heartbeatStatus === 'LOST'
        ? 'OFFLINE'
        : payload.missionStatus === 'IDLE'
          ? 'ACTIVE'
          : 'DISPATCHED';

    // Ensure ambulance exists (preserves MAINTENANCE status if explicitly under repair)
    const existingAmb = await this.prisma.ambulance.findUnique({
      where: { vehicleId: payload.vehicleId },
    });

    const ambulance = existingAmb
      ? await this.prisma.ambulance.update({
          where: { id: existingAmb.id },
          data: {
            registrationNumber: payload.registrationNumber,
            status: existingAmb.status === 'MAINTENANCE' ? 'MAINTENANCE' : ambulanceStatus,
            currentMissionStatus: payload.missionStatus,
            healthScore,
            lastLatitude: payload.latitude,
            lastLongitude: payload.longitude,
            lastSpeed: payload.speed,
            lastHeartbeatAt: recordedAt,
          },
        })
      : await this.prisma.ambulance.create({
          data: {
            vehicleId: payload.vehicleId,
            registrationNumber: payload.registrationNumber,
            model: 'Fleet Telemetry Unit',
            baseStation: 'Auto-Registered Stream Unit',
            status: ambulanceStatus,
            currentMissionStatus: payload.missionStatus,
            healthScore,
            lastLatitude: payload.latitude,
            lastLongitude: payload.longitude,
            lastSpeed: payload.speed,
            lastHeartbeatAt: recordedAt,
          },
        });

    const telemetryRecord = await this.prisma.telemetry.create({
      data: {
        ambulanceId: ambulance.id,
        vehicleId: payload.vehicleId,
        registrationNumber: payload.registrationNumber,
        latitude: payload.latitude,
        longitude: payload.longitude,
        speed: payload.speed,
        engineTemperature: payload.engineTemperature,
        batteryVoltage: payload.batteryVoltage,
        fuelLevel: payload.fuelLevel,
        tirePressure: payload.tirePressure,
        tirePressures: (payload.tirePressures ?? undefined) as Prisma.InputJsonValue | undefined,
        heartbeatStatus: payload.heartbeatStatus,
        gpsStatus: payload.gpsStatus,
        missionStatus: payload.missionStatus,
        healthScore,
        sourcePipeline,
        pipelineMetadata: (payload.pipelineMetadata ?? undefined) as Prisma.InputJsonValue | undefined,
        recordedAt,
      },
    });

    const alertSummary = await this.alertEngine.processTelemetryAlerts(
      this.prisma,
      ambulance.id,
      payload,
      this.emitter
    );

    this.totalEventsIngested += 1;
    this.deduplicatedAlertsCount += alertSummary.deduplicated;
    this.lastTelemetryAt = telemetryRecord.ingestedAt.toISOString();
    this.lastSourcePipeline = sourcePipeline;
    this.recentTimestamps.push(Date.now());

    this.emitter.emitTelemetryUpdate({
      ...telemetryRecord,
      ambulanceStatus: ambulance.status,
      baseStation: ambulance.baseStation,
      model: ambulance.model,
    });

    return {
      telemetry: telemetryRecord,
      ambulance,
      alertSummary,
    };
  }
}
