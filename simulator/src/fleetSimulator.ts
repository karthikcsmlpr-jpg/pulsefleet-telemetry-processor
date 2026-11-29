export type AnomalyScenario =
  | 'NONE'
  | 'ENGINE_OVERHEAT'
  | 'LOW_BATTERY'
  | 'LOW_FUEL'
  | 'ABNORMAL_TIRE_PRESSURE'
  | 'GPS_DISCONNECTED'
  | 'VEHICLE_OFFLINE'
  | 'OVERSPEEDING';

export type MissionStatus = 'IDLE' | 'EN_ROUTE' | 'ON_SCENE' | 'TRANSPORTING' | 'RETURNING' | 'OFFLINE';

export interface TelemetryEvent {
  vehicleId: string;
  registrationNumber: string;
  latitude: number;
  longitude: number;
  speed: number;
  engineTemperature: number;
  batteryVoltage: number;
  fuelLevel: number;
  tirePressure: number;
  tirePressures: {
    frontLeft: number;
    frontRight: number;
    rearLeft: number;
    rearRight: number;
  };
  heartbeatStatus: 'HEALTHY' | 'DEGRADED' | 'LOST';
  gpsStatus: 'CONNECTED' | 'WEAK' | 'DISCONNECTED';
  missionStatus: MissionStatus;
  timestamp: string;
}

export interface SimulatedVehicleState {
  vehicleId: string;
  registrationNumber: string;
  latitude: number;
  longitude: number;
  headingRad: number;
  speed: number;
  engineTemperature: number;
  batteryVoltage: number;
  fuelLevel: number;
  tirePressures: {
    frontLeft: number;
    frontRight: number;
    rearLeft: number;
    rearRight: number;
  };
  missionStatus: MissionStatus;
  activeScenario: AnomalyScenario;
  scenarioTicksRemaining: number;
}

const INITIAL_FLEET: Array<{
  vehicleId: string;
  registrationNumber: string;
  lat: number;
  lng: number;
  missionStatus: MissionStatus;
}> = [
  { vehicleId: 'AMB-101', registrationNumber: 'KA-01-EM-1001', lat: 12.9352, lng: 77.6245, missionStatus: 'EN_ROUTE' },
  { vehicleId: 'AMB-102', registrationNumber: 'KA-01-EM-1002', lat: 12.9784, lng: 77.6408, missionStatus: 'TRANSPORTING' },
  { vehicleId: 'AMB-103', registrationNumber: 'KA-01-EM-1003', lat: 12.9698, lng: 77.7499, missionStatus: 'IDLE' },
  { vehicleId: 'AMB-104', registrationNumber: 'KA-01-EM-1004', lat: 12.925, lng: 77.5938, missionStatus: 'ON_SCENE' },
  { vehicleId: 'AMB-105', registrationNumber: 'KA-01-EM-1005', lat: 13.0358, lng: 77.597, missionStatus: 'RETURNING' },
  { vehicleId: 'AMB-106', registrationNumber: 'KA-01-EM-1006', lat: 12.8452, lng: 77.6602, missionStatus: 'EN_ROUTE' },
  { vehicleId: 'AMB-107', registrationNumber: 'KA-01-EM-1007', lat: 13.0068, lng: 77.5692, missionStatus: 'IDLE' },
  { vehicleId: 'AMB-108', registrationNumber: 'KA-01-EM-1008', lat: 13.1007, lng: 77.5963, missionStatus: 'IDLE' },
  { vehicleId: 'AMB-109', registrationNumber: 'KA-01-EM-1009', lat: 12.9255, lng: 77.5468, missionStatus: 'TRANSPORTING' },
  { vehicleId: 'AMB-110', registrationNumber: 'KA-01-EM-1010', lat: 12.9591, lng: 77.6974, missionStatus: 'IDLE' },
  { vehicleId: 'AMB-111', registrationNumber: 'KA-01-EM-1011', lat: 12.9756, lng: 77.6066, missionStatus: 'EN_ROUTE' },
  { vehicleId: 'AMB-112', registrationNumber: 'KA-01-EM-1012', lat: 12.9982, lng: 77.553, missionStatus: 'RETURNING' },
];

export const ALL_ANOMALY_SCENARIOS: AnomalyScenario[] = [
  'ENGINE_OVERHEAT',
  'LOW_BATTERY',
  'LOW_FUEL',
  'ABNORMAL_TIRE_PRESSURE',
  'GPS_DISCONNECTED',
  'VEHICLE_OFFLINE',
  'OVERSPEEDING',
];

