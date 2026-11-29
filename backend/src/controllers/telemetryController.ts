import type { Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import type { AppContext } from '../types/context.js';

export function createTelemetryController(ctx: AppContext) {
  return {
    async latest(req: Request, res: Response): Promise<void> {
      const vehicleId = typeof req.query.vehicleId === 'string' ? req.query.vehicleId.trim() : undefined;

      if (vehicleId) {
        const record = await ctx.prisma.telemetry.findFirst({
          where: { vehicleId },
          orderBy: { recordedAt: 'desc' },
          include: {
            ambulance: {
              select: { status: true, model: true, baseStation: true },
            },
          },
        });
        if (!record) {
          throw new AppError(404, `No telemetry found for vehicle ${vehicleId}.`);
        }
        res.json({ telemetry: record });
        return;
      }

      const ambulances = await ctx.prisma.ambulance.findMany({
        orderBy: { vehicleId: 'asc' },
        include: {
          telemetry: {
            take: 1,
            orderBy: { recordedAt: 'desc' },
          },
        },
      });

      const latestList = ambulances
        .filter((a) => a.telemetry.length > 0)
        .map((a) => ({
          ...a.telemetry[0],
          ambulanceStatus: a.status,
          model: a.model,
          baseStation: a.baseStation,
        }));

      res.json({ telemetry: latestList, count: latestList.length });
    },

    async history(req: Request, res: Response): Promise<void> {
      const vehicleId = String(req.params.vehicleId);
      const limit = Math.min(500, Math.max(1, Number(req.query.limit ?? 60)));
      const from = typeof req.query.from === 'string' ? new Date(req.query.from) : undefined;
      const to = typeof req.query.to === 'string' ? new Date(req.query.to) : undefined;

      if (from && Number.isNaN(from.getTime())) {
        throw new AppError(400, 'Invalid "from" date query parameter.');
      }
      if (to && Number.isNaN(to.getTime())) {
        throw new AppError(400, 'Invalid "to" date query parameter.');
      }

      const records = await ctx.prisma.telemetry.findMany({
        where: {
          vehicleId,
          ...(from || to
            ? {
                recordedAt: {
                  ...(from ? { gte: from } : {}),
                  ...(to ? { lte: to } : {}),
                },
              }
            : {}),
        },
        orderBy: { recordedAt: 'desc' },
        take: limit,
      });

      res.json({
        vehicleId,
        count: records.length,
        history: records.reverse(),
      });
    },
  };
}
