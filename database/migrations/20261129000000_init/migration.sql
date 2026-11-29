-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'DISPATCHER', 'OPERATOR', 'MAINTENANCE');

-- CreateEnum
CREATE TYPE "AmbulanceStatus" AS ENUM ('ACTIVE', 'DISPATCHED', 'MAINTENANCE', 'OFFLINE');

-- CreateEnum
CREATE TYPE "MissionStatus" AS ENUM ('IDLE', 'EN_ROUTE', 'ON_SCENE', 'TRANSPORTING', 'RETURNING', 'OFFLINE');

-- CreateEnum
CREATE TYPE "HeartbeatStatus" AS ENUM ('HEALTHY', 'DEGRADED', 'LOST');

-- CreateEnum
CREATE TYPE "GpsStatus" AS ENUM ('CONNECTED', 'WEAK', 'DISCONNECTED');

-- CreateEnum
CREATE TYPE "AlertSeverity" AS ENUM ('CRITICAL', 'WARNING', 'INFO');

-- CreateEnum
CREATE TYPE "AlertStatus" AS ENUM ('ACTIVE', 'ACKNOWLEDGED', 'RESOLVED');

-- CreateEnum
CREATE TYPE "AlertType" AS ENUM ('ENGINE_OVERHEAT', 'LOW_BATTERY', 'LOW_FUEL', 'ABNORMAL_TIRE_PRESSURE', 'GPS_DISCONNECTED', 'VEHICLE_OFFLINE', 'OVERSPEEDING', 'CONDENSE_ANOMALY');

-- CreateEnum
CREATE TYPE "AlertSource" AS ENUM ('ALERT_ENGINE', 'CONDENSE_PIPELINE');

-- CreateEnum
CREATE TYPE "MaintenanceType" AS ENUM ('PREVENTIVE', 'CORRECTIVE', 'EMERGENCY_REPAIR', 'INSPECTION');

-- CreateEnum
CREATE TYPE "MaintenanceStatus" AS ENUM ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE');

