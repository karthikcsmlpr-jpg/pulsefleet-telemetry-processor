import type { Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import type { AppContext } from '../types/context.js';
import { createMissionSchema } from '../validators/schemas.js';

export function createMissionController(ctx: AppContext) {
  return {
    async list(req: Request, res: Response): Promise<void> {
      const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : undefined;
      const missions = await ctx.prisma.mission.findMany({
        where: status ? { status: status as never } : undefined,
        orderBy: { dispatchedAt: 'desc' },
        take: 50,
        include: {
          ambulance: {
            select: { vehicleId: true, registrationNumber: true, status: true, lastSpeed: true },
          },
        },
      });
      res.json({ missions, count: missions.length });
    },

    async create(req: Request, res: Response): Promise<void> {
      const input = createMissionSchema.parse(req.body);
      let ambulanceId = input.ambulanceId;

      if (!ambulanceId && input.vehicleId) {
        const amb = await ctx.prisma.ambulance.findUnique({ where: { vehicleId: input.vehicleId } });
        if (!amb) throw new AppError(404, `Ambulance "${input.vehicleId}" not found.`);
        ambulanceId = amb.id;
      }

      if (!ambulanceId) {
        throw new AppError(400, 'Either ambulanceId or vehicleId is required.');
      }

      const missionCode = `MSN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const mission = await ctx.prisma.mission.create({
        data: {
          ambulanceId,
          missionCode,
          incidentType: input.incidentType,
          priority: input.priority,
          status: 'DISPATCHED',
          originAddress: input.originAddress,
          destinationHospital: input.destinationHospital,
          originLat: input.originLat,
          originLng: input.originLng,
          destLat: input.destLat,
          destLng: input.destLng,
          notes: input.notes ?? null,
        },
        include: {
          ambulance: { select: { vehicleId: true, registrationNumber: true } },
        },
      });

      await ctx.prisma.ambulance.update({
        where: { id: ambulanceId },
        data: { status: 'DISPATCHED', currentMissionStatus: 'EN_ROUTE' },
      });

      res.status(201).json({ mission });
    },
  };
}
