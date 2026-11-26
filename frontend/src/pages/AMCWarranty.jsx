import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';

export const AMCWarranty = () => {
  const [tab, setTab] = useState('contracts');
  const [contracts, setContracts] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      apiClient.get('/amc-contracts/').catch(() => ({ data: [] })),
      apiClient.get('/service-reminders/').catch(() => ({ data: [] })),
      apiClient.get('/warranty-claims/').catch(() => ({ data: [] })),
    ])
      .then(([cRes, rRes, wRes]) => {
        setContracts(Array.isArray(cRes.data) ? cRes.data : cRes.data.results || []);
        setReminders(Array.isArray(rRes.data) ? rRes.data : rRes.data.results || []);
        setClaims(Array.isArray(wRes.data) ? wRes.data : wRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, []);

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
        <div className="flex rounded-lg border border-slate-200 bg-white p-1">
          {['contracts', 'reminders', 'claims'].map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${tab === t ? 'bg-blue-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{msg}</div>}

      {tab === 'contracts' && (
        <DataTable
          loading={loading}
          data={contracts}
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
          data={reminders}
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
          data={claims}
          columns={[
            { header: 'Claim #', accessor: 'claim_number', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.claim_number}</span> },
            { header: 'Customer', accessor: 'customer_name' },
            { header: 'Serial #', accessor: 'equipment_serial' },
            { header: 'Issue', accessor: 'issue_description' },
            { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      )}
    </div>
  );
};
