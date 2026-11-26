import React, { useEffect, useState } from 'react';
import { Plus, Check, X } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

export const Maintenance = () => {
  const [tab, setTab] = useState('reminders');
  const [reminders, setReminders] = useState([]);
  const [claims, setClaims] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [claimModal, setClaimModal] = useState(false);
  const [claimForm, setClaimForm] = useState({ customer: '', equipment: '', issue_description: '' });
  const [msg, setMsg] = useState('');

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      apiClient.get('/service-reminders/').catch(() => ({ data: [] })),
      apiClient.get('/warranty-claims/').catch(() => ({ data: [] })),
      apiClient.get('/customers/').catch(() => ({ data: [] })),
      apiClient.get('/equipment/').catch(() => ({ data: [] })),
    ])
      .then(([rRes, wRes, cRes, eRes]) => {
        setReminders(Array.isArray(rRes.data) ? rRes.data : rRes.data.results || []);
        setClaims(Array.isArray(wRes.data) ? wRes.data : wRes.data.results || []);
        setCustomers(Array.isArray(cRes.data) ? cRes.data : cRes.data.results || []);
        setEquipment(Array.isArray(eRes.data) ? eRes.data : eRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, []);

  const handleCreateClaim = async (e) => {
    e.preventDefault();
    await apiClient.post('/warranty-claims/', claimForm);
    setClaimModal(false);
    setClaimForm({ customer: '', equipment: '', issue_description: '' });
    setMsg('Warranty claim submitted.');
    fetchAll();
  };

  const handleClaimDecision = async (id, decision) => {
    await apiClient.post(`/warranty-claims/${id}/${decision}/`, {});
    setMsg(`Warranty claim ${decision}d.`);
    fetchAll();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Filter Reminders & Warranty Claims</h2>
          <p className="text-sm text-slate-500">Track upcoming filter replacements, AMC/warranty expiry reminders, and warranty claims.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 bg-white p-1">
            {['reminders', 'claims'].map((t) => (
              <button
                key={t}
                onClick={() => { setTab(t); setStatusFilter(''); }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${tab === t ? 'bg-blue-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {t === 'reminders' ? 'Filter & Due Reminders' : 'Warranty Claims'}
              </button>
            ))}
          </div>
          {tab === 'claims' && (
            <button onClick={() => setClaimModal(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800">
              <Plus className="h-4 w-4" /> New Claim
            </button>
          )}
        </div>
      </div>

      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{msg}</div>}

      {tab === 'reminders' && (
        <DataTable
          loading={loading}
          data={reminders.filter((r) => !statusFilter || r.status === statusFilter)}
          searchPlaceholder="Search reminders by customer, serial..."
          filters={[
            {
              label: 'All Statuses',
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { value: 'PENDING', label: 'Pending' },
                { value: 'SENT', label: 'Sent' },
                { value: 'COMPLETED', label: 'Completed' },
              ],
            },
          ]}
          columns={[
            { header: 'Customer', accessor: 'customer_name' },
            { header: 'Equipment Serial', accessor: 'equipment_serial', render: (r) => r.equipment_serial || '-' },
            { header: 'Reminder Type', accessor: 'reminder_type', render: (r) => <StatusBadge status={r.reminder_type} /> },
            { header: 'Due Date', accessor: 'due_date' },
            { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
            { header: 'Notes', accessor: 'notes' },
          ]}
        />
      )}

      {tab === 'claims' && (
        <DataTable
          loading={loading}
          data={claims.filter((c) => !statusFilter || c.status === statusFilter)}
          searchPlaceholder="Search claims by #, customer, serial..."
          filters={[
            {
              label: 'All Claim Statuses',
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { value: 'PENDING', label: 'Pending' },
                { value: 'APPROVED', label: 'Approved' },
                { value: 'REJECTED', label: 'Rejected' },
              ],
            },
          ]}
          columns={[
            { header: 'Claim #', accessor: 'claim_number', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.claim_number}</span> },
            { header: 'Customer', accessor: 'customer_name' },
            { header: 'Serial #', accessor: 'equipment_serial' },
            { header: 'Issue', accessor: 'issue_description' },
            { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
            {
              header: 'Actions',
              accessor: 'id',
              render: (r) => r.status === 'PENDING' ? (
                <div className="flex gap-1">
                  <button onClick={() => handleClaimDecision(r.id, 'approve')} className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-xs text-white hover:bg-emerald-700"><Check className="h-3 w-3" /> Approve</button>
                  <button onClick={() => handleClaimDecision(r.id, 'reject')} className="inline-flex items-center gap-1 rounded bg-red-600 px-2 py-1 text-xs text-white hover:bg-red-700"><X className="h-3 w-3" /> Reject</button>
                </div>
              ) : '-'
            },
          ]}
        />
      )}

      <FormModal isOpen={claimModal} onClose={() => setClaimModal(false)} title="Submit Warranty Claim">
        <form onSubmit={handleCreateClaim} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Customer *</label>
            <select required value={claimForm.customer} onChange={(e) => setClaimForm({ ...claimForm, customer: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select Customer</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Equipment (Serial #) *</label>
            <select required value={claimForm.equipment} onChange={(e) => setClaimForm({ ...claimForm, equipment: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select Equipment</option>
              {equipment.map((eq) => <option key={eq.id} value={eq.id}>{eq.serial} - {eq.model}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Issue Description *</label>
            <textarea required rows={3} value={claimForm.issue_description} onChange={(e) => setClaimForm({ ...claimForm, issue_description: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setClaimModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white">Submit Claim</button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