-- CreateEnum
CREATE TYPE "MaintenancePriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "MissionLifecycleStatus" AS ENUM ('DISPATCHED', 'EN_ROUTE', 'ON_SCENE', 'TRANSPORTING', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "MissionPriority" AS ENUM ('P1_CRITICAL', 'P2_URGENT', 'P3_ROUTINE');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'OPERATOR',
    "is_dev_seed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ambulances" (
    "id" UUID NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "registration_number" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "base_station" TEXT NOT NULL,
    "status" "AmbulanceStatus" NOT NULL DEFAULT 'ACTIVE',
    "current_mission_status" "MissionStatus" NOT NULL DEFAULT 'IDLE',
    "health_score" DOUBLE PRECISION NOT NULL DEFAULT 100,
    "last_latitude" DOUBLE PRECISION,
    "last_longitude" DOUBLE PRECISION,
    "last_speed" DOUBLE PRECISION,
    "last_heartbeat_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ambulances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "telemetry" (
    "id" UUID NOT NULL,
    "ambulance_id" UUID NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "registration_number" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "speed" DOUBLE PRECISION NOT NULL,
    "engine_temperature" DOUBLE PRECISION NOT NULL,
    "battery_voltage" DOUBLE PRECISION NOT NULL,
    "fuel_level" DOUBLE PRECISION NOT NULL,
    "tire_pressure" DOUBLE PRECISION NOT NULL,
    "tire_pressures" JSONB,
    "heartbeat_status" "HeartbeatStatus" NOT NULL,
    "gps_status" "GpsStatus" NOT NULL,
    "mission_status" "MissionStatus" NOT NULL,
    "health_score" DOUBLE PRECISION NOT NULL,
    "source_pipeline" TEXT NOT NULL DEFAULT 'condense-kafka',
    "pipeline_metadata" JSONB,
    "recorded_at" TIMESTAMP(3) NOT NULL,
    "ingested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "telemetry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alerts" (
    "id" UUID NOT NULL,
    "ambulance_id" UUID NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "alert_type" "AlertType" NOT NULL,
    "severity" "AlertSeverity" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "metric_name" TEXT NOT NULL,
    "metric_value" DOUBLE PRECISION,
    "threshold_value" DOUBLE PRECISION,
    "status" "AlertStatus" NOT NULL DEFAULT 'ACTIVE',
    "dedupe_key" TEXT NOT NULL,
    "source" "AlertSource" NOT NULL DEFAULT 'ALERT_ENGINE',
    "occurrence_count" INTEGER NOT NULL DEFAULT 1,
    "first_triggered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_triggered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledged_at" TIMESTAMP(3),
    "acknowledged_by_id" UUID,
    "acknowledged_note" TEXT,
    "resolved_at" TIMESTAMP(3),

    CONSTRAINT "alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_records" (
    "id" UUID NOT NULL,
    "ambulance_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "maintenance_type" "MaintenanceType" NOT NULL,
    "fault_code" TEXT,
    "fault_description" TEXT,
    "status" "MaintenanceStatus" NOT NULL DEFAULT 'SCHEDULED',
    "priority" "MaintenancePriority" NOT NULL DEFAULT 'MEDIUM',
    "scheduled_date" TIMESTAMP(3) NOT NULL,
    "completed_date" TIMESTAMP(3),
    "odometer_km" INTEGER,
    "technician_name" TEXT,
    "cost_estimate" DOUBLE PRECISION,
    "notes" TEXT,
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "maintenance_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "missions" (
    "id" UUID NOT NULL,
    "ambulance_id" UUID NOT NULL,
    "mission_code" TEXT NOT NULL,
    "incident_type" TEXT NOT NULL,
    "priority" "MissionPriority" NOT NULL DEFAULT 'P2_URGENT',
    "status" "MissionLifecycleStatus" NOT NULL DEFAULT 'DISPATCHED',
    "origin_address" TEXT NOT NULL,
    "destination_hospital" TEXT NOT NULL,
    "origin_lat" DOUBLE PRECISION NOT NULL,
    "origin_lng" DOUBLE PRECISION NOT NULL,
    "dest_lat" DOUBLE PRECISION NOT NULL,
    "dest_lng" DOUBLE PRECISION NOT NULL,
    "dispatched_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "notes" TEXT,

    CONSTRAINT "missions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_role_idx" ON "users"("role");

-- CreateIndex
CREATE UNIQUE INDEX "ambulances_vehicle_id_key" ON "ambulances"("vehicle_id");

-- CreateIndex
CREATE UNIQUE INDEX "ambulances_registration_number_key" ON "ambulances"("registration_number");

-- CreateIndex
CREATE INDEX "ambulances_status_idx" ON "ambulances"("status");

-- CreateIndex
CREATE INDEX "ambulances_current_mission_status_idx" ON "ambulances"("current_mission_status");

-- CreateIndex
CREATE INDEX "ambulances_last_heartbeat_at_idx" ON "ambulances"("last_heartbeat_at");

-- CreateIndex
CREATE INDEX "telemetry_ambulance_id_recorded_at_idx" ON "telemetry"("ambulance_id", "recorded_at" DESC);

-- CreateIndex
CREATE INDEX "telemetry_vehicle_id_recorded_at_idx" ON "telemetry"("vehicle_id", "recorded_at" DESC);

-- CreateIndex
CREATE INDEX "telemetry_recorded_at_idx" ON "telemetry"("recorded_at" DESC);

-- CreateIndex
CREATE INDEX "telemetry_source_pipeline_idx" ON "telemetry"("source_pipeline");

-- CreateIndex
CREATE INDEX "alerts_ambulance_id_status_idx" ON "alerts"("ambulance_id", "status");

-- CreateIndex
CREATE INDEX "alerts_dedupe_key_status_idx" ON "alerts"("dedupe_key", "status");

-- CreateIndex
CREATE INDEX "alerts_severity_status_idx" ON "alerts"("severity", "status");

-- CreateIndex
CREATE INDEX "alerts_last_triggered_at_idx" ON "alerts"("last_triggered_at" DESC);

-- CreateIndex
CREATE INDEX "maintenance_records_ambulance_id_status_idx" ON "maintenance_records"("ambulance_id", "status");

-- CreateIndex
CREATE INDEX "maintenance_records_status_scheduled_date_idx" ON "maintenance_records"("status", "scheduled_date");

-- CreateIndex
CREATE UNIQUE INDEX "missions_mission_code_key" ON "missions"("mission_code");

-- CreateIndex
CREATE INDEX "missions_ambulance_id_status_idx" ON "missions"("ambulance_id", "status");

-- CreateIndex
CREATE INDEX "missions_dispatched_at_idx" ON "missions"("dispatched_at" DESC);

-- AddForeignKey
ALTER TABLE "telemetry" ADD CONSTRAINT "telemetry_ambulance_id_fkey" FOREIGN KEY ("ambulance_id") REFERENCES "ambulances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_ambulance_id_fkey" FOREIGN KEY ("ambulance_id") REFERENCES "ambulances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_acknowledged_by_id_fkey" FOREIGN KEY ("acknowledged_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_records" ADD CONSTRAINT "maintenance_records_ambulance_id_fkey" FOREIGN KEY ("ambulance_id") REFERENCES "ambulances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_records" ADD CONSTRAINT "maintenance_records_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "missions" ADD CONSTRAINT "missions_ambulance_id_fkey" FOREIGN KEY ("ambulance_id") REFERENCES "ambulances"("id") ON DELETE CASCADE ON UPDATE CASCADE;
