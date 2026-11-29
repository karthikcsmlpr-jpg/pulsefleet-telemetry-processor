import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const registerSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().min(2).max(100),
});

export const createAmbulanceSchema = z.object({
  vehicleId: z.string().min(2).max(32).regex(/^[A-Za-z0-9_-]+$/),
  registrationNumber: z.string().min(3).max(32),
  model: z.string().min(2).max(100),
  baseStation: z.string().min(2).max(120),
  status: z.enum(['ACTIVE', 'DISPATCHED', 'MAINTENANCE', 'OFFLINE']).optional(),
  currentMissionStatus: z
    .enum(['IDLE', 'EN_ROUTE', 'ON_SCENE', 'TRANSPORTING', 'RETURNING', 'OFFLINE'])
    .optional(),
  lastLatitude: z.number().min(-90).max(90).optional(),
  lastLongitude: z.number().min(-180).max(180).optional(),
});

export const updateAmbulanceSchema = z.object({
  registrationNumber: z.string().min(3).max(32).optional(),
  model: z.string().min(2).max(100).optional(),
  baseStation: z.string().min(2).max(120).optional(),
  status: z.enum(['ACTIVE', 'DISPATCHED', 'MAINTENANCE', 'OFFLINE']).optional(),
  currentMissionStatus: z
    .enum(['IDLE', 'EN_ROUTE', 'ON_SCENE', 'TRANSPORTING', 'RETURNING', 'OFFLINE'])
    .optional(),
});

export const tirePressuresSchema = z.object({
  frontLeft: z.number().min(0).max(120),
  frontRight: z.number().min(0).max(120),
  rearLeft: z.number().min(0).max(120),
  rearRight: z.number().min(0).max(120),
});

export const detectedAnomalySchema = z.object({
  alertType: z.enum([
    'ENGINE_OVERHEAT',
    'LOW_BATTERY',
    'LOW_FUEL',
    'ABNORMAL_TIRE_PRESSURE',
    'GPS_DISCONNECTED',
    'VEHICLE_OFFLINE',
    'OVERSPEEDING',
    'CONDENSE_ANOMALY',
  ]),
  severity: z.enum(['CRITICAL', 'WARNING', 'INFO']),
  metricName: z.string().min(1),
  metricValue: z.number().optional(),
  thresholdValue: z.number().optional(),
  message: z.string().min(1),
});

export const telemetryPayloadSchema = z
  .object({
    vehicleId: z.string().min(2).max(32),
    registrationNumber: z.string().min(2).max(32),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    speed: z.number().min(0).max(240),
    engineTemperature: z.number().min(-40).max(200),
    batteryVoltage: z.number().min(0).max(36),
    fuelLevel: z.number().min(0).max(100),
    tirePressure: z.number().min(0).max(120),
    tirePressures: tirePressuresSchema.optional(),
    heartbeatStatus: z.enum(['HEALTHY', 'DEGRADED', 'LOST']),
    gpsStatus: z.enum(['CONNECTED', 'WEAK', 'DISCONNECTED']),
    missionStatus: z.enum(['IDLE', 'EN_ROUTE', 'ON_SCENE', 'TRANSPORTING', 'RETURNING', 'OFFLINE']),
    healthScore: z.number().min(0).max(100).optional(),
    detectedAnomalies: z.array(detectedAnomalySchema).optional(),
    timestamp: z.string().optional(),
    recordedAt: z.string().optional(),
    pipelineMetadata: z.record(z.unknown()).optional(),
  })
  .refine((val) => {
    const rawTs = val.recordedAt ?? val.timestamp;
    if (!rawTs) return true;
    return !Number.isNaN(Date.parse(rawTs));
  }, 'recordedAt/timestamp must be a valid ISO date string');

export type ValidatedTelemetryInput = z.infer<typeof telemetryPayloadSchema>;

export const acknowledgeAlertSchema = z.object({
  note: z.string().max(500).optional(),
});

export const createMaintenanceSchema = z.object({
  ambulanceId: z.string().uuid().optional(),
  vehicleId: z.string().min(2).max(32).optional(),
  title: z.string().min(3).max(160),
  maintenanceType: z.enum(['PREVENTIVE', 'CORRECTIVE', 'EMERGENCY_REPAIR', 'INSPECTION']),
  faultCode: z.string().max(64).optional().nullable(),
  faultDescription: z.string().max(1000).optional().nullable(),
  status: z.enum(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  scheduledDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid scheduledDate'),
  odometerKm: z.number().int().nonnegative().optional().nullable(),
  technicianName: z.string().max(120).optional().nullable(),
  costEstimate: z.number().nonnegative().optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
});

export const updateMaintenanceSchema = z.object({
  status: z.enum(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  faultCode: z.string().max(64).optional().nullable(),
  faultDescription: z.string().max(1000).optional().nullable(),
  technicianName: z.string().max(120).optional().nullable(),
  completedDate: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid completedDate')
    .optional()
    .nullable(),
  notes: z.string().max(1000).optional().nullable(),
});

export const createMissionSchema = z.object({
  ambulanceId: z.string().uuid().optional(),
  vehicleId: z.string().min(2).max(32).optional(),
  incidentType: z.string().min(2).max(120),
  priority: z.enum(['P1_CRITICAL', 'P2_URGENT', 'P3_ROUTINE']).default('P2_URGENT'),
  originAddress: z.string().min(2).max(200),
  destinationHospital: z.string().min(2).max(200),
  originLat: z.number().min(-90).max(90),
  originLng: z.number().min(-180).max(180),
  destLat: z.number().min(-90).max(90),
  destLng: z.number().min(-180).max(180),
  notes: z.string().max(500).optional(),
});
