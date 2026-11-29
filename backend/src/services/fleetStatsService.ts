import type { PrismaClient } from '@prisma/client';

export interface FleetStatsSnapshot {
  totalAmbulances: number;
  activeVehicles: number;
  dispatchedVehicles: number;
  maintenanceVehicles: number;
  offlineVehicles: number;
  activeEmergencies: number;
  activeAlerts: number;
  criticalAlerts: number;
  warningAlerts: number;
  fleetHealthScore: number;
  missionBreakdown: Record<string, number>;
  timestamp: string;
}

export async function getFleetStats(prisma: PrismaClient): Promise<FleetStatsSnapshot> {
  const [ambulances, activeAlerts, activeMissions] = await Promise.all([
    prisma.ambulance.findMany({
      select: {
        status: true,
        currentMissionStatus: true,
        healthScore: true,
      },
    }),
    prisma.alert.findMany({
      where: { status: { in: ['ACTIVE', 'ACKNOWLEDGED'] } },
      select: { severity: true, status: true },
    }),
    prisma.mission.count({
      where: { status: { in: ['DISPATCHED', 'EN_ROUTE', 'ON_SCENE', 'TRANSPORTING'] } },
    }),
  ]);

  const totalAmbulances = ambulances.length;
  let activeVehicles = 0;
  let dispatchedVehicles = 0;
  let maintenanceVehicles = 0;
  let offlineVehicles = 0;
  let healthSum = 0;
  const missionBreakdown: Record<string, number> = {};

  for (const amb of ambulances) {
    healthSum += amb.healthScore;
    missionBreakdown[amb.currentMissionStatus] = (missionBreakdown[amb.currentMissionStatus] ?? 0) + 1;
    if (amb.status === 'OFFLINE') offlineVehicles += 1;
    else if (amb.status === 'MAINTENANCE') maintenanceVehicles += 1;
    else {
      activeVehicles += 1;
      if (amb.status === 'DISPATCHED') dispatchedVehicles += 1;
    }
  }

  const criticalAlerts = activeAlerts.filter((a) => a.severity === 'CRITICAL').length;
  const warningAlerts = activeAlerts.filter((a) => a.severity === 'WARNING').length;

  const activeEmergencies = Math.max(
    activeMissions,
    ambulances.filter((a) => ['EN_ROUTE', 'ON_SCENE', 'TRANSPORTING'].includes(a.currentMissionStatus)).length
  );

  return {
    totalAmbulances,
    activeVehicles,
    dispatchedVehicles,
    maintenanceVehicles,
    offlineVehicles,
    activeEmergencies,
    activeAlerts: activeAlerts.length,
    criticalAlerts,
    warningAlerts,
    fleetHealthScore: totalAmbulances > 0 ? Math.round((healthSum / totalAmbulances) * 10) / 10 : 100,
    missionBreakdown,
    timestamp: new Date().toISOString(),
  };
}
