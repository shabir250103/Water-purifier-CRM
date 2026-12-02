import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Customers } from './pages/Customers';
import { WaterTests } from './pages/WaterTests';
import { Products } from './pages/Products';
import { Leads } from './pages/Leads';
import { Enquiries } from './pages/Enquiries';
import { Quotations } from './pages/Quotations';
import { SalesOrders } from './pages/SalesOrders';
import { Inventory } from './pages/Inventory';
import { TechnicianStock } from './pages/TechnicianStock';
import { Installations } from './pages/Installations';
import { Equipment } from './pages/Equipment';
import { ServiceCalls } from './pages/ServiceCalls';
import { AMCContracts } from './pages/AMCContracts';
import { Sales } from './pages/Sales';
import { ServiceReminders } from './pages/ServiceReminders';
import { WarrantyClaims } from './pages/WarrantyClaims';
import { Maintenance } from './pages/Maintenance';
import { Finance } from './pages/Finance';
import { Payments } from './pages/Payments';
import { Reports } from './pages/Reports';
import { Users } from './pages/Users';
import { AuditLogs } from './pages/AuditLogs';

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
};

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/admin-signin" element={<Login />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="admin-dashboard" element={<Dashboard />} />
            <Route path="customers" element={<Customers />} />
            <Route path="water-tests" element={<WaterTests />} />
            <Route path="products" element={<Products />} />
            <Route path="leads" element={<Leads />} />
            <Route path="enquiries" element={<Enquiries />} />
            <Route path="quotations" element={<Quotations />} />
            <Route path="sales" element={<Sales />} />
            <Route path="sales-orders" element={<SalesOrders />} />
            <Route path="inventory" element={<Inventory />} />
            <Route path="technician-stock" element={<TechnicianStock />} />
            <Route path="installations" element={<Installations />} />
            <Route path="equipment" element={<Equipment />} />
            <Route path="service-calls" element={<ServiceCalls />} />
            <Route path="amc" element={<Navigate to="/amc-contracts" replace />} />
            <Route path="amc-contracts" element={<AMCContracts />} />
            <Route path="service-reminders" element={<ServiceReminders />} />
            <Route path="warranty-claims" element={<WarrantyClaims />} />
            <Route path="maintenance" element={<Maintenance />} />
            <Route path="finance" element={<Finance />} />
            <Route path="payments" element={<Payments />} />
            <Route path="reports" element={<Reports />} />
            <Route path="users" element={<Users />} />
            <Route path="audit-logs" element={<AuditLogs />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
