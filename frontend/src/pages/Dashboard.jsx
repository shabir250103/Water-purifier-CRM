import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, TrendingUp, Cpu, Wrench, ShieldCheck, AlertTriangle,
  CalendarCheck, PackageCheck, IndianRupee
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from 'recharts';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { DashboardCard } from '../components/ui/DashboardCard';

const CHART_COLORS = ['#1e3a8a', '#0d9488', '#2563eb', '#f59e0b', '#10b981', '#6366f1'];

const ChartCard = ({ title, subtitle, children, empty = false }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="mb-4">
      <h3 className="text-sm font-bold text-slate-900">{title}</h3>
      {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
    </div>
    {empty ? (
      <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 text-xs text-slate-400">
        No transactional data recorded yet for this chart.
      </div>
    ) : (
      <div className="h-64 w-full">{children}</div>
    )}
  </div>
);

export const Dashboard = () => {
  const { user, isTechnician } = useAuth();
  const navigate = useNavigate();
  const [cards, setCards] = useState({});
  const [charts, setCharts] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get('/dashboard/summary/')
      .then((res) => {
        setCards(res.data.cards || {});
        setCharts(res.data.charts || {});
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-6 text-sm text-slate-500">Loading ERP dashboard metrics...</div>;
  }

  if (isTechnician) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Technician Field Workspace</h2>
          <p className="text-sm text-slate-500">Welcome back, {user?.first_name || user?.username}. Here is your daily field overview.</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <DashboardCard
            title="Today's Service Visits"
            value={cards.todays_service_visits ?? 0}
            icon={CalendarCheck}
            color="teal"
            onClick={() => navigate('/service-calls')}
          />
          <DashboardCard
            title="Open Assigned Tickets"
            value={cards.open_service_tickets ?? 0}
            icon={Wrench}
            color="blue"
            onClick={() => navigate('/service-calls')}
          />
          <DashboardCard
            title="Pending Installations"
            value={cards.pending_installations ?? 0}
            icon={PackageCheck}
            color="amber"
            onClick={() => navigate('/installations')}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            onClick={() => navigate('/service-calls')}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-900 p-4 text-sm font-semibold text-white shadow-sm hover:bg-blue-800"
          >
            <Wrench className="h-5 w-5" />
            <span>Open My Service Jobs</span>
          </button>
          <button
            onClick={() => navigate('/inventory')}
            className="flex items-center justify-center gap-2 rounded-xl bg-teal-600 p-4 text-sm font-semibold text-white shadow-sm hover:bg-teal-700"
          >
            <PackageCheck className="h-5 w-5" />
            <span>View My Van Spare Parts</span>
          </button>
        </div>
      </div>
    );
  }

  const revenueData = charts.monthly_revenue || [];
  const serviceStatusData = charts.service_by_status || [];
  const serviceCategoryData = charts.service_by_category || [];
  const techPerfData = charts.technician_performance || [];
  const customerCatData = charts.customer_by_category || [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Executive Business Overview</h2>
        <p className="text-sm text-slate-500">Real-time analytics across water purifier sales, installations, service, and inventory.</p>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardCard
          title="Total Customers"
          value={cards.total_customers ?? 0}
          subtitle={`${cards.new_customers_this_month ?? 0} new this month`}
          icon={Users}
          color="blue"
          onClick={() => navigate('/customers')}
        />
        <DashboardCard
          title="Total Sales"
          value={`₹${Number(cards.total_sales || 0).toLocaleString()}`}
          subtitle={`Monthly Revenue: ₹${Number(cards.monthly_revenue || 0).toLocaleString()}`}
          icon={IndianRupee}
          color="emerald"
          onClick={() => navigate('/sales-orders')}
        />
        <DashboardCard
          title="Active Equipment"
          value={cards.active_equipment ?? 0}
          subtitle={`${cards.pending_installations ?? 0} pending installations`}
          icon={Cpu}
          color="teal"
          onClick={() => navigate('/installations')}
        />
        <DashboardCard
          title="Open Service Tickets"
          value={cards.open_service_tickets ?? 0}
          subtitle={`${cards.todays_service_visits ?? 0} scheduled today`}
          icon={Wrench}
          color="amber"
          onClick={() => navigate('/service-calls')}
        />
      </div>

      {/* Secondary Alert KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <DashboardCard
          title="AMC Expiring Soon (30d)"
          value={cards.amc_expiring_soon ?? 0}
          icon={ShieldCheck}
          color="amber"
          onClick={() => navigate('/amc-contracts')}
        />
        <DashboardCard
          title="Warranty Expiring (30d)"
          value={cards.warranty_expiring_soon ?? 0}
          icon={TrendingUp}
          color="blue"
          onClick={() => navigate('/warranty-claims')}
        />
        <DashboardCard
          title="Low Stock Alerts"
          value={cards.low_stock_items ?? 0}
          icon={AlertTriangle}
          color="red"
          onClick={() => navigate('/inventory')}
        />
      </div>

      {/* Charts Grid Row 1 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCard
          title="Monthly Revenue Trend"
          subtitle="Invoiced revenue across recent months (₹)"
          empty={revenueData.length === 0}
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={revenueData}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0d9488" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} />
              <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
              <Tooltip formatter={(val) => `₹${Number(val).toLocaleString()}`} />
              <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#0d9488" strokeWidth={2.5} fill="url(#revGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Service Tickets by Category"
          subtitle="Distribution of repairs, filter replacements & maintenance"
          empty={serviceCategoryData.length === 0}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={serviceCategoryData} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
              <YAxis type="category" dataKey="category" width={120} tick={{ fontSize: 11, fill: '#475569' }} />
              <Tooltip />
              <Bar dataKey="count" name="Tickets" fill="#1e3a8a" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Charts Grid Row 2 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <ChartCard
          title="Technician Workload & Completion"
          subtitle="Completed vs active jobs per technician"
          empty={techPerfData.length === 0}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={techPerfData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="completed" name="Completed" fill="#0d9488" radius={[4, 4, 0, 0]} />
              <Bar dataKey="active" name="Active" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Service Tickets by Status"
          subtitle="Current pipeline breakdown"
          empty={serviceStatusData.length === 0}
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={serviceStatusData}
                dataKey="count"
                nameKey="status"
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={80}
                paddingAngle={3}
              >
                {serviceStatusData.map((_, idx) => (
                  <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Customers by Segment"
          subtitle="Residential, commercial, hospital & industrial mix"
          empty={customerCatData.length === 0}
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={customerCatData}
                dataKey="count"
                nameKey="category"
                cx="50%"
                cy="50%"
                outerRadius={80}
              >
                {customerCatData.map((_, idx) => (
                  <Cell key={idx} fill={CHART_COLORS[(idx + 1) % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
};
