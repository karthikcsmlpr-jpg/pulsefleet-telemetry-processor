import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';

export interface RealtimeEmitter {
  emitTelemetryUpdate(payload: unknown): void;
  emitAlertCreated(alert: unknown): void;
  emitAlertUpdated(alert: unknown): void;
  emitAlertResolved(alert: unknown): void;
  emitFleetStats(stats: unknown): void;
  emitSystemStatus(status: unknown): void;
}

export class NoopRealtimeEmitter implements RealtimeEmitter {
  emitTelemetryUpdate(): void {}
  emitAlertCreated(): void {}
  emitAlertUpdated(): void {}
  emitAlertResolved(): void {}
  emitFleetStats(): void {}
  emitSystemStatus(): void {}
}

export function createRealtimeServer(
  httpServer: HttpServer,
  corsOrigin: string
): { io: SocketIOServer; emitter: RealtimeEmitter } {
  const origins = corsOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: origins.length > 0 ? origins : '*',
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    socket.on('subscribe:vehicle', (vehicleId: string) => {
      if (typeof vehicleId === 'string' && vehicleId.trim()) {
        socket.join(`vehicle:${vehicleId.trim()}`);
      }
    });

    socket.on('unsubscribe:vehicle', (vehicleId: string) => {
      if (typeof vehicleId === 'string' && vehicleId.trim()) {
        socket.leave(`vehicle:${vehicleId.trim()}`);
      }
    });
  });

  const emitter: RealtimeEmitter = {
    emitTelemetryUpdate(payload: unknown) {
      io.emit('telemetry:update', payload);
      if (typeof payload === 'object' && payload !== null && 'vehicleId' in payload) {
        const vehicleId = (payload as { vehicleId?: string }).vehicleId;
        if (vehicleId) {
          io.to(`vehicle:${vehicleId}`).emit('vehicle:telemetry', payload);
        }
      }
    },
    emitAlertCreated(alert: unknown) {
      io.emit('alert:created', alert);
    },
    emitAlertUpdated(alert: unknown) {
      io.emit('alert:updated', alert);
    },
    emitAlertResolved(alert: unknown) {
      io.emit('alert:resolved', alert);
    },
    emitFleetStats(stats: unknown) {
      io.emit('fleet:stats', stats);
    },
    emitSystemStatus(status: unknown) {
      io.emit('system:status', status);
    },
  };

  return { io, emitter };
}
