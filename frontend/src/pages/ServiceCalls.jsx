import React, { useEffect, useState } from 'react';
import { Play, CheckCircle, Lock } from 'lucide-react';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

export const ServiceCalls = () => {
  const { isTechnician } = useAuth();
  const [calls, setCalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [resolveModal, setResolveModal] = useState(null);
  const [resolveForm, setResolveForm] = useState({ resolution_summary: '', input_tds: '', output_tds: '', customer_acknowledged: true });
  const [msg, setMsg] = useState('');

  const fetchCalls = () => {
    setLoading(true);
    apiClient.get('/service-calls/')
      .then((res) => setCalls(Array.isArray(res.data) ? res.data : res.data.results || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchCalls(); }, []);

  const handleStartVisit = async (id) => {
    try {
      await apiClient.post(`/service-calls/${id}/start/`, {});
      setMsg('Service visit started.');
      fetchCalls();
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
      fetchCalls();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Resolution failed.');
    }
  };

  const handleClose = async (id) => {
    try {
      await apiClient.post(`/service-calls/${id}/close/`);
      setMsg('Service ticket closed and locked.');
      fetchCalls();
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
          {!r.is_locked && r.workflow_status !== 'IN_PROGRESS' && r.workflow_status !== 'RESOLVED' && (
            <button onClick={() => handleStartVisit(r.id)} className="inline-flex items-center gap-1 rounded bg-blue-900 px-2 py-1 text-xs text-white hover:bg-blue-800">
              <Play className="h-3 w-3" /> Start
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
      <div>
        <h2 className="text-xl font-bold text-slate-900">Field Service Management</h2>
        <p className="text-sm text-slate-500">Manage service tickets, technician visits, water readings, and ticket closure.</p>
      </div>

      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{msg}</div>}

      <DataTable columns={columns} data={calls} loading={loading} searchPlaceholder="Search tickets by #, customer, issue..." />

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
