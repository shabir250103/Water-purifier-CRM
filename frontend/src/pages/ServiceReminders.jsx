import React, { useEffect, useState } from 'react';
import { Plus, Pencil, BellRing, CheckCircle, Clock, AlertTriangle } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

const EMPTY_FORM = {
  customer: '', equipment: '', reminder_type: 'FILTER_DUE',
  due_date: '', notes: '', status: 'PENDING',
};

export const ServiceReminders = () => {
  const [reminders, setReminders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      apiClient.get('/service-reminders/').catch(() => ({ data: [] })),
      apiClient.get('/customers/').catch(() => ({ data: [] })),
      apiClient.get('/equipment/').catch(() => ({ data: [] })),
    ])
      .then(([rRes, cRes, eqRes]) => {
        setReminders(Array.isArray(rRes.data) ? rRes.data : rRes.data.results || []);
        setCustomers(Array.isArray(cRes.data) ? cRes.data : cRes.data.results || []);
        setEquipment(Array.isArray(eqRes.data) ? eqRes.data : eqRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, []);

  const openEdit = (row) => {
    setEditingId(row.id);
    setForm({
      customer: row.customer || '',
      equipment: row.equipment || '',
      reminder_type: row.reminder_type || 'Filter Change',
      due_date: row.due_date || '',
      notes: row.notes || '',
      status: row.status || 'PENDING',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form, equipment: form.equipment || null };
      if (editingId) {
        await apiClient.patch(`/service-reminders/${editingId}/`, payload);
        setMsg('Reminder updated.');
      } else {
        await apiClient.post('/service-reminders/', payload);
        setMsg('Reminder scheduled.');
      }
      setModalOpen(false);
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Failed to save reminder.');
    }
  };

  const handleMarkDone = async (id) => {
    try {
      await apiClient.patch(`/service-reminders/${id}/`, { status: 'COMPLETED' });
      setMsg('Reminder marked as completed.');
      fetchAll();
    } catch (err) {
      setMsg('Failed to update reminder.');
    }
  };

  const filtered = reminders.filter(r =>
    (!statusFilter || r.status === statusFilter) &&
    (!typeFilter || r.reminder_type === typeFilter)
  );
  // KPI cards — status is UPPERCASE from API (PENDING, SENT, COMPLETED, DISMISSED)
  const pending = reminders.filter(r => r.status === 'PENDING' || r.status === 'SENT').length;
  const overdue = reminders.filter(r => {
    if (!r.due_date || r.status === 'COMPLETED' || r.status === 'DISMISSED') return false;
    return new Date(r.due_date) < new Date();
  }).length;
  const dueThisWeek = reminders.filter(r => {
    if (!r.due_date || r.status === 'COMPLETED' || r.status === 'DISMISSED') return false;
    const days = (new Date(r.due_date) - new Date()) / (1000 * 60 * 60 * 24);
    return days >= 0 && days <= 7;
  }).length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Service Reminders</h2>
          <p className="text-sm text-slate-500">Schedule and track filter changes, annual service visits, and preventive maintenance alerts.</p>
        </div>
        <button
          onClick={() => { setEditingId(null); setForm(EMPTY_FORM); setModalOpen(true); }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
        >
          <Plus className="h-4 w-4" /> New Reminder
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-100 p-2.5"><Clock className="h-5 w-5 text-blue-700" /></div>
            <div>
              <p className="text-xs text-slate-500">Pending</p>
              <p className="text-2xl font-bold text-slate-900">{pending}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-orange-200 bg-orange-50 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-orange-100 p-2.5"><BellRing className="h-5 w-5 text-orange-700" /></div>
            <div>
              <p className="text-xs text-orange-700">Due This Week</p>
              <p className="text-2xl font-bold text-orange-800">{dueThisWeek}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-red-100 p-2.5"><AlertTriangle className="h-5 w-5 text-red-700" /></div>
            <div>
              <p className="text-xs text-red-700">Overdue</p>
              <p className="text-2xl font-bold text-red-800">{overdue}</p>
            </div>
          </div>
        </div>
      </div>

      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{msg}</div>}

      <DataTable
        loading={loading}
        data={filtered}
        searchPlaceholder="Search by customer, type..."
        filters={[
          {
            label: 'All Statuses',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: 'PENDING', label: 'Pending' },
              { value: 'SENT', label: 'Sent' },
              { value: 'COMPLETED', label: 'Completed' },
              { value: 'DISMISSED', label: 'Dismissed' },
            ],
          },
          {
            label: 'All Types',
            value: typeFilter,
            onChange: setTypeFilter,
            options: [
              { value: 'FILTER_DUE', label: 'Filter Replacement Due' },
              { value: 'AMC_EXPIRY', label: 'AMC Expiry Approaching' },
              { value: 'WARRANTY_EXPIRY', label: 'Warranty Expiry' },
              { value: 'ROUTINE_SERVICE', label: 'Routine / Preventive' },
            ],
          },
        ]}
        columns={[
          {
            header: 'Customer', accessor: 'customer_name',
            render: (r) => <span className="font-medium text-slate-900">{r.customer_name || r.customer}</span>,
          },
          {
            header: 'Type', accessor: 'reminder_type',
            render: (r) => (
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800">
                <BellRing className="h-3 w-3" />{r.reminder_type}
              </span>
            ),
          },
          {
            header: 'Equipment', accessor: 'equipment',
            render: (r) => r.equipment_serial || r.equipment || '-',
          },
          {
            header: 'Due Date', accessor: 'due_date',
            render: (r) => {
              if (!r.due_date) return '-';
              const days = Math.ceil((new Date(r.due_date) - new Date()) / (1000 * 60 * 60 * 24));
              const isOverdue = days < 0 && r.status !== 'COMPLETED' && r.status !== 'DISMISSED';
              const isSoon = days >= 0 && days <= 7 && r.status !== 'COMPLETED' && r.status !== 'DISMISSED';
              return (
                <span className={`text-sm font-medium ${isOverdue ? 'text-red-600' : isSoon ? 'text-orange-600' : 'text-slate-700'}`}>
                  {new Date(r.due_date).toLocaleDateString('en-IN')}
                  {isOverdue && <span className="ml-1 text-xs text-red-500">({Math.abs(days)}d overdue)</span>}
                  {isSoon && <span className="ml-1 text-xs text-orange-500">(in {days}d)</span>}
                </span>
              );
            },
          },
          { header: 'Notes', accessor: 'notes', render: (r) => r.notes || '-' },
          {
            header: 'Status', accessor: 'status',
            render: (r) => <StatusBadge status={r.status || 'pending'} />,
          },
          {
            header: 'Actions', accessor: 'id',
            render: (r) => (
              <div className="flex items-center gap-1.5">
                <button onClick={() => openEdit(r)} title="Edit" className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-800 hover:bg-blue-100">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                {r.status !== 'COMPLETED' && r.status !== 'DISMISSED' && (
                  <button onClick={() => handleMarkDone(r.id)} className="inline-flex items-center gap-1 rounded-lg bg-green-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-green-700">
                    <CheckCircle className="h-3.5 w-3.5" /> Done
                  </button>
                )}
              </div>
            ),
          },
        ]}
      />

      <FormModal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Reminder' : 'Schedule Service Reminder'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Customer *</label>
              <select required value={form.customer} onChange={e => setForm({ ...form, customer: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500">
                <option value="">Select Customer</option>
                {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Equipment (Serial)</label>
              <select value={form.equipment} onChange={e => setForm({ ...form, equipment: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500">
                <option value="">Select Equipment (optional)</option>
                {equipment.map(eq => <option key={eq.id} value={eq.id}>{eq.serial_number}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Reminder Type *</label>
              <select required value={form.reminder_type} onChange={e => setForm({ ...form, reminder_type: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500">
                <option value="FILTER_DUE">Filter Replacement Due</option>
                <option value="AMC_EXPIRY">AMC Expiry Approaching</option>
                <option value="WARRANTY_EXPIRY">Warranty Expiry Approaching</option>
                <option value="ROUTINE_SERVICE">Routine Preventive Maintenance</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Due Date *</label>
              <input type="date" required value={form.due_date} onChange={e => setForm({ ...form, due_date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500" />
            </div>
          </div>

          {editingId && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Status</label>
              <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500">
                <option value="PENDING">Pending</option>
                <option value="SENT">Sent</option>
                <option value="COMPLETED">Completed</option>
                <option value="DISMISSED">Dismissed</option>
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
            <textarea rows={2} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}
              placeholder="Reminder details or instructions..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
              {editingId ? 'Update Reminder' : 'Schedule Reminder'}
            </button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
