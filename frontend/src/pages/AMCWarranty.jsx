import React, { useEffect, useState } from 'react';
import { RefreshCw, Plus } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

export const AMCWarranty = () => {
  const [tab, setTab] = useState('contracts');
  const [contracts, setContracts] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [claims, setClaims] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const [amcModal, setAmcModal] = useState(false);
  const [amcForm, setAmcForm] = useState({ customer: '', plan: '', contract_type: 'AMC Contract', start_date: '', end_date: '', contract_value: '' });

  const [claimModal, setClaimModal] = useState(false);
  const [claimForm, setClaimForm] = useState({ customer: '', equipment: '', issue_description: '' });

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      apiClient.get('/amc-contracts/').catch(() => ({ data: [] })),
      apiClient.get('/service-reminders/').catch(() => ({ data: [] })),
      apiClient.get('/warranty-claims/').catch(() => ({ data: [] })),
      apiClient.get('/customers/').catch(() => ({ data: [] })),
      apiClient.get('/amc-plans/').catch(() => ({ data: [] })),
      apiClient.get('/equipment/').catch(() => ({ data: [] })),
    ])
      .then(([cRes, rRes, wRes, custRes, plRes, eqRes]) => {
        setContracts(Array.isArray(cRes.data) ? cRes.data : cRes.data.results || []);
        setReminders(Array.isArray(rRes.data) ? rRes.data : rRes.data.results || []);
        setClaims(Array.isArray(wRes.data) ? wRes.data : wRes.data.results || []);
        setCustomers(Array.isArray(custRes.data) ? custRes.data : custRes.data.results || []);
        setPlans(Array.isArray(plRes.data) ? plRes.data : plRes.data.results || []);
        setEquipment(Array.isArray(eqRes.data) ? eqRes.data : eqRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, []);

  const handleCreateAMC = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/amc-contracts/', {
        ...amcForm,
        plan: amcForm.plan || null,
        contract_status: 'ACTIVE',
      });
      setAmcModal(false);
      setAmcForm({ customer: '', plan: '', contract_type: 'AMC Contract', start_date: '', end_date: '', contract_value: '' });
      setMsg('AMC Contract created successfully.');
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Failed to create AMC contract.');
    }
  };

  const handleCreateClaim = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/warranty-claims/', claimForm);
      setClaimModal(false);
      setClaimForm({ customer: '', equipment: '', issue_description: '' });
      setMsg('Warranty claim submitted.');
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Failed to submit warranty claim.');
    }
  };

  const handleRenew = async (id) => {
    try {
      await apiClient.post(`/amc-contracts/${id}/renew/`, {});
      setMsg('AMC Contract renewed successfully.');
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Renewal failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">AMC, Filter Maintenance & Warranties</h2>
          <p className="text-sm text-slate-500">Manage Annual Maintenance Contracts, filter replacement reminders, and warranty claims.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 bg-white p-1">
            {['contracts', 'reminders', 'claims'].map((t) => (
              <button
                key={t}
                onClick={() => { setTab(t); setStatusFilter(''); }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${tab === t ? 'bg-blue-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {t}
              </button>
            ))}
          </div>
          {tab === 'contracts' && (
            <button onClick={() => setAmcModal(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800">
              <Plus className="h-4 w-4" /> New AMC Contract
            </button>
          )}
          {tab === 'claims' && (
            <button onClick={() => setClaimModal(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800">
              <Plus className="h-4 w-4" /> New Warranty Claim
            </button>
          )}
        </div>
      </div>

      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{msg}</div>}

      {tab === 'contracts' && (
        <DataTable
          loading={loading}
          data={contracts.filter((c) => !statusFilter || c.contract_status === statusFilter)}
          searchPlaceholder="Search AMC contracts by #, customer..."
          filters={[
            {
              label: 'All Contract Statuses',
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { value: 'ACTIVE', label: 'Active' },
                { value: 'RENEWED', label: 'Renewed' },
                { value: 'EXPIRED', label: 'Expired' },
              ],
            },
          ]}
          columns={[
            { header: 'Contract #', accessor: 'contract_id', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.contract_id}</span> },
            { header: 'Customer', accessor: 'customer_name' },
            { header: 'Type', accessor: 'contract_type' },
            { header: 'Start Date', accessor: 'start_date' },
            { header: 'End Date', accessor: 'end_date' },
            { header: 'Value', accessor: 'contract_value', render: (r) => `₹${Number(r.contract_value || 0).toLocaleString()}` },
            { header: 'Status', accessor: 'contract_status', render: (r) => <StatusBadge status={r.contract_status || 'ACTIVE'} /> },
            {
              header: 'Actions',
              accessor: 'id',
              render: (r) => r.contract_status === 'ACTIVE' ? (
                <button onClick={() => handleRenew(r.id)} className="inline-flex items-center gap-1 rounded bg-teal-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-700">
                  <RefreshCw className="h-3 w-3" /> Renew
                </button>
              ) : '-'
            },
          ]}
        />
      )}

      {tab === 'reminders' && (
        <DataTable
          loading={loading}
          data={reminders.filter((r) => !statusFilter || r.status === statusFilter)}
          searchPlaceholder="Search reminders by customer or serial..."
          filters={[
            {
              label: 'All Reminder Statuses',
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
            { header: 'Equipment', accessor: 'equipment_serial', render: (r) => r.equipment_serial || '-' },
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
          ]}
        />
      )}

      {/* New AMC Contract Modal */}
      <FormModal isOpen={amcModal} onClose={() => setAmcModal(false)} title="Create AMC Contract">
        <form onSubmit={handleCreateAMC} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Customer *</label>
            <select required value={amcForm.customer} onChange={(e) => setAmcForm({ ...amcForm, customer: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select Customer</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">AMC Plan</label>
              <select value={amcForm.plan} onChange={(e) => {
                const pl = plans.find((p) => String(p.id) === e.target.value);
                setAmcForm({ ...amcForm, plan: e.target.value, contract_value: pl?.price || amcForm.contract_value });
              }} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Custom Plan</option>
                {plans.map((p) => <option key={p.id} value={p.id}>{p.name} (₹{p.price})</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Contract Value (₹) *</label>
              <input type="number" required value={amcForm.contract_value} onChange={(e) => setAmcForm({ ...amcForm, contract_value: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Start Date *</label>
              <input type="date" required value={amcForm.start_date} onChange={(e) => setAmcForm({ ...amcForm, start_date: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">End Date *</label>
              <input type="date" required value={amcForm.end_date} onChange={(e) => setAmcForm({ ...amcForm, end_date: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAmcModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white">Create Contract</button>
          </div>
        </form>
      </FormModal>

      {/* New Warranty Claim Modal */}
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
