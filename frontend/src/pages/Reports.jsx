import React, { useEffect, useState } from 'react';
import apiClient from '../api/client';
import { DashboardCard } from '../components/ui/DashboardCard';
import { IndianRupee, Wrench, Warehouse, ShieldCheck } from 'lucide-react';

export const Reports = () => {
  const [sales, setSales] = useState({});
  const [service, setService] = useState({});
  const [inventory, setInventory] = useState({});
  const [amc, setAmc] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiClient.get('/reports/sales/').catch(() => ({ data: {} })),
      apiClient.get('/reports/service/').catch(() => ({ data: {} })),
      apiClient.get('/reports/inventory/').catch(() => ({ data: {} })),
      apiClient.get('/reports/amc/').catch(() => ({ data: {} })),
    ])
      .then(([s, sv, inv, a]) => {
        setSales(s.data);
        setService(sv.data);
        setInventory(inv.data);
        setAmc(a.data);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-6 text-sm text-slate-500">Generating real-time ERP reports...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Business Analytics & Reports</h2>
        <p className="text-sm text-slate-500">Live operational summaries computed directly from transactional records.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardCard title="Total Sales Orders" value={sales.total_orders ?? 0} subtitle={`Revenue: ₹${Number(sales.total_revenue || 0).toLocaleString()}`} icon={IndianRupee} color="emerald" />
        <DashboardCard title="Total Service Tickets" value={service.total_tickets ?? 0} icon={Wrench} color="blue" />
        <DashboardCard title="Warehouse SKUs" value={inventory.total_sku_locations ?? 0} subtitle={`${inventory.low_stock_count ?? 0} low stock`} icon={Warehouse} color="amber" />
        <DashboardCard title="Active AMC Contracts" value={amc.active_contracts ?? 0} subtitle={`Total Value: ₹${Number(amc.total_amc_value || 0).toLocaleString()}`} icon={ShieldCheck} color="teal" />
      </div>
    </div>
  );
};
