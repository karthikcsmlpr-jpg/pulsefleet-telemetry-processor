import type { Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import type { AppContext } from '../types/context.js';
import { createAmbulanceSchema, updateAmbulanceSchema } from '../validators/schemas.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createAmbulanceController(ctx: AppContext) {
  return {
    async list(req: Request, res: Response): Promise<void> {
      const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : undefined;

      const ambulances = await ctx.prisma.ambulance.findMany({
        where: {
          ...(status ? { status: status as never } : {}),
          ...(search
            ? {
                OR: [
                  { vehicleId: { contains: search, mode: 'insensitive' } },
                  { registrationNumber: { contains: search, mode: 'insensitive' } },
                  { baseStation: { contains: search, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
        orderBy: { vehicleId: 'asc' },
        include: {
          _count: {
            select: {
              alerts: { where: { status: { in: ['ACTIVE', 'ACKNOWLEDGED'] } } },
              maintenanceRecords: { where: { status: { in: ['SCHEDULED', 'IN_PROGRESS', 'OVERDUE'] } } },
            },
          },
          telemetry: {
            take: 1,
            orderBy: { recordedAt: 'desc' },
          },
        },
      });

      res.json({
        ambulances: ambulances.map((a) => ({
          ...a,
          latestTelemetry: a.telemetry[0] ?? null,
          activeAlertCount: a._count.alerts,
          pendingMaintenanceCount: a._count.maintenanceRecords,
          telemetry: undefined,
          _count: undefined,
        })),
      });
    },

    async getOne(req: Request, res: Response): Promise<void> {
      const identifier = String(req.params.id);
      const where = UUID_REGEX.test(identifier) ? { id: identifier } : { vehicleId: identifier };

      const ambulance = await ctx.prisma.ambulance.findUnique({
        where,
        include: {
          telemetry: {
            take: 30,
            orderBy: { recordedAt: 'desc' },
          },
          alerts: {
            take: 25,
            orderBy: { lastTriggeredAt: 'desc' },
          },
          maintenanceRecords: {
            take: 15,
            orderBy: { scheduledDate: 'desc' },
          },
          missions: {
            take: 10,
            orderBy: { dispatchedAt: 'desc' },
          },
        },
      });

      if (!ambulance) {
        throw new AppError(404, `Ambulance "${identifier}" not found.`);
      }

      res.json({
        ambulance: {
          ...ambulance,
          latestTelemetry: ambulance.telemetry[0] ?? null,
        },
      });
    },

    async register(req: Request, res: Response): Promise<void> {
      const input = createAmbulanceSchema.parse(req.body);
      const created = await ctx.prisma.ambulance.create({
        data: {
          vehicleId: input.vehicleId.toUpperCase(),
          registrationNumber: input.registrationNumber.toUpperCase(),
          model: input.model,
          baseStation: input.baseStation,
          status: input.status ?? 'ACTIVE',
          currentMissionStatus: input.currentMissionStatus ?? 'IDLE',
          lastLatitude: input.lastLatitude ?? 12.9716,
          lastLongitude: input.lastLongitude ?? 77.5946,
          lastSpeed: 0,
          lastHeartbeatAt: new Date(),
        },
      });
      res.status(201).json({ ambulance: created });
    },

    async update(req: Request, res: Response): Promise<void> {
      const identifier = String(req.params.id);
      const input = updateAmbulanceSchema.parse(req.body);
      const where = UUID_REGEX.test(identifier) ? { id: identifier } : { vehicleId: identifier };

      const updated = await ctx.prisma.ambulance.update({
        where,
        data: input,
      });
      res.json({ ambulance: updated });
    },
  };
}
