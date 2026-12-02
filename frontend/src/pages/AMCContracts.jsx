import React, { useEffect, useState } from 'react';
import { Plus, Pencil, RefreshCw, Shield, Calendar, IndianRupee } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

const EMPTY_FORM = {
  customer: '', plan: '', equipment: '', contract_type: 'AMC Contract',
  start_date: '', end_date: '', contract_value: '', visits_included: 2,
  free_parts: false, notes: '',
};

export const AMCContracts = () => {
  const [contracts, setContracts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      apiClient.get('/amc-contracts/').catch(() => ({ data: [] })),
      apiClient.get('/customers/').catch(() => ({ data: [] })),
      apiClient.get('/amc-plans/').catch(() => ({ data: [] })),
      apiClient.get('/equipment/').catch(() => ({ data: [] })),
    ])
      .then(([cRes, custRes, plRes, eqRes]) => {
        setContracts(Array.isArray(cRes.data) ? cRes.data : cRes.data.results || []);
        setCustomers(Array.isArray(custRes.data) ? custRes.data : custRes.data.results || []);
        setPlans(Array.isArray(plRes.data) ? plRes.data : plRes.data.results || []);
        setEquipment(Array.isArray(eqRes.data) ? eqRes.data : eqRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, []);

  const openEdit = (row) => {
    setEditingId(row.id);
    setForm({
      customer: row.customer || '',
      plan: row.plan || '',
      equipment: row.equipment || '',
      contract_type: row.contract_type || 'AMC Contract',
      start_date: row.start_date || '',
      end_date: row.end_date || '',
      contract_value: row.contract_value || '',
      visits_included: row.visits_included || 2,
      free_parts: row.free_parts || false,
      notes: row.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form, plan: form.plan || null, equipment: form.equipment || null, contract_status: 'ACTIVE' };
      if (editingId) {
        await apiClient.patch(`/amc-contracts/${editingId}/`, payload);
        setMsg('AMC Contract updated.');
      } else {
        const res = await apiClient.post('/amc-contracts/', payload);
        setMsg(`AMC Contract ${res.data.contract_num || ''} created.`);
      }
      setModalOpen(false);
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Failed to save AMC contract.');
    }
  };

  const handleRenew = async (id) => {
    try {
      await apiClient.post(`/amc-contracts/${id}/renew/`);
      setMsg('AMC Contract renewed successfully.');
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Renewal failed.');
    }
  };

  const filtered = contracts.filter(c => !statusFilter || c.contract_status === statusFilter);

  // Summary cards — contract_status is UPPERCASE from API
  const active = contracts.filter(c => c.contract_status === 'ACTIVE').length;
  const expiring = contracts.filter(c => {
    if (!c.end_date || c.contract_status !== 'ACTIVE') return false;
    const days = (new Date(c.end_date) - new Date()) / (1000 * 60 * 60 * 24);
    return days >= 0 && days <= 30;
  }).length;
  const totalValue = contracts.reduce((s, c) => s + Number(c.contract_value || 0), 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">AMC Contracts</h2>
          <p className="text-sm text-slate-500">Annual Maintenance Contracts — manage, renew, and track customer service agreements.</p>
        </div>
        <button
          onClick={() => { setEditingId(null); setForm(EMPTY_FORM); setModalOpen(true); }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
        >
          <Plus className="h-4 w-4" /> New AMC Contract
        </button>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-green-100 p-2.5"><Shield className="h-5 w-5 text-green-700" /></div>
            <div>
              <p className="text-xs text-slate-500">Active Contracts</p>
              <p className="text-2xl font-bold text-slate-900">{active}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-orange-200 bg-orange-50 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-orange-100 p-2.5"><Calendar className="h-5 w-5 text-orange-700" /></div>
            <div>
              <p className="text-xs text-orange-700">Expiring in 30 Days</p>
              <p className="text-2xl font-bold text-orange-800">{expiring}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-100 p-2.5"><IndianRupee className="h-5 w-5 text-blue-700" /></div>
            <div>
              <p className="text-xs text-blue-700">Total Contract Value</p>
              <p className="text-2xl font-bold text-blue-900">₹{totalValue.toLocaleString()}</p>
            </div>
          </div>
        </div>
      </div>

      {msg && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{msg}</div>
      )}

      <DataTable
        loading={loading}
        data={filtered}
        searchPlaceholder="Search by contract #, customer..."
        filters={[
          {
            label: 'All Statuses',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: 'ACTIVE', label: 'Active' },
              { value: 'EXPIRED', label: 'Expired' },
              { value: 'CANCELLED', label: 'Cancelled' },
              { value: 'RENEWED', label: 'Renewed' },
            ],
          },
        ]}
        columns={[
          {
            header: 'Contract #', accessor: 'contract_id',
            render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.contract_id || `AMC-${r.id}`}</span>,
          },
          {
            header: 'Customer', accessor: 'customer_name',
            render: (r) => <span className="font-medium text-slate-900">{r.customer_name || r.customer}</span>,
          },
          { header: 'Type', accessor: 'contract_type', render: (r) => r.contract_type || 'AMC' },
          {
            header: 'Start Date', accessor: 'start_date',
            render: (r) => r.start_date ? new Date(r.start_date).toLocaleDateString('en-IN') : '-',
          },
          {
            header: 'End Date', accessor: 'end_date',
            render: (r) => {
              if (!r.end_date) return '-';
              const days = Math.ceil((new Date(r.end_date) - new Date()) / (1000 * 60 * 60 * 24));
              return (
                <span className={`text-sm ${days <= 30 && days >= 0 ? 'font-semibold text-orange-600' : ''}`}>
                  {new Date(r.end_date).toLocaleDateString('en-IN')}
                  {days <= 30 && days >= 0 && <span className="ml-1 text-xs">(in {days}d)</span>}
                </span>
              );
            },
          },
          {
            header: 'Value', accessor: 'contract_value',
            render: (r) => <span className="font-semibold text-slate-900">₹{Number(r.contract_value || 0).toLocaleString()}</span>,
          },
          { header: 'Visits', accessor: 'visits_included', render: (r) => r.visits_included || '-' },
          {
            header: 'Status', accessor: 'contract_status',
            render: (r) => <StatusBadge status={r.contract_status || 'ACTIVE'} />,
          },
          {
            header: 'Actions', accessor: 'id',
            render: (r) => (
              <div className="flex items-center gap-1.5">
                <button onClick={() => openEdit(r)} title="Edit" className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-800 hover:bg-blue-100">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                {(r.contract_status === 'ACTIVE' || r.contract_status === 'EXPIRED') && (
                  <button onClick={() => handleRenew(r.id)} className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-700">
                    <RefreshCw className="h-3.5 w-3.5" /> Renew
                  </button>
                )}
              </div>
            ),
          },
        ]}
      />

      {/* Form Modal */}
      <FormModal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit AMC Contract' : 'Create AMC Contract'}>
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
              <label className="mb-1 block text-xs font-semibold text-slate-600">AMC Plan</label>
              <select value={form.plan} onChange={e => setForm({ ...form, plan: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500">
                <option value="">Select Plan (optional)</option>
                {plans.map(p => <option key={p.id} value={p.id}>{p.name || p.code} — ₹{Number(p.price).toLocaleString()}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Equipment (Serial)</label>
              <select value={form.equipment} onChange={e => setForm({ ...form, equipment: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500">
                <option value="">Select Equipment</option>
                {equipment.map(eq => <option key={eq.id} value={eq.id}>{eq.serial_number || `EQ-${eq.id}`} — {eq.product_name || eq.product_model || ''}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Contract Type</label>
              <select value={form.contract_type} onChange={e => setForm({ ...form, contract_type: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500">
                <option value="AMC Contract">AMC Contract</option>
                <option value="Comprehensive">Comprehensive</option>
                <option value="Non-Comprehensive">Non-Comprehensive</option>
                <option value="Filter Only">Filter Only</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Start Date *</label>
              <input type="date" required value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">End Date *</label>
              <input type="date" required value={form.end_date} onChange={e => setForm({ ...form, end_date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Contract Value (₹) *</label>
              <input type="number" required min="0" value={form.contract_value} onChange={e => setForm({ ...form, contract_value: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Visits Included</label>
              <input type="number" min="0" value={form.visits_included} onChange={e => setForm({ ...form, visits_included: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500" />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input type="checkbox" id="free_parts" checked={form.free_parts} onChange={e => setForm({ ...form, free_parts: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-blue-900 focus:ring-blue-500" />
            <label htmlFor="free_parts" className="text-sm font-medium text-slate-700">Free Parts Included</label>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
            <textarea rows={2} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}
              placeholder="Additional terms or notes..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
              {editingId ? 'Update Contract' : 'Create Contract'}
            </button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
