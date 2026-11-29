import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Cpu,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Radio,
  ShieldAlert,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFleet } from '../context/FleetContext';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/fleet', label: 'Live Fleet', icon: MapPin },
  { to: '/vehicles', label: 'Vehicle Details', icon: Truck },
  { to: '/alerts', label: 'Alerts Center', icon: AlertTriangle },
  { to: '/maintenance', label: 'Maintenance', icon: Wrench },
  { to: '/system', label: 'System Monitoring', icon: Cpu },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { fleetStats, systemHealth, socketConnected } = useFleet();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isLocalSimulation = systemHealth?.telemetryMode === 'local-simulation';
  const criticalCount = fleetStats?.criticalAlerts ?? 0;

  return (
    <div className="flex min-h-screen bg-[#070B14] text-slate-100">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-800/80 bg-[#0A101E] transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-cyan-400">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-semibold tracking-tight text-slate-100">PulseFleet</span>
              <p className="text-[10px] uppercase tracking-widest text-slate-400">EMS Telemetry</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'border border-cyan-500/30 bg-cyan-500/10 text-cyan-300'
                    : 'border border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <item.icon className="h-4 w-4" />
                {item.label}
              </span>
              {item.to === '/alerts' && criticalCount > 0 && (
                <span className="rounded-full bg-red-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-red-400">
                  {criticalCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-800/80 p-4">
          <div className="rounded-lg border border-slate-800 bg-[#0D1322] p-3">
            <p className="text-xs font-medium text-slate-200">{user?.name}</p>
            <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
            <div className="mt-2 flex items-center justify-between">
              <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] uppercase text-cyan-300">
                {user?.role}
              </span>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-red-400"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-800/80 bg-[#080D1A]/95 px-4 backdrop-blur lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-slate-800 p-2 text-slate-300 hover:bg-slate-800 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {isLocalSimulation ? (
              <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>DEV MODE: LOCAL SIMULATION (NOT KAFKA / CONDENSE)</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300">
                <Radio className="h-4 w-4 shrink-0" />
                <span>
                  PIPELINE: KAFKA + CONDENSE ({systemHealth?.condense.status.replace(/_/g, ' ') ?? 'checking'})
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs">
            <div className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-[#0D1322] px-3 py-1.5 sm:flex">
              <span
                className={`h-2 w-2 rounded-full ${
                  socketConnected ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              <span className="text-slate-300">{socketConnected ? 'Live Stream Active' : 'Connecting...'}</span>
            </div>
            {systemHealth?.database && (
              <div className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-[#0D1322] px-3 py-1.5 md:flex">
                <span
                  className={`h-2 w-2 rounded-full ${
                    systemHealth.database.connected ? 'bg-emerald-400' : 'bg-red-400'
                  }`}
                />
                <span className="font-mono text-slate-300">
                  PG {systemHealth.database.connected ? `${systemHealth.database.latencyMs ?? 0}ms` : 'ERR'}
                </span>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