const MISSION_CYCLE: MissionStatus[] = ['IDLE', 'EN_ROUTE', 'ON_SCENE', 'TRANSPORTING', 'RETURNING'];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(v * factor) / factor;
}

export class FleetSimulator {
  private readonly vehicles: SimulatedVehicleState[] = [];
  private readonly anomalyProbability: number;
  private readonly rng: () => number;
  private tickCount = 0;

  constructor(options?: { vehicleCount?: number; anomalyProbability?: number; rng?: () => number }) {
    const count = Math.max(10, options?.vehicleCount ?? 12);
    this.anomalyProbability = options?.anomalyProbability ?? 0.12;
    this.rng = options?.rng ?? Math.random;

    for (let i = 0; i < count; i++) {
      const template = INITIAL_FLEET[i % INITIAL_FLEET.length];
      const num = 101 + i;
      this.vehicles.push({
        vehicleId: i < INITIAL_FLEET.length ? template.vehicleId : `AMB-${num}`,
        registrationNumber: i < INITIAL_FLEET.length ? template.registrationNumber : `KA-01-EM-${1000 + num}`,
        latitude: template.lat + (i >= INITIAL_FLEET.length ? (i % 5) * 0.01 : 0),
        longitude: template.lng + (i >= INITIAL_FLEET.length ? (i % 4) * 0.01 : 0),
        headingRad: (i * 0.7) % (Math.PI * 2),
        speed: template.missionStatus === 'IDLE' || template.missionStatus === 'ON_SCENE' ? 0 : 52,
        engineTemperature: 85 + (i % 5),
        batteryVoltage: 13.7,
        fuelLevel: 68 + (i % 25),
        tirePressures: { frontLeft: 34.5, frontRight: 34.6, rearLeft: 34.4, rearRight: 34.5 },
        missionStatus: template.missionStatus,
        activeScenario: 'NONE',
        scenarioTicksRemaining: 0,
      });
    }
  }

  public getVehicles(): ReadonlyArray<SimulatedVehicleState> {
    return this.vehicles;
  }

  public injectScenario(vehicleId: string, scenario: AnomalyScenario, durationTicks = 12): boolean {
    const target = this.vehicles.find((v) => v.vehicleId === vehicleId);
    if (!target) return false;
    target.activeScenario = scenario;
    target.scenarioTicksRemaining = durationTicks;
    return true;
  }

