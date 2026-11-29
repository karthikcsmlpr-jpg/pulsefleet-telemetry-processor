import { describe, expect, it } from 'vitest';
import { ALL_ANOMALY_SCENARIOS, FleetSimulator } from '../src/fleetSimulator.js';

describe('FleetSimulator', () => {
  it('initializes at least 10 ambulances with complete realistic fields', () => {
    const sim = new FleetSimulator({ vehicleCount: 12, anomalyProbability: 0 });
    expect(sim.getVehicles().length).toBe(12);

    const events = sim.step();
    expect(events.length).toBe(12);
    const sample = events[0];
    expect(sample.vehicleId).toBe('AMB-101');
    expect(sample.registrationNumber).toMatch(/^KA-01-EM-/);
    expect(sample.tirePressures).toBeDefined();
    expect(Date.parse(sample.timestamp)).not.toBeNaN();
  });

  it('can inject and reproduce all 7 abnormal telemetry scenarios', () => {
    const sim = new FleetSimulator({ vehicleCount: 12, anomalyProbability: 0 });

    for (const scenario of ALL_ANOMALY_SCENARIOS) {
      sim.injectScenario('AMB-101', scenario, 4);
      let sawExpected = false;

      for (let i = 0; i < 4; i++) {
        const events = sim.step();
        const amb = events.find((e) => e.vehicleId === 'AMB-101');
        if (scenario === 'VEHICLE_OFFLINE') {
          if (!amb) sawExpected = true;
        } else if (amb) {
          if (scenario === 'ENGINE_OVERHEAT' && amb.engineTemperature > 105) sawExpected = true;
          if (scenario === 'LOW_BATTERY' && amb.batteryVoltage < 12.0) sawExpected = true;
          if (scenario === 'LOW_FUEL' && amb.fuelLevel < 20) sawExpected = true;
          if (scenario === 'ABNORMAL_TIRE_PRESSURE' && amb.tirePressures.frontLeft < 26) sawExpected = true;
          if (scenario === 'GPS_DISCONNECTED' && amb.gpsStatus === 'DISCONNECTED') sawExpected = true;
          if (scenario === 'OVERSPEEDING' && amb.speed > 110) sawExpected = true;
        }
      }

      expect(sawExpected).toBe(true);
    }
  });
});
