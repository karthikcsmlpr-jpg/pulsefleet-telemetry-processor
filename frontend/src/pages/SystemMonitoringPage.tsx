import React from 'react';
import { ArrowRight, CheckCircle2, Database, Layers, Radio, Server, ShieldAlert, XCircle } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useFleet } from '../context/FleetContext';

function HealthIndicator({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${
        ok
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
          : 'border-red-500/30 bg-red-500/10 text-red-400'
      }`}
    >
      {ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
      {label}
    </span>
  );
}

export function SystemMonitoringPage() {
  const { systemHealth, socketConnected, refreshAll } = useFleet();

  const isLocalSim = systemHealth?.telemetryMode === 'local-simulation';
  const condenseReceiving =
    systemHealth?.condense.status === 'receiving_from_output_topic' ||
    systemHealth?.condense.status === 'receiving_via_http_output';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">System Monitoring</h1>
          <p className="text-sm text-slate-400">
            Live infrastructure status across PostgreSQL, Apache Kafka, Zeliot Condense, and Socket.IO
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refreshAll()}
          className="rounded-lg border border-slate-700 bg-[#0D1322] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/40"
        >
          Refresh Telemetry Status
        </button>
      </div>

      {/* Mode Honesty Banner */}
      {isLocalSim && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
          <div className="flex items-center gap-2 font-semibold text-amber-300">
            <ShieldAlert className="h-4 w-4" />
            Development Local Simulation Mode Active (`TELEMETRY_MODE=local-simulation`)
          </div>
          <p className="mt-1 leading-relaxed text-amber-200/90">
            The backend is currently ingesting simulated telemetry via the local development HTTP endpoint.
            Apache Kafka consumer and Zeliot Condense pipeline streaming are disabled in this mode. To enable
            real Kafka + Condense streaming, configure <code className="font-mono">KAFKA_BROKERS</code> and
            set <code className="font-mono">TELEMETRY_MODE=kafka-condense</code> in <code className="font-mono">.env</code>.
          </p>
        </div>
      )}

      {/* Architecture Pipeline Flow Strip */}
      <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
        <h2 className="mb-4 text-sm font-semibold text-slate-100">End-to-End Streaming Topology</h2>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {[
            { name: 'Simulator', active: (systemHealth?.ingestion.totalEventsIngested ?? 0) > 0 },
            { name: 'Kafka Input Topic', active: Boolean(systemHealth?.kafka.connected) },
            { name: 'Condense Pipeline', active: condenseReceiving },
            { name: 'Kafka Output Topic', active: Boolean(systemHealth?.kafka.connected) },
            { name: 'Node.js Backend', active: systemHealth?.status === 'healthy' },
            { name: 'PostgreSQL', active: Boolean(systemHealth?.database.connected) },
            { name: 'React Dashboard', active: socketConnected },
          ].map((node, index, arr) => (
            <React.Fragment key={node.name}>
              <div
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 font-medium ${
                  node.active
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-slate-800 bg-[#070B14] text-slate-400'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${node.active ? 'bg-emerald-400' : 'bg-slate-600'}`}
                />
                {node.name}
              </div>
              {index < arr.length - 1 && <ArrowRight className="h-4 w-4 text-slate-600" />}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* 4 Core Subsystem Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Backend Health */}
        <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <Server className="h-5 w-5 text-cyan-400" />
              <h3 className="text-sm font-semibold text-slate-100">Node.js Backend &amp; Ingestion</h3>
            </div>
            <HealthIndicator
              ok={systemHealth?.status === 'healthy'}
              label={systemHealth?.status?.toUpperCase() ?? 'UNKNOWN'}
            />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-slate-400">Telemetry Mode</dt>
              <dd className="mt-0.5 font-mono text-slate-100">{systemHealth?.telemetryMode ?? '--'}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Uptime</dt>
              <dd className="mt-0.5 font-mono text-slate-100">{systemHealth?.uptimeSeconds ?? 0}s</dd>
            </div>
            <div>
              <dt className="text-slate-400">Total Events Ingested</dt>
              <dd className="mt-0.5 font-mono text-cyan-300">
                {systemHealth?.ingestion.totalEventsIngested ?? 0}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Events / Last 60s</dt>
              <dd className="mt-0.5 font-mono text-emerald-400">
                {systemHealth?.ingestion.eventsLastMinute ?? 0}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Validation Failures</dt>
              <dd className="mt-0.5 font-mono text-slate-100">
                {systemHealth?.ingestion.validationFailures ?? 0}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Deduplicated Alerts</dt>
              <dd className="mt-0.5 font-mono text-slate-100">
                {systemHealth?.ingestion.deduplicatedAlertsCount ?? 0}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-slate-400">Last Received Telemetry Timestamp</dt>
              <dd className="mt-0.5 font-mono text-slate-200">
                {systemHealth?.ingestion.lastTelemetryAt
                  ? new Date(systemHealth.ingestion.lastTelemetryAt).toLocaleString()
                  : 'No telemetry received yet'}
              </dd>
            </div>
          </dl>
        </div>

        {/* PostgreSQL */}
        <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <Database className="h-5 w-5 text-emerald-400" />
              <h3 className="text-sm font-semibold text-slate-100">PostgreSQL Database</h3>
            </div>
            <HealthIndicator
              ok={Boolean(systemHealth?.database.connected)}
              label={systemHealth?.database.connected ? 'CONNECTED' : 'DISCONNECTED'}
            />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-slate-400">Engine</dt>
              <dd className="mt-0.5 font-mono text-slate-100">PostgreSQL (Prisma ORM)</dd>
            </div>
            <div>
              <dt className="text-slate-400">Query Latency</dt>
              <dd className="mt-0.5 font-mono text-emerald-400">
                {systemHealth?.database.latencyMs !== null && systemHealth?.database.latencyMs !== undefined
                  ? `${systemHealth.database.latencyMs} ms`
                  : '--'}
              </dd>
            </div>
            {systemHealth?.database.error && (
              <div className="col-span-2 rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 font-mono text-[11px] text-red-300">
                {systemHealth.database.error}
              </div>
            )}
          </dl>
        </div>

        {/* Apache Kafka */}
        <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <Radio className="h-5 w-5 text-cyan-400" />
              <h3 className="text-sm font-semibold text-slate-100">Apache Kafka Consumer</h3>
            </div>
            <HealthIndicator
              ok={Boolean(systemHealth?.kafka.connected)}
              label={
                !systemHealth?.kafka.enabled
                  ? 'DISABLED (LOCAL DEV)'
                  : systemHealth.kafka.connected
                    ? 'CONNECTED'
                    : 'DISCONNECTED'
              }
            />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-slate-400">Bootstrap Servers</dt>
              <dd className="mt-0.5 truncate font-mono text-slate-200">
                {systemHealth?.kafka.brokers.join(', ') || '--'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Security Protocol</dt>
              <dd className="mt-0.5 font-mono text-slate-200">
                {systemHealth?.kafka.securityProtocol ?? '--'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Input Topic</dt>
              <dd className="mt-0.5 font-mono text-cyan-300">{systemHealth?.kafka.inputTopic ?? '--'}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Output Topic (Consumed)</dt>
              <dd className="mt-0.5 font-mono text-cyan-300">{systemHealth?.kafka.outputTopic ?? '--'}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Consumer Group</dt>
              <dd className="mt-0.5 font-mono text-slate-200">{systemHealth?.kafka.groupId ?? '--'}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Last Heartbeat</dt>
              <dd className="mt-0.5 font-mono text-slate-200">
                {systemHealth?.kafka.lastHeartbeatAt
                  ? new Date(systemHealth.kafka.lastHeartbeatAt).toLocaleTimeString()
                  : 'N/A'}
              </dd>
            </div>
            {systemHealth?.kafka.lastError && (
              <div className="col-span-2 rounded-lg border border-slate-800 bg-[#070B14] p-2.5 font-mono text-[11px] text-amber-300">
                Status Note: {systemHealth.kafka.lastError}
              </div>
            )}
          </dl>
        </div>

        {/* Zeliot Condense Pipeline */}
        <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <Layers className="h-5 w-5 text-cyan-400" />
              <h3 className="text-sm font-semibold text-slate-100">Zeliot Condense Pipeline</h3>
            </div>
            <StatusBadge
              value={systemHealth?.condense.status ?? 'unknown'}
              tone={condenseReceiving ? 'emerald' : isLocalSim ? 'amber' : 'red'}
            />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-slate-400">Workspace</dt>
              <dd className="mt-0.5 font-mono text-slate-100">
                {systemHealth?.condense.workspaceName ?? '--'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Pipeline Name</dt>
              <dd className="mt-0.5 font-mono text-slate-100">
                {systemHealth?.condense.pipelineName ?? '--'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Integration Mode</dt>
              <dd className="mt-0.5 font-mono text-cyan-300">
                {systemHealth?.condense.ingestMode ?? '--'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Processed Events Observed</dt>
              <dd className="mt-0.5 font-mono text-slate-100">
                {systemHealth?.condense.eventsFromCondense ?? 0}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-slate-400">Last Condense Output Timestamp</dt>
              <dd className="mt-0.5 font-mono text-slate-200">
                {systemHealth?.condense.lastCondenseEventAt
                  ? new Date(systemHealth.condense.lastCondenseEventAt).toLocaleString()
                  : 'No Condense pipeline events received yet'}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Alert Engine Thresholds */}
      {systemHealth?.thresholds && (
        <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-100">Configured Alert Engine Thresholds</h3>
          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3 lg:grid-cols-5">
            {Object.entries(systemHealth.thresholds).map(([key, val]) => (
              <div key={key} className="rounded-lg border border-slate-800 bg-[#070B14] p-2.5">
                <div className="truncate text-[10px] uppercase tracking-wider text-slate-400">{key}</div>
                <div className="mt-1 font-mono text-sm font-semibold text-cyan-300">{val}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
