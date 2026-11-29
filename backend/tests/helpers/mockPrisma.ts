import crypto from 'node:crypto';
import type { PrismaClient } from '@prisma/client';

/**
 * In-memory Prisma test double used strictly in unit/API integration tests
 * when a live PostgreSQL instance is not targeted.
 */
export function createInMemoryPrisma() {
  const users: Array<Record<string, unknown>> = [];
  const ambulances: Array<Record<string, unknown>> = [];
  const telemetry: Array<Record<string, unknown>> = [];
  const alerts: Array<Record<string, unknown>> = [];
  const maintenanceRecords: Array<Record<string, unknown>> = [];
  const missions: Array<Record<string, unknown>> = [];

  function matchWhere(row: Record<string, unknown>, where?: Record<string, unknown>): boolean {
    if (!where) return true;
    for (const [key, val] of Object.entries(where)) {
      if (val === undefined) continue;
      if (key === 'OR' && Array.isArray(val)) {
        const matched = val.some((sub) => matchWhere(row, sub as Record<string, unknown>));
        if (!matched) return false;
        continue;
      }
      if (key === 'ambulance' && typeof val === 'object' && val !== null) {
        const amb = ambulances.find((a) => a.id === row.ambulanceId);
        if (!amb || !matchWhere(amb, val as Record<string, unknown>)) return false;
        continue;
      }
      if (typeof val === 'object' && val !== null && !Array.isArray(val) && !(val instanceof Date)) {
        const cond = val as Record<string, unknown>;
        const cell = row[key];
        if ('in' in cond && Array.isArray(cond.in) && !cond.in.includes(cell)) return false;
        if ('notIn' in cond && Array.isArray(cond.notIn) && cond.notIn.includes(cell)) return false;
        if ('lt' in cond) {
          if (cell === null || cell === undefined) return false;
          const a = cell instanceof Date ? cell.getTime() : Number(cell);
          const b = cond.lt instanceof Date ? cond.lt.getTime() : Number(cond.lt);
          if (!(a < b)) return false;
        }
        if ('gte' in cond) {
          const a = cell instanceof Date ? cell.getTime() : Number(cell);
          const b = cond.gte instanceof Date ? cond.gte.getTime() : Number(cond.gte);
          if (!(a >= b)) return false;
        }
        if ('lte' in cond) {
          const a = cell instanceof Date ? cell.getTime() : Number(cell);
          const b = cond.lte instanceof Date ? cond.lte.getTime() : Number(cond.lte);
          if (!(a <= b)) return false;
        }
        if ('contains' in cond) {
          if (!String(cell ?? '').toLowerCase().includes(String(cond.contains).toLowerCase())) return false;
        }
        continue;
      }
      if (row[key] !== val) return false;
    }
    return true;
  }

  function applyUpdate(row: Record<string, unknown>, data: Record<string, unknown>) {
    for (const [k, v] of Object.entries(data)) {
      if (v === undefined) continue;
      if (typeof v === 'object' && v !== null && 'increment' in v) {
        row[k] = Number(row[k] ?? 0) + Number((v as { increment: number }).increment);
      } else {
        row[k] = v;
      }
    }
    row.updatedAt = new Date();
  }

  const client = {
    $queryRaw: async () => [{ '?column?': 1 }],
    $disconnect: async () => {},
    user: {
      findUnique: async ({ where }: { where: Record<string, unknown> }) =>
        users.find((u) => matchWhere(u, where)) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const rec = { id: crypto.randomUUID(), createdAt: new Date(), updatedAt: new Date(), ...data };
        users.push(rec);
        return rec;
      },
    },
    ambulance: {
      findMany: async ({ where, include }: { where?: Record<string, unknown>; include?: Record<string, unknown> } = {}) => {
        const matched = ambulances.filter((a) => matchWhere(a, where));
        return matched.map((a) => {
          const out: Record<string, unknown> = { ...a };
          if (include?.telemetry) {
            out.telemetry = telemetry.filter((t) => t.ambulanceId === a.id).slice(-1);
          }
          if (include?._count) {
            out._count = {
              alerts: alerts.filter((al) => al.ambulanceId === a.id && ['ACTIVE', 'ACKNOWLEDGED'].includes(String(al.status))).length,
              maintenanceRecords: maintenanceRecords.filter(
                (m) => m.ambulanceId === a.id && ['SCHEDULED', 'IN_PROGRESS', 'OVERDUE'].includes(String(m.status))
              ).length,
            };
          }
          return out;
        });
      },
      findUnique: async ({ where, include }: { where: Record<string, unknown>; include?: Record<string, unknown> }) => {
        const found = ambulances.find((a) => matchWhere(a, where));
        if (!found) return null;
        const out: Record<string, unknown> = { ...found };
        if (include?.telemetry) out.telemetry = telemetry.filter((t) => t.ambulanceId === found.id).reverse();
        if (include?.alerts) out.alerts = alerts.filter((al) => al.ambulanceId === found.id).reverse();
        if (include?.maintenanceRecords)
          out.maintenanceRecords = maintenanceRecords.filter((m) => m.ambulanceId === found.id).reverse();
        if (include?.missions) out.missions = missions.filter((m) => m.ambulanceId === found.id).reverse();
        return out;
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        if (ambulances.some((a) => a.vehicleId === data.vehicleId || a.registrationNumber === data.registrationNumber)) {
          throw { code: 'P2002' };
        }
        const rec = {
          id: crypto.randomUUID(),
          healthScore: 100,
          status: 'ACTIVE',
          currentMissionStatus: 'IDLE',
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        ambulances.push(rec);
        return rec;
      },
      update: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        const found = ambulances.find((a) => matchWhere(a, where));
        if (!found) throw { code: 'P2025' };
        applyUpdate(found, data);
        return { ...found };
      },
    },
    telemetry: {
      findFirst: async ({ where }: { where?: Record<string, unknown> }) => {
        const rows = telemetry.filter((t) => matchWhere(t, where));
        return rows.length > 0 ? rows[rows.length - 1] : null;
      },
      findMany: async ({ where, take }: { where?: Record<string, unknown>; take?: number }) => {
        const rows = telemetry.filter((t) => matchWhere(t, where)).reverse();
        return typeof take === 'number' ? rows.slice(0, take) : rows;
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const rec = { id: crypto.randomUUID(), ingestedAt: new Date(), ...data };
        telemetry.push(rec);
        return rec;
      },
    },
    alert: {
      findMany: async ({ where }: { where?: Record<string, unknown> } = {}) =>
        alerts
          .filter((a) => matchWhere(a, where))
          .map((a) => ({
            ...a,
            ambulance: ambulances.find((amb) => amb.id === a.ambulanceId) ?? null,
          })),
      findFirst: async ({ where }: { where?: Record<string, unknown> }) =>
        alerts.find((a) => matchWhere(a, where)) ?? null,
      findUnique: async ({ where }: { where: Record<string, unknown> }) =>
        alerts.find((a) => matchWhere(a, where)) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const rec = { id: crypto.randomUUID(), occurrenceCount: 1, ...data };
        alerts.push(rec);
        return {
          ...rec,
          ambulance: ambulances.find((amb) => amb.id === rec.ambulanceId) ?? null,
        };
      },
      update: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        const found = alerts.find((a) => matchWhere(a, where));
        if (!found) throw { code: 'P2025' };
        applyUpdate(found, data);
        return {
          ...found,
          ambulance: ambulances.find((amb) => amb.id === found.ambulanceId) ?? null,
        };
      },
    },
    maintenanceRecord: {
      findMany: async ({ where }: { where?: Record<string, unknown> } = {}) =>
        maintenanceRecords
          .filter((m) => matchWhere(m, where))
          .map((m) => ({
            ...m,
            ambulance: ambulances.find((amb) => amb.id === m.ambulanceId) ?? null,
          })),
      findUnique: async ({ where }: { where: Record<string, unknown> }) =>
        maintenanceRecords.find((m) => matchWhere(m, where)) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const rec = { id: crypto.randomUUID(), createdAt: new Date(), updatedAt: new Date(), ...data };
        maintenanceRecords.push(rec);
        return {
          ...rec,
          ambulance: ambulances.find((amb) => amb.id === rec.ambulanceId) ?? null,
        };
      },
      update: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        const found = maintenanceRecords.find((m) => matchWhere(m, where));
        if (!found) throw { code: 'P2025' };
        applyUpdate(found, data);
        return {
          ...found,
          ambulance: ambulances.find((amb) => amb.id === found.ambulanceId) ?? null,
        };
      },
    },
    mission: {
      count: async ({ where }: { where?: Record<string, unknown> } = {}) =>
        missions.filter((m) => matchWhere(m, where)).length,
      findMany: async ({ where }: { where?: Record<string, unknown> } = {}) =>
        missions.filter((m) => matchWhere(m, where)),
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const rec = { id: crypto.randomUUID(), dispatchedAt: new Date(), ...data };
        missions.push(rec);
        return rec;
      },
    },
  };

  return {
    prisma: client as unknown as PrismaClient,
    stores: { users, ambulances, telemetry, alerts, maintenanceRecords, missions },
  };
}
