import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { signAuthToken, type AuthenticatedRequest } from '../middleware/auth.js';
import type { AppContext } from '../types/context.js';
import { loginSchema, registerSchema } from '../validators/schemas.js';

export function createAuthController(ctx: AppContext) {
  return {
    async login(req: Request, res: Response): Promise<void> {
      const input = loginSchema.parse(req.body);
      const user = await ctx.prisma.user.findUnique({
        where: { email: input.email.toLowerCase().trim() },
      });

      if (!user) {
        throw new AppError(401, 'Invalid email or password.');
      }

      const valid = await bcrypt.compare(input.password, user.passwordHash);
      if (!valid) {
        throw new AppError(401, 'Invalid email or password.');
      }

      const token = signAuthToken({
        userId: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      });

      res.json({
        token,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          isDevSeed: user.isDevSeed,
        },
      });
    },

    async register(req: Request, res: Response): Promise<void> {
      const input = registerSchema.parse(req.body);
      const normalizedEmail = input.email.toLowerCase().trim();

      const existing = await ctx.prisma.user.findUnique({
        where: { email: normalizedEmail },
      });
      if (existing) {
        throw new AppError(409, 'An account with this email already exists.');
      }

      const passwordHash = await bcrypt.hash(input.password, 10);
      const user = await ctx.prisma.user.create({
        data: {
          email: normalizedEmail,
          name: input.name.trim(),
          passwordHash,
          role: 'OPERATOR',
          isDevSeed: false,
        },
      });

      const token = signAuthToken({
        userId: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      });

      res.status(201).json({
        token,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          isDevSeed: user.isDevSeed,
        },
      });
    },

    async me(req: AuthenticatedRequest, res: Response): Promise<void> {
      if (!req.user) {
        throw new AppError(401, 'Not authenticated.');
      }
      const user = await ctx.prisma.user.findUnique({
        where: { id: req.user.userId },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isDevSeed: true,
          createdAt: true,
        },
      });
      if (!user) {
        throw new AppError(404, 'User account not found.');
      }
      res.json({ user });
    },
  };
}
