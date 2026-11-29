export interface AlertThresholds {
  engineTempWarningC: number;
  engineTempCriticalC: number;
  engineTempHysteresisC: number;
  batteryWarningV: number;
  batteryCriticalV: number;
  batteryHysteresisV: number;
  fuelWarningPct: number;
  fuelCriticalPct: number;
  fuelHysteresisPct: number;
  tireMinWarningPsi: number;
  tireMinCriticalPsi: number;
  tireMaxWarningPsi: number;
  tireMaxCriticalPsi: number;
  tireHysteresisPsi: number;
  overspeedWarningKmh: number;
  overspeedCriticalKmh: number;
  overspeedHysteresisKmh: number;
  offlineTimeoutSeconds: number;
  watchdogIntervalMs: number;
}

export function loadAlertThresholds(): AlertThresholds {
  return {
    engineTempWarningC: Number(process.env.ALERT_ENGINE_TEMP_WARNING_C ?? 98),
    engineTempCriticalC: Number(process.env.ALERT_ENGINE_TEMP_CRITICAL_C ?? 108),
    engineTempHysteresisC: Number(process.env.ALERT_ENGINE_TEMP_HYSTERESIS_C ?? 3),
    batteryWarningV: Number(process.env.ALERT_BATTERY_WARNING_V ?? 12.0),
    batteryCriticalV: Number(process.env.ALERT_BATTERY_CRITICAL_V ?? 11.3),
    batteryHysteresisV: Number(process.env.ALERT_BATTERY_HYSTERESIS_V ?? 0.3),
    fuelWarningPct: Number(process.env.ALERT_FUEL_WARNING_PCT ?? 20),
    fuelCriticalPct: Number(process.env.ALERT_FUEL_CRITICAL_PCT ?? 10),
    fuelHysteresisPct: Number(process.env.ALERT_FUEL_HYSTERESIS_PCT ?? 3),
    tireMinWarningPsi: Number(process.env.ALERT_TIRE_MIN_WARNING_PSI ?? 28),
    tireMinCriticalPsi: Number(process.env.ALERT_TIRE_MIN_CRITICAL_PSI ?? 24),
    tireMaxWarningPsi: Number(process.env.ALERT_TIRE_MAX_WARNING_PSI ?? 42),
    tireMaxCriticalPsi: Number(process.env.ALERT_TIRE_MAX_CRITICAL_PSI ?? 46),
    tireHysteresisPsi: Number(process.env.ALERT_TIRE_HYSTERESIS_PSI ?? 1.5),
    overspeedWarningKmh: Number(process.env.ALERT_OVERSPEED_WARNING_KMH ?? 95),
    overspeedCriticalKmh: Number(process.env.ALERT_OVERSPEED_CRITICAL_KMH ?? 115),
    overspeedHysteresisKmh: Number(process.env.ALERT_OVERSPEED_HYSTERESIS_KMH ?? 5),
    offlineTimeoutSeconds: Number(process.env.ALERT_OFFLINE_TIMEOUT_SECONDS ?? 15),
    watchdogIntervalMs: Number(process.env.ALERT_WATCHDOG_INTERVAL_MS ?? 5000),
  };
}
