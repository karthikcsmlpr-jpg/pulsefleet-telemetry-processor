import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

async function main() {
  const mode = process.argv[2] || 'verify';

  const tables = await prisma.$queryRaw`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    ORDER BY table_name
  `;

  const [users, ambulances, telemetry, alerts, maintenanceRecords, missions] = await Promise.all([
    prisma.user.count(),
    prisma.ambulance.count(),
    prisma.telemetry.count(),
    prisma.alert.count(),
    prisma.maintenanceRecord.count(),
    prisma.mission.count(),
  ]);

  const counts = { users, ambulances, telemetry, alerts, maintenanceRecords, missions };
  const totalRecords = Object.values(counts).reduce((a, b) => a + b, 0);

  if (mode === 'is-empty') {
    console.log('Current counts:', JSON.stringify(counts));
    console.log(totalRecords === 0 ? 'EMPTY' : 'POPULATED');
    process.exit(totalRecords === 0 ? 0 : 2);
  }

  console.log('PostgreSQL public tables:', tables.map((t) => t.table_name).join(', '));
  console.log('Table record counts:', JSON.stringify(counts));

  const ambulanceList = await prisma.ambulance.findMany({
    orderBy: { vehicleId: 'asc' },
    select: {
      vehicleId: true,
      registrationNumber: true,
      status: true,
      currentMissionStatus: true,
      healthScore: true,
    },
  });

  console.log(`Ambulance count: ${ambulanceList.length}`);
  for (const amb of ambulanceList) {
    console.log(
      `  ${amb.vehicleId} | ${amb.registrationNumber} | ${amb.status} | ${amb.currentMissionStatus} | health=${amb.healthScore}`
    );
  }
}

main()
  .catch((err) => {
    console.error('Database verification failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
