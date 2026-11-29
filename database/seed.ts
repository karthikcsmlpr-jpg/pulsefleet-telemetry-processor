/**
 * PulseFleet PostgreSQL Development Seed Script
 *
 * IMPORTANT: The user accounts seeded here are STRICTLY FOR LOCAL DEVELOPMENT
 * AND HACKATHON DEMO USE ONLY. Do not run this seed in production without
 * changing credentials or disabling dev-seed user creation.
 */
import path from 'node:path';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

// Load root .env whether invoked from workspace root or backend/
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env'), override: false });

const prisma = new PrismaClient();

const DEV_DEFAULT_PASSWORD = process.env.DEV_SEED_PASSWORD || 'PulseFleetDev!2026';

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEV_SEED !== 'true') {
    throw new Error('Refusing to seed development credentials in production without ALLOW_DEV_SEED=true.');
  }

  console.warn('====================================================================');
  console.warn('WARNING: Seeding NON-PRODUCTION development accounts for PulseFleet.');
  console.warn('====================================================================');

  const passwordHash = await bcrypt.hash(DEV_DEFAULT_PASSWORD, 10);

  const devUsers = [
    {
      email: 'admin@pulsefleet.dev',
      name: 'Command Administrator (Dev)',
      role: 'ADMIN' as const,
    },
    {
      email: 'dispatcher@pulsefleet.dev',
      name: 'Lead Emergency Dispatcher (Dev)',
      role: 'DISPATCHER' as const,
    },
    {
      email: 'maintenance@pulsefleet.dev',
      name: 'Fleet Maintenance Engineer (Dev)',
      role: 'MAINTENANCE' as const,
    },
  ];

  const usersByEmail: Record<string, { id: string; email: string }> = {};
  for (const user of devUsers) {
    const record = await prisma.user.upsert({
      where: { email: user.email },
      update: { name: user.name, role: user.role, isDevSeed: true },
      create: {
        email: user.email,
        name: user.name,
        role: user.role,
        passwordHash,
        isDevSeed: true,
      },
    });
    usersByEmail[user.email] = { id: record.id, email: record.email };
  }

  const fleetSeed = [
    {
      vehicleId: 'AMB-101',
      registrationNumber: 'KA-01-EM-1001',
      model: 'Force Traveller ALS Type-D',
      baseStation: 'Koramangala Trauma Hub',
      status: 'DISPATCHED' as const,
      currentMissionStatus: 'EN_ROUTE' as const,
      healthScore: 95,
      lastLatitude: 12.9352,
      lastLongitude: 77.6245,
      lastSpeed: 64,
    },
    {
      vehicleId: 'AMB-102',
      registrationNumber: 'KA-01-EM-1002',
      model: 'Mercedes Sprinter ICU',
      baseStation: 'Indiranagar Central Command',
      status: 'DISPATCHED' as const,
      currentMissionStatus: 'TRANSPORTING' as const,
      healthScore: 92,
      lastLatitude: 12.9784,
      lastLongitude: 77.6408,
      lastSpeed: 58,
    },
    {
      vehicleId: 'AMB-103',
      registrationNumber: 'KA-01-EM-1003',
      model: 'Force Traveller BLS Type-C',
      baseStation: 'Whitefield Emergency Bay',
      status: 'ACTIVE' as const,
      currentMissionStatus: 'IDLE' as const,
      healthScore: 98,
      lastLatitude: 12.9698,
      lastLongitude: 77.7499,
      lastSpeed: 0,
    },
    {
      vehicleId: 'AMB-104',
      registrationNumber: 'KA-01-EM-1004',
      model: 'Tata Winger Rapid Response',
      baseStation: 'Jayanagar Medical Post',
      status: 'DISPATCHED' as const,
      currentMissionStatus: 'ON_SCENE' as const,
      healthScore: 68,
      lastLatitude: 12.925,
      lastLongitude: 77.5938,
      lastSpeed: 4,
    },
    {
      vehicleId: 'AMB-105',
      registrationNumber: 'KA-01-EM-1005',
      model: 'Force Traveller ALS Type-D',
      baseStation: 'Hebbal North Command',
      status: 'ACTIVE' as const,
      currentMissionStatus: 'RETURNING' as const,
      healthScore: 89,
      lastLatitude: 13.0358,
      lastLongitude: 77.597,
      lastSpeed: 46,
    },
    {
      vehicleId: 'AMB-106',
      registrationNumber: 'KA-01-EM-1006',
      model: 'Mercedes Sprinter ICU',
      baseStation: 'Electronic City Station',
      status: 'DISPATCHED' as const,
      currentMissionStatus: 'EN_ROUTE' as const,
      healthScore: 76,
      lastLatitude: 12.8452,
      lastLongitude: 77.6602,
      lastSpeed: 82,
    },
    {
      vehicleId: 'AMB-107',
      registrationNumber: 'KA-01-EM-1007',
      model: 'Force Traveller BLS Type-C',
      baseStation: 'Malleshwaram West Hub',
      status: 'ACTIVE' as const,
      currentMissionStatus: 'IDLE' as const,
      healthScore: 97,
      lastLatitude: 13.0068,
      lastLongitude: 77.5692,
      lastSpeed: 0,
    },
    {
      vehicleId: 'AMB-108',
      registrationNumber: 'KA-01-EM-1008',
      model: 'Tata Winger Rapid Response',
      baseStation: 'Yelahanka Airfield Post',
      status: 'MAINTENANCE' as const,
      currentMissionStatus: 'IDLE' as const,
      healthScore: 54,
      lastLatitude: 13.1007,
      lastLongitude: 77.5963,
      lastSpeed: 0,
    },
    {
      vehicleId: 'AMB-109',
      registrationNumber: 'KA-01-EM-1009',
      model: 'Force Traveller ALS Type-D',
      baseStation: 'Banashankari South Hub',
      status: 'DISPATCHED' as const,
      currentMissionStatus: 'TRANSPORTING' as const,
      healthScore: 94,
      lastLatitude: 12.9255,
      lastLongitude: 77.5468,
      lastSpeed: 52,
    },
    {
      vehicleId: 'AMB-110',
      registrationNumber: 'KA-01-EM-1010',
      model: 'Mercedes Sprinter ICU',
      baseStation: 'Marathahalli Ring Post',
      status: 'ACTIVE' as const,
      currentMissionStatus: 'IDLE' as const,
      healthScore: 96,
      lastLatitude: 12.9591,
      lastLongitude: 77.6974,
      lastSpeed: 0,
    },
    {
      vehicleId: 'AMB-111',
      registrationNumber: 'KA-01-EM-1011',
      model: 'Force Traveller BLS Type-C',
      baseStation: 'MG Road Rapid Hub',
      status: 'DISPATCHED' as const,
      currentMissionStatus: 'EN_ROUTE' as const,
      healthScore: 91,
      lastLatitude: 12.9756,
      lastLongitude: 77.6066,
      lastSpeed: 68,
    },
    {
      vehicleId: 'AMB-112',
      registrationNumber: 'KA-01-EM-1012',
      model: 'Tata Winger Rapid Response',
      baseStation: 'Rajajinagar Emergency Bay',
      status: 'OFFLINE' as const,
      currentMissionStatus: 'OFFLINE' as const,
      healthScore: 42,
      lastLatitude: 12.9982,
      lastLongitude: 77.553,
      lastSpeed: 0,
    },
  ];

  const now = new Date();
  const ambulancesByVehicleId: Record<string, { id: string; vehicleId: string; registrationNumber: string }> = {};

  for (const unit of fleetSeed) {
    const heartbeat = unit.status === 'OFFLINE' ? new Date(now.getTime() - 120_000) : now;
    const amb = await prisma.ambulance.upsert({
      where: { vehicleId: unit.vehicleId },
      update: {
        registrationNumber: unit.registrationNumber,
        model: unit.model,
        baseStation: unit.baseStation,
        status: unit.status,
        currentMissionStatus: unit.currentMissionStatus,
        healthScore: unit.healthScore,
        lastLatitude: unit.lastLatitude,
        lastLongitude: unit.lastLongitude,
        lastSpeed: unit.lastSpeed,
        lastHeartbeatAt: heartbeat,
      },
      create: {
        ...unit,
        lastHeartbeatAt: heartbeat,
      },
    });
    ambulancesByVehicleId[unit.vehicleId] = {
      id: amb.id,
      vehicleId: amb.vehicleId,
      registrationNumber: amb.registrationNumber,
    };
  }

  // Seed baseline historical telemetry only if telemetry table is empty
  const existingTelemetryCount = await prisma.telemetry.count();
  if (existingTelemetryCount === 0) {
    const telemetryRows = [];
    for (const unit of fleetSeed) {
      for (let i = 9; i >= 0; i--) {
        const ts = new Date(now.getTime() - i * 30_000);
        const isHot = unit.vehicleId === 'AMB-104';
        const isLowFuel = unit.vehicleId === 'AMB-106';
        const isMaint = unit.vehicleId === 'AMB-108';
        const isOffline = unit.vehicleId === 'AMB-112';

        telemetryRows.push({
          ambulanceId: ambulancesByVehicleId[unit.vehicleId].id,
          vehicleId: unit.vehicleId,
          registrationNumber: unit.registrationNumber,
          latitude: unit.lastLatitude + (i - 5) * 0.0004,
          longitude: unit.lastLongitude + (i - 5) * 0.0003,
          speed: isOffline ? 0 : Math.max(0, unit.lastSpeed + ((i % 3) - 1) * 4),
          engineTemperature: isHot ? 110.4 - i * 0.3 : 86 + (i % 4) * 1.4,
          batteryVoltage: isMaint ? 11.7 : 13.7 + (i % 3) * 0.1,
          fuelLevel: isLowFuel ? 16.5 : 74 - i * 0.4,
          tirePressure: isMaint ? 25.2 : 34.5,
          tirePressures: {
            frontLeft: isMaint ? 25.2 : 34.5,
            frontRight: 34.6,
            rearLeft: 34.4,
            rearRight: 34.5,
          },
          heartbeatStatus: isOffline ? ('LOST' as const) : ('HEALTHY' as const),
          gpsStatus: isOffline ? ('DISCONNECTED' as const) : ('CONNECTED' as const),
          missionStatus: unit.currentMissionStatus,
          healthScore: unit.healthScore,
          sourcePipeline: 'seed-baseline',
          pipelineMetadata: { seeded: true },
          recordedAt: ts,
        });
      }
    }
    await prisma.telemetry.createMany({ data: telemetryRows });
  }

  // Seed sample alerts if none exist
  const existingAlertCount = await prisma.alert.count();
  if (existingAlertCount === 0) {
    await prisma.alert.createMany({
      data: [
        {
          ambulanceId: ambulancesByVehicleId['AMB-104'].id,
          vehicleId: 'AMB-104',
          alertType: 'ENGINE_OVERHEAT',
          severity: 'CRITICAL',
          title: 'Engine Overheating Detected',
          message: 'Engine coolant temperature reached 110.4°C (threshold: 108°C).',
          metricName: 'engineTemperature',
          metricValue: 110.4,
          thresholdValue: 108,
          status: 'ACTIVE',
          dedupeKey: 'AMB-104:ENGINE_OVERHEAT',
          source: 'ALERT_ENGINE',
          occurrenceCount: 3,
          firstTriggeredAt: new Date(now.getTime() - 180_000),
          lastTriggeredAt: new Date(now.getTime() - 20_000),
        },
        {
          ambulanceId: ambulancesByVehicleId['AMB-106'].id,
          vehicleId: 'AMB-106',
          alertType: 'LOW_FUEL',
          severity: 'WARNING',
          title: 'Low Fuel Reserve',
          message: 'Fuel reserve dropped to 16.5% (warning threshold: 20%).',
          metricName: 'fuelLevel',
          metricValue: 16.5,
          thresholdValue: 20,
          status: 'ACKNOWLEDGED',
          dedupeKey: 'AMB-106:LOW_FUEL',
          source: 'ALERT_ENGINE',
          occurrenceCount: 2,
          firstTriggeredAt: new Date(now.getTime() - 600_000),
          lastTriggeredAt: new Date(now.getTime() - 120_000),
          acknowledgedAt: new Date(now.getTime() - 90_000),
          acknowledgedById: usersByEmail['dispatcher@pulsefleet.dev'].id,
          acknowledgedNote: 'Dispatched to refuel immediately after drop-off.',
        },
        {
          ambulanceId: ambulancesByVehicleId['AMB-112'].id,
          vehicleId: 'AMB-112',
          alertType: 'VEHICLE_OFFLINE',
          severity: 'CRITICAL',
          title: 'Vehicle Telemetry Offline',
          message: 'No telemetry received from AMB-112 for over 15 seconds.',
          metricName: 'heartbeatTimeoutSeconds',
          metricValue: 120,
          thresholdValue: 15,
          status: 'ACTIVE',
          dedupeKey: 'AMB-112:VEHICLE_OFFLINE',
          source: 'ALERT_ENGINE',
          occurrenceCount: 1,
          firstTriggeredAt: new Date(now.getTime() - 105_000),
          lastTriggeredAt: new Date(now.getTime() - 105_000),
        },
        {
          ambulanceId: ambulancesByVehicleId['AMB-101'].id,
          vehicleId: 'AMB-101',
          alertType: 'LOW_BATTERY',
          severity: 'WARNING',
          title: 'Auxiliary Battery Voltage Low',
          message: 'Voltage dipped to 11.9V during auxiliary medical load check.',
          metricName: 'batteryVoltage',
          metricValue: 11.9,
          thresholdValue: 12.0,
          status: 'RESOLVED',
          dedupeKey: 'AMB-101:LOW_BATTERY',
          source: 'ALERT_ENGINE',
          occurrenceCount: 1,
          firstTriggeredAt: new Date(now.getTime() - 7200_000),
          lastTriggeredAt: new Date(now.getTime() - 7000_000),
          resolvedAt: new Date(now.getTime() - 6800_000),
        },
      ],
    });
  }

  // Seed maintenance records if empty
  const existingMaintCount = await prisma.maintenanceRecord.count();
  if (existingMaintCount === 0) {
    const maintCreator = usersByEmail['maintenance@pulsefleet.dev'].id;
    await prisma.maintenanceRecord.createMany({
      data: [
        {
          ambulanceId: ambulancesByVehicleId['AMB-108'].id,
          title: 'Alternator & Front-Left Tire Assembly Replacement',
          maintenanceType: 'CORRECTIVE',
          faultCode: 'DTC-P0562 / TPMS-FL-LOW',
          faultDescription: 'Voltage regulator drop below 11.8V under inverter load; slow bead leak on FL tire.',
          status: 'IN_PROGRESS',
          priority: 'HIGH',
          scheduledDate: new Date(now.getTime() - 86_400_000),
          odometerKm: 84210,
          technicianName: 'R. Karthik',
          costEstimate: 18500,
          notes: 'Parts issued from central bay; load-testing medical inverter post replacement.',
          createdById: maintCreator,
        },
        {
          ambulanceId: ambulancesByVehicleId['AMB-104'].id,
          title: 'Cooling System Pressure Test & Thermostat Inspection',
          maintenanceType: 'EMERGENCY_REPAIR',
          faultCode: 'DTC-P0128',
          faultDescription: 'Intermittent coolant temperature spikes above 108°C during heavy traffic.',
          status: 'SCHEDULED',
          priority: 'CRITICAL',
          scheduledDate: new Date(now.getTime() + 4 * 3600_000),
          odometerKm: 61940,
          technicianName: 'S. Nair',
          costEstimate: 9200,
          notes: 'Vehicle flagged for immediate bay intake once current mission completes.',
          createdById: maintCreator,
        },
        {
          ambulanceId: ambulancesByVehicleId['AMB-103'].id,
          title: '10,000 km ALS Oxygen Manifold & Brake Inspection',
          maintenanceType: 'PREVENTIVE',
          faultCode: null,
          faultDescription: 'Routine scheduled safety & oxygen line pressure certification.',
          status: 'SCHEDULED',
          priority: 'MEDIUM',
          scheduledDate: new Date(now.getTime() + 3 * 86_400_000),
          odometerKm: 50120,
          technicianName: 'A. Menon',
          costEstimate: 6500,
          createdById: maintCreator,
        },
        {
          ambulanceId: ambulancesByVehicleId['AMB-112'].id,
          title: 'Telematics Modem & GPS Antenna Diagnostics',
          maintenanceType: 'CORRECTIVE',
          faultCode: 'TEL-MODEM-04',
          faultDescription: 'SIM failover failure causing heartbeat loss in basement parking.',
          status: 'OVERDUE',
          priority: 'HIGH',
          scheduledDate: new Date(now.getTime() - 2 * 86_400_000),
          odometerKm: 73100,
          technicianName: 'R. Karthik',
          costEstimate: 7400,
          createdById: maintCreator,
        },
        {
          ambulanceId: ambulancesByVehicleId['AMB-101'].id,
          title: 'Quarterly Battery Load & Defibrillator Inverter Check',
          maintenanceType: 'INSPECTION',
          faultCode: null,
          faultDescription: 'Verified dual-battery isolator and medical power bus stability.',
          status: 'COMPLETED',
          priority: 'LOW',
          scheduledDate: new Date(now.getTime() - 7 * 86_400_000),
          completedDate: new Date(now.getTime() - 7 * 86_400_000 + 7200_000),
          odometerKm: 42300,
          technicianName: 'A. Menon',
          costEstimate: 3200,
          notes: 'Passed all load thresholds.',
          createdById: maintCreator,
        },
      ],
    });
  }

  // Seed missions if empty
  const existingMissionCount = await prisma.mission.count();
  if (existingMissionCount === 0) {
    await prisma.mission.createMany({
      data: [
        {
          ambulanceId: ambulancesByVehicleId['AMB-101'].id,
          missionCode: 'MSN-2026-1001',
          incidentType: 'Cardiac Emergency',
          priority: 'P1_CRITICAL',
          status: 'EN_ROUTE',
          originAddress: 'HSR Layout Sector 2, Bengaluru',
          destinationHospital: 'Manipal Hospital Old Airport Road',
          originLat: 12.9121,
          originLng: 77.6446,
          destLat: 12.9592,
          destLng: 77.648,
          dispatchedAt: new Date(now.getTime() - 480_000),
        },
        {
          ambulanceId: ambulancesByVehicleId['AMB-102'].id,
          missionCode: 'MSN-2026-1002',
          incidentType: 'Road Traffic Trauma',
          priority: 'P1_CRITICAL',
          status: 'TRANSPORTING',
          originAddress: 'Outer Ring Road Marathahalli Flyover',
          destinationHospital: 'Sakra World Hospital',
          originLat: 12.9569,
          originLng: 77.7011,
          destLat: 12.9279,
          destLng: 77.6845,
          dispatchedAt: new Date(now.getTime() - 960_000),
        },
        {
          ambulanceId: ambulancesByVehicleId['AMB-104'].id,
          missionCode: 'MSN-2026-1003',
          incidentType: 'Respiratory Distress',
          priority: 'P2_URGENT',
          status: 'ON_SCENE',
          originAddress: 'Jayanagar 4th Block Complex',
          destinationHospital: 'Apollo Specialty Hospital Jayanagar',
          originLat: 12.925,
          originLng: 77.5938,
          destLat: 12.9316,
          destLng: 77.5931,
          dispatchedAt: new Date(now.getTime() - 620_000),
        },
        {
          ambulanceId: ambulancesByVehicleId['AMB-106'].id,
          missionCode: 'MSN-2026-1004',
          incidentType: 'Stroke Transfer',
          priority: 'P1_CRITICAL',
          status: 'EN_ROUTE',
          originAddress: 'Electronic City Phase 1',
          destinationHospital: 'Narayana Health City',
          originLat: 12.8452,
          originLng: 77.6602,
          destLat: 12.8058,
          destLng: 77.6945,
          dispatchedAt: new Date(now.getTime() - 340_000),
        },
        {
          ambulanceId: ambulancesByVehicleId['AMB-109'].id,
          missionCode: 'MSN-2026-1005',
          incidentType: 'Pediatric Seizure',
          priority: 'P1_CRITICAL',
          status: 'TRANSPORTING',
          originAddress: 'Banashankari 2nd Stage',
          destinationHospital: 'Rainbow Children Hospital Bannerghatta',
          originLat: 12.9255,
          originLng: 77.5468,
          destLat: 12.8933,
          destLng: 77.5993,
          dispatchedAt: new Date(now.getTime() - 780_000),
        },
        {
          ambulanceId: ambulancesByVehicleId['AMB-111'].id,
          missionCode: 'MSN-2026-1006',
          incidentType: 'Industrial Burn Injury',
          priority: 'P2_URGENT',
          status: 'EN_ROUTE',
          originAddress: 'MG Road Commercial Zone',
          destinationHospital: 'St. Johns Medical College Hospital',
          originLat: 12.9756,
          originLng: 77.6066,
          destLat: 12.9293,
          destLng: 77.6213,
          dispatchedAt: new Date(now.getTime() - 250_000),
        },
      ],
    });
  }

  console.log('Seeded PulseFleet database successfully:');
  console.log('  - Ambulances:', Object.keys(ambulancesByVehicleId).length);
  console.log('  - Non-production dev users:', devUsers.map((u) => `${u.email} (${u.role})`).join(', '));
  console.log('  - Dev password: value from DEV_SEED_PASSWORD env var (or default dev seed password in database/seed.ts)');
}

main()
  .catch((err) => {
    console.error('Database seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
