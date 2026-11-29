import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { FleetProvider } from './context/FleetContext';
import { AlertsCenterPage } from './pages/AlertsCenterPage';
import { LiveFleetPage } from './pages/LiveFleetPage';
import { LoginPage } from './pages/LoginPage';
import { MaintenancePage } from './pages/MaintenancePage';
import { OverviewPage } from './pages/OverviewPage';
import { SystemMonitoringPage } from './pages/SystemMonitoringPage';
import { VehicleDetailsPage } from './pages/VehicleDetailsPage';

function ProtectedRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070B14] text-sm text-slate-400">
        Initializing PulseFleet Command Console...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <FleetProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/fleet" element={<LiveFleetPage />} />
          <Route path="/vehicles" element={<VehicleDetailsPage />} />
          <Route path="/vehicles/:vehicleId" element={<VehicleDetailsPage />} />
          <Route path="/alerts" element={<AlertsCenterPage />} />
          <Route path="/maintenance" element={<MaintenancePage />} />
          <Route path="/system" element={<SystemMonitoringPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </FleetProvider>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ProtectedRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
