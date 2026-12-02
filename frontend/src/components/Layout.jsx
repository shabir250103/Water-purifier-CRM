import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import apiClient from '../api/client';
import {
  Droplets, LayoutDashboard, Users, FlaskConical, Package, Target, MessageSquare,
  FileSpreadsheet, ShoppingCart, Warehouse, Truck, Wrench, Cpu, ShieldCheck,
  BellRing, Receipt, CreditCard, BarChart3, UserCog, History, LogOut, Menu, X, Bell,
  ClipboardList, AlertTriangle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Layout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  const role = user?.role || 'office_staff';
  const isAdmin = user?.is_superuser || ['super_admin', 'admin'].includes(role);

  const navGroups = [
    {
      title: 'Overview',
      items: [
        { to: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ['*'] },
      ],
    },
    {
      title: 'CRM & Sales',
      items: [
        { to: '/customers', label: 'Customers & Sites', icon: Users, roles: ['super_admin', 'admin', 'sales_executive', 'office_staff', 'service_manager'] },
        { to: '/water-tests', label: 'Water Quality Tests', icon: FlaskConical, roles: ['super_admin', 'admin', 'sales_executive', 'office_staff', 'service_manager', 'technician'] },
        { to: '/leads', label: 'Leads', icon: Target, roles: ['super_admin', 'admin', 'sales_executive', 'office_staff'] },
        { to: '/enquiries', label: 'Enquiries', icon: MessageSquare, roles: ['super_admin', 'admin', 'sales_executive', 'office_staff'] },
        { to: '/quotations', label: 'Quotations', icon: FileSpreadsheet, roles: ['super_admin', 'admin', 'sales_executive', 'office_staff'] },
        { to: '/sales-orders', label: 'Sales Orders', icon: ShoppingCart, roles: ['super_admin', 'admin', 'sales_executive', 'office_staff'] },
      ],
    },
    {
      title: 'Catalogue & Inventory',
      items: [
        { to: '/products', label: 'Purifier Catalogue', icon: Package, roles: ['super_admin', 'admin', 'sales_executive', 'office_staff', 'inventory_manager', 'service_manager'] },
        { to: '/inventory', label: 'Warehouse Stock', icon: Warehouse, roles: ['super_admin', 'admin', 'inventory_manager'] },
        { to: '/technician-stock', label: 'Technician Van Stock', icon: Truck, roles: ['technician', 'service_manager'] },
      ],
    },
    {
      title: 'Field Service & AMC',
      items: [
        { to: '/installations', label: 'Installations', icon: Wrench, roles: ['super_admin', 'admin', 'office_staff', 'service_manager', 'technician'] },
        { to: '/equipment', label: 'Equipment & Serials', icon: Cpu, roles: ['super_admin', 'admin', 'office_staff', 'service_manager', 'technician'] },
        { to: '/service-calls', label: 'Service Tickets', icon: Wrench, roles: ['super_admin', 'admin', 'office_staff', 'service_manager', 'technician'] },
        { to: '/amc-contracts', label: 'AMC Contracts', icon: ShieldCheck, roles: ['super_admin', 'admin', 'office_staff', 'service_manager', 'sales_executive'] },
        { to: '/service-reminders', label: 'Service Reminders', icon: BellRing, roles: ['super_admin', 'admin', 'office_staff', 'service_manager', 'technician'] },
        { to: '/warranty-claims', label: 'Warranty Claims', icon: AlertTriangle, roles: ['super_admin', 'admin', 'office_staff', 'service_manager'] },
        { to: '/maintenance', label: 'Maintenance Planner', icon: ClipboardList, roles: ['super_admin', 'admin', 'office_staff', 'service_manager'] },
      ],
    },
    {
      title: 'Finance & Analytics',
      items: [
        { to: '/finance', label: 'Invoices', icon: Receipt, roles: ['super_admin', 'admin', 'accountant', 'office_staff'] },
        { to: '/payments', label: 'Payments', icon: CreditCard, roles: ['super_admin', 'admin', 'accountant', 'office_staff'] },
        { to: '/reports', label: 'Reports', icon: BarChart3, roles: ['super_admin', 'admin', 'accountant', 'service_manager', 'inventory_manager'] },
      ],
    },
    {
      title: 'Administration',
      items: [
        { to: '/users', label: 'Users', icon: UserCog, roles: ['super_admin', 'admin'] },
        { to: '/audit-logs', label: 'Audit Logs', icon: History, roles: ['super_admin', 'admin'] },
      ],
    },
  ];

  useEffect(() => {
    apiClient.get('/notifications/')
      .then((res) => setNotifications(Array.isArray(res.data) ? res.data : res.data.results || []))
      .catch(() => setNotifications([]));
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-blue-950 text-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-blue-900 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-500 text-white shadow-sm">
              <Droplets className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-wide text-white">AVRINA ERP</span>
              <span className="block text-[10px] font-medium uppercase tracking-widest text-teal-300">
                Water Purifier Systems
              </span>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="text-blue-200 lg:hidden">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {navGroups.map((group) => {
            const visibleItems = group.items.filter((item) => isAdmin || item.roles.includes('*') || item.roles.includes(role));
            if (visibleItems.length === 0) return null;
            return (
              <div key={group.title}>
                <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-blue-300/60">
                  {group.title}
                </p>
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === '/'}
                        onClick={() => setSidebarOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                            isActive
                              ? 'bg-teal-600 text-white shadow-sm'
                              : 'text-blue-100/80 hover:bg-blue-900/60 hover:text-white'
                          }`
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-blue-900 p-4">
          <div className="mb-3 rounded-lg bg-blue-900/50 p-3">
            <p className="text-xs font-semibold text-white truncate">{user?.username || 'User'}</p>
            <p className="text-[11px] text-teal-300 capitalize">{user?.role_display || role.replace('_', ' ')}</p>
            {user?.branch_name && (
              <p className="mt-0.5 text-[10px] text-blue-200/70">{user.branch_name}</p>
            )}
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-blue-800 bg-blue-900/40 px-3 py-2 text-xs font-medium text-blue-100 hover:bg-red-600 hover:border-red-600 hover:text-white transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-sm font-semibold text-slate-800 sm:text-base">
              Water Purifier Business ERP
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800 border border-teal-200 sm:inline-flex">
              {user?.role_display || role.replace('_', ' ')}
            </span>
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((open) => !open)}
                className="relative rounded-full p-2 text-slate-500 hover:bg-slate-100"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-red-500" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-lg border border-slate-200 bg-white p-2 shadow-lg">
                  <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Notifications</p>
                  {notifications.length === 0 ? (
                    <p className="px-2 py-3 text-sm text-slate-500">No notifications yet.</p>
                  ) : (
                    <ul className="max-h-72 overflow-y-auto">
                      {notifications.slice(0, 8).map((n) => (
                        <li key={n.id} className="border-t border-slate-100 px-2 py-2">
                          <p className="text-sm font-medium text-slate-800">{n.title}</p>
                          <p className="text-xs text-slate-500">{n.message}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