  /**
   * Advances simulation by one tick and returns telemetry events to publish.
   * Vehicles currently simulating VEHICLE_OFFLINE omit emitting events so the
   * backend watchdog detects silence and triggers an offline alert.
   */
  public step(now: Date = new Date()): TelemetryEvent[] {
    this.tickCount += 1;
    const events: TelemetryEvent[] = [];

    for (const v of this.vehicles) {
      // Periodically transition mission state gently
      if (this.tickCount % 20 === 0 && this.rng() < 0.25) {
        const idx = MISSION_CYCLE.indexOf(v.missionStatus);
        v.missionStatus = MISSION_CYCLE[(idx + 1) % MISSION_CYCLE.length];
      }

      // Trigger or decrement anomaly scenario
      if (v.activeScenario !== 'NONE') {
        v.scenarioTicksRemaining -= 1;
        if (v.scenarioTicksRemaining <= 0) {
          v.activeScenario = 'NONE';
          // Auto-refuel if recovering from LOW_FUEL
          if (v.fuelLevel < 25) v.fuelLevel = 82;
        }
      } else if (this.rng() < this.anomalyProbability / this.vehicles.length) {
        const chosen = ALL_ANOMALY_SCENARIOS[Math.floor(this.rng() * ALL_ANOMALY_SCENARIOS.length)];
        v.activeScenario = chosen;
        v.scenarioTicksRemaining = chosen === 'VEHICLE_OFFLINE' ? 14 : 10;
      }

      // VEHICLE_OFFLINE suppresses telemetry emission intentionally
      if (v.activeScenario === 'VEHICLE_OFFLINE') {
        continue;
      }

      // Compute realistic speed based on mission status
      let targetSpeed = 0;
      if (v.missionStatus === 'EN_ROUTE' || v.missionStatus === 'TRANSPORTING') {
        targetSpeed = 58 + (this.rng() - 0.4) * 20;
      } else if (v.missionStatus === 'RETURNING') {
        targetSpeed = 42 + (this.rng() - 0.5) * 14;
      } else if (v.missionStatus === 'ON_SCENE') {
        targetSpeed = this.rng() < 0.2 ? 5 : 0;
      }

      if (v.activeScenario === 'OVERSPEEDING') {
        targetSpeed = 122 + this.rng() * 14;
      }

      v.speed = round(clamp(v.speed * 0.45 + targetSpeed * 0.55, 0, 155), 1);

      // Move vehicle smoothly along road heading (approx 111km per deg)
      if (v.activeScenario !== 'GPS_DISCONNECTED' && v.speed > 1) {
        v.headingRad += (this.rng() - 0.5) * 0.28;
        const distKm = (v.speed / 3600) * 1.5;
        const deltaLat = (distKm / 111.0) * Math.cos(v.headingRad);
        const deltaLng = (distKm / (111.0 * Math.cos((v.latitude * Math.PI) / 180))) * Math.sin(v.headingRad);
        v.latitude = round(clamp(v.latitude + deltaLat, 12.78, 13.15), 6);
        v.longitude = round(clamp(v.longitude + deltaLng, 77.45, 77.82), 6);
      }

      // Engine temperature
      const nominalTemp = v.speed > 50 ? 90 : 84;
      const targetTemp =
        v.activeScenario === 'ENGINE_OVERHEAT' ? 111.5 + this.rng() * 4.5 : nominalTemp + (this.rng() - 0.5) * 3;
      v.engineTemperature = round(v.engineTemperature * 0.6 + targetTemp * 0.4, 1);

      // Battery voltage
      const targetBatt =
        v.activeScenario === 'LOW_BATTERY'
          ? 11.1 + this.rng() * 0.5
          : v.speed > 5
            ? 13.8 + (this.rng() - 0.5) * 0.3
            : 12.8 + (this.rng() - 0.5) * 0.2;
      v.batteryVoltage = round(v.batteryVoltage * 0.5 + targetBatt * 0.5, 2);

      // Fuel consumption (auto-refill when IDLE at station below 30% unless LOW_FUEL scenario active)
      if (v.activeScenario === 'LOW_FUEL') {
        v.fuelLevel = round(clamp(Math.min(v.fuelLevel, 14.5) - 0.4, 5, 18), 1);
      } else {
        const drain = v.speed > 0 ? 0.08 : 0.01;
        v.fuelLevel = round(clamp(v.fuelLevel - drain, 15, 100), 1);
        if (v.missionStatus === 'IDLE' && v.fuelLevel < 30) {
          v.fuelLevel = 92;
        }
      }

      // Tire pressures
      if (v.activeScenario === 'ABNORMAL_TIRE_PRESSURE') {
        v.tirePressures.frontLeft = round(21.8 + (this.rng() - 0.5) * 1.2, 1);
      } else {
        v.tirePressures.frontLeft = round(34.5 + (this.rng() - 0.5) * 0.4, 1);
        v.tirePressures.frontRight = round(34.6 + (this.rng() - 0.5) * 0.4, 1);
        v.tirePressures.rearLeft = round(34.4 + (this.rng() - 0.5) * 0.4, 1);
        v.tirePressures.rearRight = round(34.5 + (this.rng() - 0.5) * 0.4, 1);
      }

      const avgTire = round(
        (v.tirePressures.frontLeft +
          v.tirePressures.frontRight +
          v.tirePressures.rearLeft +
          v.tirePressures.rearRight) /
          4,
        1
      );

      const gpsStatus = v.activeScenario === 'GPS_DISCONNECTED' ? 'DISCONNECTED' : 'CONNECTED';
      const heartbeatStatus =
        v.activeScenario === 'ENGINE_OVERHEAT' || v.activeScenario === 'LOW_BATTERY' ? 'DEGRADED' : 'HEALTHY';

      events.push({
        vehicleId: v.vehicleId,
        registrationNumber: v.registrationNumber,
        latitude: v.latitude,
        longitude: v.longitude,
        speed: v.speed,
        engineTemperature: v.engineTemperature,
        batteryVoltage: v.batteryVoltage,
        fuelLevel: v.fuelLevel,
        tirePressure: avgTire,
        tirePressures: { ...v.tirePressures },
        heartbeatStatus,
        gpsStatus,
        missionStatus: v.missionStatus,
        timestamp: now.toISOString(),
      });
    }

    return events;
  }
}
