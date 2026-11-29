import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import type { AppContext } from '../types/context.js';
import { acknowledgeAlertSchema } from '../validators/schemas.js';

export function createAlertController(ctx: AppContext) {
  return {
    async list(req: Request, res: Response): Promise<void> {
      const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : undefined;
      const severity = typeof req.query.severity === 'string' ? req.query.severity.toUpperCase() : undefined;
      const vehicleId = typeof req.query.vehicleId === 'string' ? req.query.vehicleId.trim() : undefined;
      const limit = Math.min(200, Math.max(1, Number(req.query.limit ?? 100)));

      const alerts = await ctx.prisma.alert.findMany({
        where: {
          ...(status ? { status: status as never } : {}),
          ...(severity ? { severity: severity as never } : {}),
          ...(vehicleId ? { vehicleId } : {}),
        },
        orderBy: { lastTriggeredAt: 'desc' },
        take: limit,
        include: {
          ambulance: {
            select: { vehicleId: true, registrationNumber: true, baseStation: true },
          },
          acknowledgedBy: {
            select: { id: true, name: true, email: true },
          },
        },
      });

      res.json({ alerts, count: alerts.length });
    },

    async active(_req: Request, res: Response): Promise<void> {
      const alerts = await ctx.prisma.alert.findMany({
        where: { status: { in: ['ACTIVE', 'ACKNOWLEDGED'] } },
        orderBy: [{ severity: 'asc' }, { lastTriggeredAt: 'desc' }],
        include: {
          ambulance: {
            select: { vehicleId: true, registrationNumber: true, baseStation: true },
          },
          acknowledgedBy: {
            select: { id: true, name: true, email: true },
          },
        },
      });

      res.json({ alerts, count: alerts.length });
    },

    async acknowledge(req: AuthenticatedRequest, res: Response): Promise<void> {
      const id = String(req.params.id);
      const body = acknowledgeAlertSchema.parse(req.body ?? {});

      const existing = await ctx.prisma.alert.findUnique({ where: { id } });
      if (!existing) {
        throw new AppError(404, 'Alert not found.');
      }
      if (existing.status === 'RESOLVED') {
        throw new AppError(400, 'Cannot acknowledge an already resolved alert.');
      }

      const updated = await ctx.prisma.alert.update({
        where: { id },
        data: {
          status: 'ACKNOWLEDGED',
          acknowledgedAt: new Date(),
          acknowledgedById: req.user?.userId ?? null,
          acknowledgedNote: body.note ?? null,
        },
        include: {
          ambulance: { select: { vehicleId: true, registrationNumber: true, baseStation: true } },
          acknowledgedBy: { select: { id: true, name: true, email: true } },
        },
      });

      ctx.emitter.emitAlertUpdated(updated);
      res.json({ alert: updated });
    },

    async resolve(req: AuthenticatedRequest, res: Response): Promise<void> {
      const id = String(req.params.id);
      const existing = await ctx.prisma.alert.findUnique({ where: { id } });
      if (!existing) {
        throw new AppError(404, 'Alert not found.');
      }

      const updated = await ctx.prisma.alert.update({
        where: { id },
        data: {
          status: 'RESOLVED',
          resolvedAt: new Date(),
        },
        include: {
          ambulance: { select: { vehicleId: true, registrationNumber: true, baseStation: true } },
          acknowledgedBy: { select: { id: true, name: true, email: true } },
        },
      });

      ctx.emitter.emitAlertResolved(updated);
      res.json({ alert: updated });
    },
  };
}
