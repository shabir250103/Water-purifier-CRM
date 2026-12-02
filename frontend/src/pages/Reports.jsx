import React, { useEffect, useState } from 'react';
import { IndianRupee, Wrench, Warehouse, ShieldCheck, Download } from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from 'recharts';
import apiClient from '../api/client';
import { DashboardCard } from '../components/ui/DashboardCard';

const COLORS = ['#1e3a8a', '#0d9488', '#2563eb', '#f59e0b', '#10b981', '#ef4444'];

const exportToCsv = (filename, rows) => {
  if (!rows || rows.length === 0) return;
  const keys = Object.keys(rows[0]);
  const csv = [
    keys.join(','),
    ...rows.map((r) => keys.map((k) => `"${String(r[k] ?? '').replace(/"/g, '""')}"`).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

export const Reports = () => {
  const [sales, setSales] = useState({});
  const [service, setService] = useState({});
  const [inventory, setInventory] = useState({});
  const [technicians, setTechnicians] = useState([]);
  const [amc, setAmc] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiClient.get('/reports/sales/').catch(() => ({ data: {} })),
      apiClient.get('/reports/service/').catch(() => ({ data: {} })),
      apiClient.get('/reports/inventory/').catch(() => ({ data: {} })),
      apiClient.get('/reports/technicians/').catch(() => ({ data: { technicians: [] } })),
      apiClient.get('/reports/amc/').catch(() => ({ data: {} })),
    ])
      .then(([s, sv, inv, tech, a]) => {
        setSales(s.data);
        setService(sv.data);
        setInventory(inv.data);
        setTechnicians(tech.data.technicians || []);
        setAmc(a.data);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-6 text-sm text-slate-500">Generating real-time ERP reports...</div>;

  const serviceStatusData = (service.by_status || []).map((x) => ({
    name: String(x.workflow_status || 'NEW').replace(/_/g, ' '),
    value: x.count,
  }));

  const serviceCategoryData = (service.by_category || []).map((x) => ({
    category: String(x.service_category || 'repair').replace(/_/g, ' '),
    tickets: x.count,
  }));

  const stockChartData = (inventory.items || []).slice(0, 10).map((item) => ({
    sku: item.product_code,
    available: Number(item.available_quantity || 0),
    minLevel: Number(item.min_stock_level || 0),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Business Analytics & Reports</h2>
          <p className="text-sm text-slate-500">Live operational charts, performance bars, and CSV exports from actual database records.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => exportToCsv('sales_report.csv', (sales.orders || []).map((o) => ({
              sales_order_num: o.sales_order_num,
              customer_name: o.customer_name,
              doc_date: o.doc_date,
              grand_total: o.grand_total,
              payment_status: o.payment_status,
              status: o.status,
            })))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Export Sales CSV
          </button>
          <button
            onClick={() => exportToCsv('inventory_report.csv', (inventory.items || []).map((i) => ({
              product_code: i.product_code,
              product_name: i.product_name,
              warehouse_name: i.warehouse_name,
              quantity: i.quantity,
              available_quantity: i.available_quantity,
              min_stock_level: i.min_stock_level,
            })))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Export Inventory CSV
          </button>
          <button
            onClick={() => exportToCsv('technician_report.csv', technicians)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Download className="h-3.5 w-3.5" /> Export Technicians CSV
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardCard title="Total Sales Orders" value={sales.total_orders ?? 0} subtitle={`Revenue: ₹${Number(sales.total_revenue || 0).toLocaleString()}`} icon={IndianRupee} color="emerald" />
        <DashboardCard title="Total Service Tickets" value={service.total_tickets ?? 0} icon={Wrench} color="blue" />
        <DashboardCard title="Warehouse SKUs" value={inventory.total_sku_locations ?? 0} subtitle={`${inventory.low_stock_count ?? 0} low stock`} icon={Warehouse} color="amber" />
        <DashboardCard title="Active AMC Contracts" value={amc.active_contracts ?? 0} subtitle={`Total Value: ₹${Number(amc.total_amc_value || 0).toLocaleString()}`} icon={ShieldCheck} color="teal" />
      </div>

      {/* Visual Report Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900">Technician Performance Report</h3>
          <p className="mb-4 text-xs text-slate-500">Completed jobs vs active assigned jobs</p>
          {technicians.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-400">No technician data available.</div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={technicians}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="completed_jobs" name="Completed Jobs" fill="#0d9488" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="active_jobs" name="Active Jobs" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900">Warehouse Stock vs Minimum Threshold</h3>
          <p className="mb-4 text-xs text-slate-500">Available units compared against reorder threshold</p>
          {stockChartData.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-400">No warehouse stock records available.</div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stockChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="sku" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="available" name="Available Stock" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="minLevel" name="Min Stock Level" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900">Service Tickets by Category</h3>
          <p className="mb-4 text-xs text-slate-500">Volume by water purifier service type</p>
          {serviceCategoryData.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-400">No service tickets recorded.</div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={serviceCategoryData} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis type="category" dataKey="category" width={120} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="tickets" name="Tickets" fill="#0d9488" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900">Service Tickets by Status</h3>
          <p className="mb-4 text-xs text-slate-500">Ticket resolution distribution</p>
          {serviceStatusData.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-400">No service status data available.</div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={serviceStatusData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3}>
                    {serviceStatusData.map((_, idx) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
