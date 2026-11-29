import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import type { AppContext } from '../types/context.js';
import { createMaintenanceSchema, updateMaintenanceSchema } from '../validators/schemas.js';

export function createMaintenanceController(ctx: AppContext) {
  return {
    async list(req: Request, res: Response): Promise<void> {
      const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : undefined;
      const vehicleId = typeof req.query.vehicleId === 'string' ? req.query.vehicleId.trim() : undefined;

      const records = await ctx.prisma.maintenanceRecord.findMany({
        where: {
          ...(status ? { status: status as never } : {}),
          ...(vehicleId ? { ambulance: { vehicleId } } : {}),
        },
        orderBy: { scheduledDate: 'desc' },
        include: {
          ambulance: {
            select: { id: true, vehicleId: true, registrationNumber: true, model: true, baseStation: true },
          },
          createdBy: {
            select: { id: true, name: true, email: true },
          },
        },
      });

      res.json({ records, count: records.length });
    },

    async create(req: AuthenticatedRequest, res: Response): Promise<void> {
      const input = createMaintenanceSchema.parse(req.body);
      let ambulanceId = input.ambulanceId;

      if (!ambulanceId && input.vehicleId) {
        const amb = await ctx.prisma.ambulance.findUnique({ where: { vehicleId: input.vehicleId } });
        if (!amb) {
          throw new AppError(404, `Ambulance "${input.vehicleId}" not found.`);
        }
        ambulanceId = amb.id;
      }

      if (!ambulanceId) {
        throw new AppError(400, 'Either ambulanceId or vehicleId is required.');
      }

      const record = await ctx.prisma.maintenanceRecord.create({
        data: {
          ambulanceId,
          title: input.title,
          maintenanceType: input.maintenanceType,
          faultCode: input.faultCode ?? null,
          faultDescription: input.faultDescription ?? null,
          status: input.status ?? 'SCHEDULED',
          priority: input.priority ?? 'MEDIUM',
          scheduledDate: new Date(input.scheduledDate),
          odometerKm: input.odometerKm ?? null,
          technicianName: input.technicianName ?? null,
          costEstimate: input.costEstimate ?? null,
          notes: input.notes ?? null,
          createdById: req.user?.userId ?? null,
        },
        include: {
          ambulance: { select: { id: true, vehicleId: true, registrationNumber: true, model: true } },
        },
      });

      if (record.status === 'IN_PROGRESS') {
        await ctx.prisma.ambulance.update({
          where: { id: ambulanceId },
          data: { status: 'MAINTENANCE' },
        });
      }

      res.status(201).json({ record });
    },

    async update(req: Request, res: Response): Promise<void> {
      const id = String(req.params.id);
      const input = updateMaintenanceSchema.parse(req.body);

      const existing = await ctx.prisma.maintenanceRecord.findUnique({ where: { id } });
      if (!existing) {
        throw new AppError(404, 'Maintenance record not found.');
      }

      const nextCompletedDate =
        input.completedDate !== undefined
          ? input.completedDate
            ? new Date(input.completedDate)
            : null
          : input.status === 'COMPLETED'
            ? new Date()
            : existing.completedDate;

      const updated = await ctx.prisma.maintenanceRecord.update({
        where: { id },
        data: {
          ...input,
          completedDate: nextCompletedDate,
        },
        include: {
          ambulance: { select: { id: true, vehicleId: true, registrationNumber: true, model: true } },
        },
      });

      if (input.status === 'IN_PROGRESS') {
        await ctx.prisma.ambulance.update({
          where: { id: existing.ambulanceId },
          data: { status: 'MAINTENANCE' },
        });
      } else if (input.status === 'COMPLETED') {
        await ctx.prisma.ambulance.update({
          where: { id: existing.ambulanceId },
          data: { status: 'ACTIVE', currentMissionStatus: 'IDLE' },
        });
      }

      res.json({ record: updated });
    },
  };
}
