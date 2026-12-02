import React, { useEffect, useState } from 'react';
import { Search, Pencil } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

export const Equipment = () => {
  const [equipment, setEquipment] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [serialSearch, setSerialSearch] = useState('');
  const [serialResult, setSerialResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editModal, setEditModal] = useState(null);
  const [editForm, setEditForm] = useState({ status: 'active', next_service_date: '', notes: '' });

  const fetchEquipment = () => {
    setLoading(true);
    apiClient.get('/equipment/')
      .then((res) => setEquipment(Array.isArray(res.data) ? res.data : res.data.results || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchEquipment(); }, []);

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

  const handleEdit = async (e) => {
    e.preventDefault();
    await apiClient.patch(`/equipment/${editModal.id}/`, {
      ...editForm,
      next_service_date: editForm.next_service_date || null,
    });
    setEditModal(null);
    fetchEquipment();
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Installed Equipment & Serial Tracking</h2>
        <p className="text-sm text-slate-500">Track every installed water purifier by unique serial number, warranty status, and service schedule.</p>
      </div>

      <form onSubmit={handleSerialLookup} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={serialSearch}
            onChange={(e) => setSerialSearch(e.target.value)}
            placeholder="Lookup purifier by exact Serial Number (e.g. AQ-COM-2026-001)..."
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
              { value: 'replaced', label: 'Replaced' },
            ],
          },
        ]}
        columns={[
          { header: 'Serial Number', accessor: 'serial', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.serial}</span> },
          { header: 'Model', accessor: 'model' },
          { header: 'Customer', accessor: 'customer_name' },
          { header: 'Installed Date', accessor: 'installation_date', render: (r) => r.installation_date || '-' },
          { header: 'Warranty Card', accessor: 'warranty_card_number', render: (r) => <span className="font-mono text-xs font-semibold text-teal-800">{r.warranty_card_number || r.warranties?.[0]?.warranty_card_number || '—'}</span> },
          { header: 'Warranty End', accessor: 'warranty_end_date', render: (r) => r.warranty_end_date || '-' },
          { header: 'Next Service', accessor: 'next_service_date', render: (r) => r.next_service_date || '-' },
          { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
          {
            header: 'Actions',
            accessor: 'id',
            render: (r) => (
              <button onClick={() => { setEditModal(r); setEditForm({ status: r.status || 'active', next_service_date: r.next_service_date || '', notes: r.notes || '' }); }} className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-800 hover:bg-blue-100">
                <Pencil className="h-3.5 w-3.5" />
              </button>
            ),
          },
        ]}
      />

      <FormModal isOpen={!!editModal} onClose={() => setEditModal(null)} title={`Edit Equipment — ${editModal?.serial || ''}`}>
        <form onSubmit={handleEdit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Status</label>
              <select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="active">Active</option>
                <option value="under_repair">Under Repair</option>
                <option value="inactive">Inactive</option>
                <option value="replaced">Replaced</option>
                <option value="decommissioned">Decommissioned</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Next Service Date</label>
              <input type="date" value={editForm.next_service_date} onChange={(e) => setEditForm({ ...editForm, next_service_date: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
            <textarea rows={2} value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditModal(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white">Update Equipment</button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
