import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Plus, Search } from 'lucide-react';
import { RegisterAmbulanceModal } from '../components/RegisterAmbulanceModal';
import { StatusBadge } from '../components/StatusBadge';
import { useFleet } from '../context/FleetContext';
import type { Ambulance } from '../types';

function markerColorFor(amb: Ambulance): string {
  if (amb.status === 'OFFLINE') return '#64748B';
  if (amb.healthScore < 60) return '#EF4444';
  if (amb.healthScore < 85 || amb.status === 'MAINTENANCE') return '#F59E0B';
  return '#10B981';
}

export function LiveFleetPage() {
  const { ambulances } = useFleet();
  const navigate = useNavigate();

  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'DISPATCHED' | 'CRITICAL' | 'OFFLINE'>('ALL');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const filteredAmbulances = useMemo(() => {
    return ambulances.filter((amb) => {
      if (filter === 'ACTIVE' && amb.status !== 'ACTIVE' && amb.status !== 'DISPATCHED') return false;
      if (filter === 'DISPATCHED' && amb.status !== 'DISPATCHED') return false;
      if (filter === 'OFFLINE' && amb.status !== 'OFFLINE') return false;
      if (filter === 'CRITICAL' && amb.healthScore >= 70 && (amb.activeAlertCount ?? 0) === 0) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          amb.vehicleId.toLowerCase().includes(q) ||
          amb.registrationNumber.toLowerCase().includes(q) ||
          amb.baseStation.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [ambulances, filter, search]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [12.9716, 77.61],
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    for (const amb of filteredAmbulances) {
      const lat = amb.latestTelemetry?.latitude ?? amb.lastLatitude;
      const lng = amb.latestTelemetry?.longitude ?? amb.lastLongitude;
      if (lat == null || lng == null) continue;

      const color = markerColorFor(amb);
      const speed = amb.latestTelemetry?.speed ?? amb.lastSpeed ?? 0;

      const icon = L.divIcon({
        className: 'pulsefleet-marker',
        html: `
          <div style="display:flex;align-items:center;gap:5px;background:#0D1322;border:1.5px solid ${color};border-radius:9999px;padding:3px 8px;box-shadow:0 4px 12px rgba(0,0,0,0.65);white-space:nowrap;">
            <span style="width:8px;height:8px;border-radius:9999px;background:${color};display:inline-block;"></span>
            <span style="font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:600;color:#F1F5F9;">${amb.vehicleId}</span>
          </div>
        `,
        iconSize: [86, 26],
        iconAnchor: [43, 13],
      });

      const marker = L.marker([lat, lng], { icon });
      marker.bindPopup(`
        <div style="min-width:190px;font-size:12px;line-height:1.5;">
          <div style="font-weight:600;color:#22D3EE;font-family:'JetBrains Mono',monospace;">${amb.vehicleId} · ${amb.registrationNumber}</div>
          <div style="color:#94A3B8;margin-bottom:6px;">${amb.baseStation}</div>
          <div>Status: <strong>${amb.status}</strong></div>
          <div>Mission: <strong>${amb.currentMissionStatus}</strong></div>
          <div>Speed: <strong>${speed.toFixed(1)} km/h</strong></div>
          <div>Health: <strong>${amb.healthScore.toFixed(0)}%</strong></div>
          <button id="open-${amb.vehicleId}" style="margin-top:8px;width:100%;padding:5px 8px;background:#06B6D4;color:#020617;border:none;border-radius:6px;font-weight:600;cursor:pointer;">
            Open Vehicle Details
          </button>
        </div>
      `);

      marker.on('popupopen', () => {
        const btn = document.getElementById(`open-${amb.vehicleId}`);
        if (btn) {
          btn.onclick = () => navigate(`/vehicles/${amb.vehicleId}`);
        }
      });

      marker.addTo(group);
    }
  }, [filteredAmbulances, navigate]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">Live Fleet Map</h1>
          <p className="text-sm text-slate-400">
            Real-time GPS tracking, mission telemetry, and unit dispatch status
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
        >
          <Plus className="h-4 w-4" />
          Register Ambulance
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0D1322] p-3">
        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'ACTIVE', 'DISPATCHED', 'CRITICAL', 'OFFLINE'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === tab
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200 border border-transparent'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vehicle or station..."
            className="w-full rounded-lg border border-slate-700 bg-[#070B14] py-1.5 pl-8 pr-3 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Map + Side Roster */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0D1322] lg:col-span-2">
          <div ref={mapContainerRef} className="h-[540px] w-full" />
        </div>

        <div className="flex max-h-[540px] flex-col rounded-xl border border-slate-800 bg-[#0D1322]">
          <div className="border-b border-slate-800 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-100">
              Fleet Units ({filteredAmbulances.length})
            </h2>
          </div>
          <div className="flex-1 divide-y divide-slate-800/70 overflow-y-auto">
            {filteredAmbulances.map((amb) => {
              const tel = amb.latestTelemetry;
              return (
                <button
                  key={amb.id}
                  type="button"
                  onClick={() => navigate(`/vehicles/${amb.vehicleId}`)}
                  className="w-full px-4 py-3 text-left transition-colors hover:bg-slate-800/40"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-semibold text-cyan-300">
                      {amb.vehicleId}
                    </span>
                    <StatusBadge value={amb.status} />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {amb.registrationNumber} · {amb.baseStation}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <StatusBadge value={amb.currentMissionStatus} />
                    <span className="font-mono text-slate-300">
                      {(tel?.speed ?? amb.lastSpeed ?? 0).toFixed(0)} km/h · Health{' '}
                      {amb.healthScore.toFixed(0)}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <RegisterAmbulanceModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
