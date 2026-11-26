import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, TrendingUp, Cpu, Wrench, ShieldCheck, AlertTriangle,
  CalendarCheck, PackageCheck, IndianRupee
} from 'lucide-react';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { DashboardCard } from '../components/ui/DashboardCard';

export const Dashboard = () => {
  const { user, isTechnician } = useAuth();
  const navigate = useNavigate();
  const [cards, setCards] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get('/dashboard/summary/')
      .then((res) => setCards(res.data.cards || {}))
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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Executive Business Overview</h2>
        <p className="text-sm text-slate-500">Real-time metrics across sales, installations, service, and inventory.</p>
      </div>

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
          onClick={() => navigate('/sales')}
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <DashboardCard
          title="AMC Expiring Soon (30d)"
          value={cards.amc_expiring_soon ?? 0}
          icon={ShieldCheck}
          color="amber"
          onClick={() => navigate('/amc')}
        />
        <DashboardCard
          title="Warranty Expiring (30d)"
          value={cards.warranty_expiring_soon ?? 0}
          icon={TrendingUp}
          color="blue"
          onClick={() => navigate('/amc')}
        />
        <DashboardCard
          title="Low Stock Alerts"
          value={cards.low_stock_items ?? 0}
          icon={AlertTriangle}
          color="red"
          onClick={() => navigate('/inventory')}
        />
      </div>
    </div>
  );
};
