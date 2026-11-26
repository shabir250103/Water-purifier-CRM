import React, { useEffect, useState } from 'react';
import { Play, CheckCircle, Lock, Plus, UserPlus, PackageMinus, Pencil } from 'lucide-react';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

export const ServiceCalls = () => {
  const { isTechnician } = useAuth();
  const [calls, setCalls] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [products, setProducts] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const [createModal, setCreateModal] = useState(false);
  const [editingTicketId, setEditingTicketId] = useState(null);
  const [createForm, setCreateForm] = useState({ customer: '', equipment: 'Water Purifier', service_category: 'repair', priority: 'M', problem_description: '' });

  const [assignModal, setAssignModal] = useState(null);
  const [assignForm, setAssignForm] = useState({ technician_id: '', scheduled_date: '' });

  const [partModal, setPartModal] = useState(null);
  const [partForm, setPartForm] = useState({ product_id: '', quantity: 1, is_covered: false });

  const [resolveModal, setResolveModal] = useState(null);
  const [resolveForm, setResolveForm] = useState({ resolution_summary: '', input_tds: '', output_tds: '', customer_acknowledged: true });

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      apiClient.get('/service-calls/').catch(() => ({ data: [] })),
      !isTechnician ? apiClient.get('/customers/').catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      !isTechnician ? apiClient.get('/technicians/').catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      apiClient.get('/products/').catch(() => ({ data: [] })),
    ])
      .then(([sRes, cRes, tRes, pRes]) => {
        setCalls(Array.isArray(sRes.data) ? sRes.data : sRes.data.results || []);
        setCustomers(Array.isArray(cRes.data) ? cRes.data : cRes.data.results || []);
        setTechnicians(Array.isArray(tRes.data) ? tRes.data : tRes.data.results || []);
        setProducts(Array.isArray(pRes.data) ? pRes.data : pRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, [isTechnician]);

  const openEditTicket = (row) => {
    setEditingTicketId(row.id);
    setCreateForm({
      customer: row.customer || '',
      equipment: row.equipment || 'Water Purifier',
      service_category: row.service_category || 'repair',
      priority: row.priority || 'M',
      problem_description: row.problem_description || '',
    });
    setCreateModal(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      if (editingTicketId) {
        await apiClient.patch(`/service-calls/${editingTicketId}/`, createForm);
        setMsg('Service ticket updated.');
      } else {
        await apiClient.post('/service-calls/', createForm);
        setMsg('Service ticket created.');
      }
      setCreateModal(false);
      setEditingTicketId(null);
      setCreateForm({ customer: '', equipment: 'Water Purifier', service_category: 'repair', priority: 'M', problem_description: '' });
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Failed to save ticket.');
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/service-calls/${assignModal.id}/assign/`, assignForm);
      setAssignModal(null);
      setAssignForm({ technician_id: '', scheduled_date: '' });
      setMsg('Technician assigned.');
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Assignment failed.');
    }
  };

  const handleConsumePart = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/service-calls/${partModal.id}/consume-part/`, partForm);
      setPartModal(null);
      setPartForm({ product_id: '', quantity: 1, is_covered: false });
      setMsg('Spare part deducted from technician van stock.');
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Part consumption failed.');
    }
  };

  const handleStartVisit = async (id) => {
    try {
      await apiClient.post(`/service-calls/${id}/start/`, {});
      setMsg('Service visit started.');
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Could not start visit.');
    }
  };

  const handleResolve = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/service-calls/${resolveModal.id}/resolve/`, {
        ...resolveForm,
        input_tds: resolveForm.input_tds || null,
        output_tds: resolveForm.output_tds || null,
      });
      setResolveModal(null);
      setResolveForm({ resolution_summary: '', input_tds: '', output_tds: '', customer_acknowledged: true });
      setMsg('Service call resolved.');
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Resolution failed.');
    }
  };

  const handleClose = async (id) => {
    try {
      await apiClient.post(`/service-calls/${id}/close/`);
      setMsg('Service ticket closed and locked.');
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Close failed.');
    }
  };

  const columns = [
    { header: 'Ticket #', accessor: 'call_num', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.call_num}</span> },
    { header: 'Customer', accessor: 'customer_name' },
    { header: 'Category', accessor: 'service_category', render: (r) => <span className="capitalize text-xs">{String(r.service_category || 'repair').replace(/_/g, ' ')}</span> },
    { header: 'Issue', accessor: 'problem_description', render: (r) => <span className="line-clamp-1 max-w-xs text-xs">{r.problem_description}</span> },
    { header: 'Status', accessor: 'workflow_status', render: (r) => <StatusBadge status={r.workflow_status || r.status} /> },
    { header: 'Charges', accessor: 'charges', render: (r) => `₹${Number(r.charges || 0).toLocaleString()}` },
    {
      header: 'Actions',
      accessor: 'id',
      render: (r) => (
        <div className="flex flex-wrap gap-1.5">
          {!isTechnician && !r.is_locked && (
            <button onClick={() => openEditTicket(r)} title="Edit Ticket" className="rounded-lg border border-blue-200 bg-blue-50 p-1 text-blue-800 hover:bg-blue-100">
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
          {!isTechnician && !r.is_locked && r.workflow_status === 'NEW' && (
            <button onClick={() => setAssignModal(r)} className="inline-flex items-center gap-1 rounded bg-indigo-600 px-2 py-1 text-xs text-white hover:bg-indigo-700">
              <UserPlus className="h-3 w-3" /> Assign
            </button>
          )}
          {!r.is_locked && r.workflow_status !== 'IN_PROGRESS' && r.workflow_status !== 'RESOLVED' && (
            <button onClick={() => handleStartVisit(r.id)} className="inline-flex items-center gap-1 rounded bg-blue-900 px-2 py-1 text-xs text-white hover:bg-blue-800">
              <Play className="h-3 w-3" /> Start
            </button>
          )}
          {!r.is_locked && r.workflow_status === 'IN_PROGRESS' && (
            <button onClick={() => setPartModal(r)} className="inline-flex items-center gap-1 rounded bg-amber-600 px-2 py-1 text-xs text-white hover:bg-amber-700">
              <PackageMinus className="h-3 w-3" /> Part
            </button>
          )}
          {!r.is_locked && r.workflow_status !== 'RESOLVED' && (
            <button onClick={() => setResolveModal(r)} className="inline-flex items-center gap-1 rounded bg-teal-600 px-2 py-1 text-xs text-white hover:bg-teal-700">
              <CheckCircle className="h-3 w-3" /> Resolve
            </button>
          )}
          {!isTechnician && !r.is_locked && r.workflow_status === 'RESOLVED' && (
            <button onClick={() => handleClose(r.id)} className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-xs text-white hover:bg-slate-900">
              <Lock className="h-3 w-3" /> Close
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Field Service Management</h2>
          <p className="text-sm text-slate-500">Manage service tickets, technician visits, part consumption, water readings, and closure.</p>
        </div>
        {!isTechnician && (
          <button onClick={() => setCreateModal(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
            <Plus className="h-4 w-4" /> New Service Ticket
          </button>
        )}
      </div>

      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{msg}</div>}

      <DataTable
        columns={columns}
        data={calls.filter((c) => (!statusFilter || c.workflow_status === statusFilter) && (!catFilter || c.service_category === catFilter))}
        loading={loading}
        searchPlaceholder="Search tickets by #, customer, issue..."
        filters={[
          {
            label: 'All Statuses',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: 'NEW', label: 'New' },
              { value: 'ASSIGNED', label: 'Assigned' },
              { value: 'IN_PROGRESS', label: 'In Progress' },
              { value: 'RESOLVED', label: 'Resolved' },
              { value: 'CLOSED', label: 'Closed' },
            ],
          },
          {
            label: 'All Categories',
            value: catFilter,
            onChange: setCatFilter,
            options: [
              { value: 'repair', label: 'Repair' },
              { value: 'filter_replacement', label: 'Filter Replacement' },
              { value: 'membrane_replacement', label: 'Membrane Replacement' },
              { value: 'water_leakage', label: 'Water Leakage' },
              { value: 'low_water_flow', label: 'Low Water Flow' },
              { value: 'general_maintenance', label: 'General Maintenance' },
            ],
          },
        ]}
      />

      {/* Create Ticket Modal */}
      <FormModal isOpen={createModal} onClose={() => setCreateModal(false)} title="Create Service Ticket">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Customer *</label>
            <select required value={createForm.customer} onChange={(e) => setCreateForm({ ...createForm, customer: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select Customer</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Service Category</label>
              <select value={createForm.service_category} onChange={(e) => setCreateForm({ ...createForm, service_category: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="repair">Repair</option>
                <option value="filter_replacement">Filter Replacement</option>
                <option value="membrane_replacement">Membrane Replacement</option>
                <option value="water_leakage">Water Leakage</option>
                <option value="low_water_flow">Low Water Flow</option>
                <option value="bad_water_taste">Bad Water Taste</option>
                <option value="general_maintenance">General Maintenance</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Priority</label>
              <select value={createForm.priority} onChange={(e) => setCreateForm({ ...createForm, priority: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="L">Low</option>
                <option value="M">Medium</option>
                <option value="H">High</option>
                <option value="C">Critical</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Complaint Description *</label>
            <textarea required rows={3} value={createForm.problem_description} onChange={(e) => setCreateForm({ ...createForm, problem_description: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white">Create Ticket</button>
          </div>
        </form>
      </FormModal>

      {/* Assign Technician Modal */}
      <FormModal isOpen={!!assignModal} onClose={() => setAssignModal(null)} title={`Assign Technician - ${assignModal?.call_num || ''}`}>
        <form onSubmit={handleAssign} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Technician *</label>
            <select required value={assignForm.technician_id} onChange={(e) => setAssignForm({ ...assignForm, technician_id: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select Technician</option>
              {technicians.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Scheduled Date</label>
            <input type="date" value={assignForm.scheduled_date} onChange={(e) => setAssignForm({ ...assignForm, scheduled_date: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAssignModal(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Assign</button>
          </div>
        </form>
      </FormModal>

      {/* Consume Spare Part Modal */}
      <FormModal isOpen={!!partModal} onClose={() => setPartModal(null)} title={`Consume Part - ${partModal?.call_num || ''}`}>
        <form onSubmit={handleConsumePart} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Filter / Spare Part *</label>
            <select required value={partForm.product_id} onChange={(e) => setPartForm({ ...partForm, product_id: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select Part</option>
              {products.filter((p) => p.product_type !== 'PURIFIER').map((p) => (
                <option key={p.id} value={p.id}>{p.product_code} - {p.product_name} (₹{p.price})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Quantity *</label>
            <input type="number" min="1" required value={partForm.quantity} onChange={(e) => setPartForm({ ...partForm, quantity: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={partForm.is_covered} onChange={(e) => setPartForm({ ...partForm, is_covered: e.target.checked })} />
            Covered under AMC / Warranty (₹0 charge)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPartModal(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white">Deduct from Van Stock</button>
          </div>
        </form>
      </FormModal>

      {/* Resolve Ticket Modal */}
      <FormModal isOpen={!!resolveModal} onClose={() => setResolveModal(null)} title={`Resolve Ticket ${resolveModal?.call_num || ''}`}>
        <form onSubmit={handleResolve} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Resolution Summary *</label>
            <textarea required rows={3} value={resolveForm.resolution_summary} onChange={(e) => setResolveForm({ ...resolveForm, resolution_summary: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Input TDS (ppm)</label>
              <input type="number" value={resolveForm.input_tds} onChange={(e) => setResolveForm({ ...resolveForm, input_tds: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Output TDS (ppm)</label>
              <input type="number" value={resolveForm.output_tds} onChange={(e) => setResolveForm({ ...resolveForm, output_tds: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={resolveForm.customer_acknowledged} onChange={(e) => setResolveForm({ ...resolveForm, customer_acknowledged: e.target.checked })} />
            Customer acknowledged service completion
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setResolveModal(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white">Complete & Resolve</button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
