import React, { useEffect, useState } from 'react';
import { Search, CheckCircle2, Plus, ClipboardCheck } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

export const Installations = () => {
  const [tab, setTab] = useState('installations');
  const [installations, setInstallations] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [products, setProducts] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [serialSearch, setSerialSearch] = useState('');
  const [serialResult, setSerialResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const [schedModal, setSchedModal] = useState(false);
  const [schedForm, setSchedForm] = useState({ customer: '', assigned_technician: '', scheduled_date: '', notes: '' });

  const [completeModal, setCompleteModal] = useState(null);
  const [completeForm, setCompleteForm] = useState({ product_id: '', serial: '', input_tds: '', output_tds: '', acknowledged_by: '' });

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      apiClient.get('/installations/').catch(() => ({ data: [] })),
      apiClient.get('/equipment/').catch(() => ({ data: [] })),
      apiClient.get('/customers/').catch(() => ({ data: [] })),
      apiClient.get('/technicians/').catch(() => ({ data: [] })),
      apiClient.get('/products/').catch(() => ({ data: [] })),
    ])
      .then(([iRes, eRes, cRes, tRes, pRes]) => {
        setInstallations(Array.isArray(iRes.data) ? iRes.data : iRes.data.results || []);
        setEquipment(Array.isArray(eRes.data) ? eRes.data : eRes.data.results || []);
        setCustomers(Array.isArray(cRes.data) ? cRes.data : cRes.data.results || []);
        setTechnicians(Array.isArray(tRes.data) ? tRes.data : tRes.data.results || []);
        setProducts(Array.isArray(pRes.data) ? pRes.data : pRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, []);

  const handleSchedule = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/installations/', {
        ...schedForm,
        assigned_technician: schedForm.assigned_technician || null,
        scheduled_date: schedForm.scheduled_date || null,
        status: schedForm.assigned_technician ? 'assigned' : 'scheduled',
      });
      setSchedModal(false);
      setSchedForm({ customer: '', assigned_technician: '', scheduled_date: '', notes: '' });
      setMsg('Installation scheduled.');
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Failed to schedule installation.');
    }
  };

  const handleComplete = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/installations/${completeModal.id}/complete/`, {
        equipment_items: [{ product_id: completeForm.product_id, serial: completeForm.serial }],
        checklist: {
          confirm_customer: true,
          verify_serial: true,
          test_leakage: true,
          input_tds: completeForm.input_tds || null,
          output_tds: completeForm.output_tds || null,
        },
        acknowledged_by: completeForm.acknowledged_by,
      });
      setCompleteModal(null);
      setCompleteForm({ product_id: '', serial: '', input_tds: '', output_tds: '', acknowledged_by: '' });
      setMsg('Installation completed and Equipment registered with Warranty!');
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Completion failed.');
    }
  };

  const handleSerialLookup = async (e) => {
    e.preventDefault();
    if (!serialSearch.trim()) return;
    try {
      const res = await apiClient.get(`/equipment/by-serial/${encodeURIComponent(serialSearch.trim())}/`);
      setSerialResult({ found: true, data: res.data });
    } catch {
      setSerialResult({ found: false });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Installations & Equipment Lifecycle</h2>
          <p className="text-sm text-slate-500">Track delivery installations, serial number registrations, and warranties.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 bg-white p-1">
            {['installations', 'equipment'].map((t) => (
              <button
                key={t}
                onClick={() => { setTab(t); setStatusFilter(''); }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${tab === t ? 'bg-blue-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {t}
              </button>
            ))}
          </div>
          <button onClick={() => setSchedModal(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800">
            <Plus className="h-4 w-4" /> Schedule Installation
          </button>
        </div>
      </div>

      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{msg}</div>}

      {/* Serial Number Quick Search */}
      <form onSubmit={handleSerialLookup} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={serialSearch}
            onChange={(e) => setSerialSearch(e.target.value)}
            placeholder="Lookup installed purifier by exact Serial Number (e.g. AQ-COM-2026-001)..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <button type="submit" className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700">
          Lookup Serial
        </button>
      </form>

      {serialResult && (
        <div className={`rounded-xl border p-4 text-sm ${serialResult.found ? 'border-teal-200 bg-teal-50' : 'border-red-200 bg-red-50 text-red-700'}`}>
          {serialResult.found ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono font-bold text-teal-900">{serialResult.data.serial}</span> —{' '}
                <span className="font-semibold">{serialResult.data.model}</span> ({serialResult.data.customer_name})
                <span className="ml-3 text-xs text-teal-700">Warranty Ends: {serialResult.data.warranty_end_date || 'N/A'}</span>
              </div>
              <StatusBadge status={serialResult.data.status} />
            </div>
          ) : (
            <span>No equipment registered with serial number "{serialSearch}".</span>
          )}
        </div>
      )}

      {tab === 'installations' && (
        <DataTable
          loading={loading}
          data={installations.filter((i) => !statusFilter || i.status === statusFilter)}
          searchPlaceholder="Search installations by #, customer, technician..."
          filters={[
            {
              label: 'All Statuses',
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { value: 'pending', label: 'Pending' },
                { value: 'scheduled', label: 'Scheduled' },
                { value: 'assigned', label: 'Assigned' },
                { value: 'completed', label: 'Completed' },
              ],
            },
          ]}
          columns={[
            { header: 'Installation #', accessor: 'installation_num', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.installation_num}</span> },
            { header: 'Customer', accessor: 'customer_name' },
            { header: 'Site', accessor: 'site_name', render: (r) => r.site_name || '-' },
            { header: 'Technician', accessor: 'technician_name', render: (r) => r.technician_name || 'Unassigned' },
            { header: 'Scheduled Date', accessor: 'scheduled_date', render: (r) => r.scheduled_date || '-' },
            { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
            {
              header: 'Actions',
              accessor: 'id',
              render: (r) => r.status !== 'completed' && r.status !== 'cancelled' ? (
                <button
                  onClick={() => setCompleteModal(r)}
                  className="inline-flex items-center gap-1 rounded bg-teal-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-700"
                >
                  <ClipboardCheck className="h-3.5 w-3.5" /> Complete & Register
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs text-teal-700"><CheckCircle2 className="h-4 w-4" /> Registered</span>
              )
            },
          ]}
        />
      )}

      {tab === 'equipment' && (
        <DataTable
          loading={loading}
          data={equipment.filter((e) => !statusFilter || e.status === statusFilter)}
          searchPlaceholder="Search equipment by serial, model, customer..."
          filters={[
            {
              label: 'All Equipment Statuses',
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { value: 'active', label: 'Active' },
                { value: 'under_repair', label: 'Under Repair' },
                { value: 'inactive', label: 'Inactive' },
              ],
            },
          ]}
          columns={[
            { header: 'Serial Number', accessor: 'serial', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.serial}</span> },
            { header: 'Model', accessor: 'model' },
            { header: 'Customer', accessor: 'customer_name' },
            { header: 'Installed Date', accessor: 'installation_date', render: (r) => r.installation_date || '-' },
            { header: 'Warranty End', accessor: 'warranty_end_date', render: (r) => r.warranty_end_date || '-' },
            { header: 'Next Service', accessor: 'next_service_date', render: (r) => r.next_service_date || '-' },
            { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      )}

      {/* Schedule Installation Modal */}
      <FormModal isOpen={schedModal} onClose={() => setSchedModal(false)} title="Schedule New Purifier Installation">
        <form onSubmit={handleSchedule} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Customer *</label>
            <select required value={schedForm.customer} onChange={(e) => setSchedForm({ ...schedForm, customer: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select Customer</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Assign Technician</label>
              <select value={schedForm.assigned_technician} onChange={(e) => setSchedForm({ ...schedForm, assigned_technician: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Unassigned</option>
                {technicians.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Scheduled Date</label>
              <input type="date" value={schedForm.scheduled_date} onChange={(e) => setSchedForm({ ...schedForm, scheduled_date: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
            <textarea rows={2} value={schedForm.notes} onChange={(e) => setSchedForm({ ...schedForm, notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSchedModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white">Schedule</button>
          </div>
        </form>
      </FormModal>

      {/* Complete Installation & Register Serial Modal */}
      <FormModal isOpen={!!completeModal} onClose={() => setCompleteModal(null)} title={`Complete Installation ${completeModal?.installation_num || ''}`}>
        <form onSubmit={handleComplete} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Purifier Model *</label>
            <select required value={completeForm.product_id} onChange={(e) => setCompleteForm({ ...completeForm, product_id: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select Purifier</option>
              {products.filter((p) => p.product_type === 'PURIFIER').map((p) => (
                <option key={p.id} value={p.id}>{p.product_code} - {p.product_name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Unique Serial Number *</label>
            <input required placeholder="e.g. AQ-DOM-2026-099" value={completeForm.serial} onChange={(e) => setCompleteForm({ ...completeForm, serial: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Input TDS (ppm)</label>
              <input type="number" value={completeForm.input_tds} onChange={(e) => setCompleteForm({ ...completeForm, input_tds: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Output TDS (ppm)</label>
              <input type="number" value={completeForm.output_tds} onChange={(e) => setCompleteForm({ ...completeForm, output_tds: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Acknowledged By</label>
            <input value={completeForm.acknowledged_by} onChange={(e) => setCompleteForm({ ...completeForm, acknowledged_by: e.target.value })} placeholder="Customer name" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCompleteModal(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white">Complete & Activate Warranty</button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
