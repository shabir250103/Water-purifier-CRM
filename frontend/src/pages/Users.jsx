import React, { useEffect, useState } from 'react';
import { Plus, Power, Pencil } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

const EMPTY_USER = { username: '', first_name: '', last_name: '', email: '', phone: '', password: '', role: 'office_staff', branch: '' };

export const Users = () => {
  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [logs, setLogs] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_USER);

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      apiClient.get('/users/').catch(() => ({ data: [] })),
      apiClient.get('/audit-logs/').catch(() => ({ data: [] })),
      apiClient.get('/branches/').catch(() => ({ data: [] })),
    ])
      .then(([uRes, lRes, bRes]) => {
        setUsers(Array.isArray(uRes.data) ? uRes.data : uRes.data.results || []);
        setLogs(Array.isArray(lRes.data) ? lRes.data : lRes.data.results || []);
        setBranches(Array.isArray(bRes.data) ? bRes.data : bRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_USER);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditingId(row.id);
    setForm({
      username: row.username || '',
      first_name: row.first_name || '',
      last_name: row.last_name || '',
      email: row.email || '',
      phone: row.phone || '',
      password: '',
      role: row.role || 'office_staff',
      branch: row.branch || '',
    });
    setModalOpen(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    const payload = { ...form, branch: form.branch || null };
    if (editingId) {
      if (!payload.password) delete payload.password;
      await apiClient.patch(`/users/${editingId}/`, payload);
    } else {
      await apiClient.post('/users/', payload);
    }
    setModalOpen(false);
    fetchAll();
  };

  const handleToggle = async (id) => {
    await apiClient.post(`/users/${id}/toggle_active/`);
    fetchAll();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">User Management & Audit Logs</h2>
          <p className="text-sm text-slate-500">Manage role-based access control across all 8 ERP roles and review security audit trails.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 bg-white p-1">
            {['users', 'audit'].map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${tab === t ? 'bg-blue-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {t === 'audit' ? 'Audit Logs' : 'Users'}
              </button>
            ))}
          </div>
          <button onClick={openCreate} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800">
            <Plus className="h-4 w-4" /> New User
          </button>
        </div>
      </div>

      {tab === 'users' && (
        <DataTable
          loading={loading}
          data={users.filter((u) => !roleFilter || u.role === roleFilter)}
          searchPlaceholder="Search users by username, email..."
          filters={[
            {
              label: 'All Roles',
              value: roleFilter,
              onChange: setRoleFilter,
              options: [
                { value: 'super_admin', label: 'Super Admin' },
                { value: 'admin', label: 'Admin' },
                { value: 'sales_executive', label: 'Sales Executive' },
                { value: 'office_staff', label: 'Office Staff' },
                { value: 'inventory_manager', label: 'Inventory Manager' },
                { value: 'service_manager', label: 'Service Manager' },
                { value: 'technician', label: 'Technician' },
                { value: 'accountant', label: 'Accountant' },
              ],
            },
          ]}
          columns={[
            { header: 'Username', accessor: 'username', render: (r) => <span className="font-semibold text-slate-900">{r.username}</span> },
            { header: 'Full Name', accessor: 'first_name', render: (r) => `${r.first_name || ''} ${r.last_name || ''}`.trim() || '-' },
            { header: 'Email', accessor: 'email' },
            { header: 'Role', accessor: 'role_display', render: (r) => <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-900">{r.role_display || r.role}</span> },
            { header: 'Branch', accessor: 'branch_name', render: (r) => r.branch_name || '-' },
            { header: 'Status', accessor: 'is_active', render: (r) => <StatusBadge status={r.is_active ? 'active' : 'inactive'} /> },
            {
              header: 'Actions',
              accessor: 'id',
              render: (r) => (
                <div className="flex items-center gap-1.5">
                  <button onClick={() => openEdit(r)} title="Edit User" className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-800 hover:bg-blue-100">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => handleToggle(r.id)} className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100">
                    <Power className="h-3 w-3" /> {r.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              ),
            },
          ]}
        />
      )}

      {tab === 'audit' && (
        <DataTable
          loading={loading}
          data={logs}
          columns={[
            { header: 'Timestamp', accessor: 'timestamp', render: (r) => new Date(r.timestamp).toLocaleString() },
            { header: 'User', accessor: 'user_name', render: (r) => r.user_name || 'System' },
            { header: 'Action', accessor: 'action', render: (r) => <StatusBadge status={r.action} /> },
            { header: 'Model', accessor: 'model_name' },
            { header: 'Object ID', accessor: 'object_id' },
          ]}
        />
      )}

      <FormModal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? `Edit User — ${form.username}` : 'Create ERP User'} maxWidth="max-w-xl">
        <form onSubmit={handleSaveUser} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Username *</label>
              <input required disabled={!!editingId} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Role *</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="super_admin">Super Admin</option>
                <option value="admin">Admin</option>
                <option value="sales_executive">Sales Executive</option>
                <option value="office_staff">Office Staff</option>
                <option value="inventory_manager">Inventory Manager</option>
                <option value="service_manager">Service Manager</option>
                <option value="technician">Technician</option>
                <option value="accountant">Accountant</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">First Name</label>
              <input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Last Name</label>
              <input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Branch</label>
              <select value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">All / Head Office</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                {editingId ? 'New Password (optional)' : 'Password *'}
              </label>
              <input type="password" required={!editingId} minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={editingId ? 'Leave blank to keep' : ''} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-5 py-2 text-sm font-semibold text-white">
              {editingId ? 'Update User' : 'Create User'}
            </button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
