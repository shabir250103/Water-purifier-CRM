import React, { useEffect, useState } from 'react';
import { Search, CheckCircle2 } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';

export const Installations = () => {
  const [tab, setTab] = useState('installations');
  const [installations, setInstallations] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [serialSearch, setSerialSearch] = useState('');
  const [serialResult, setSerialResult] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiClient.get('/installations/').catch(() => ({ data: [] })),
      apiClient.get('/equipment/').catch(() => ({ data: [] })),
    ])
      .then(([iRes, eRes]) => {
        setInstallations(Array.isArray(iRes.data) ? iRes.data : iRes.data.results || []);
        setEquipment(Array.isArray(eRes.data) ? eRes.data : eRes.data.results || []);
      })
      .finally(() => setLoading(false));
  }, []);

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
        <div className="flex rounded-lg border border-slate-200 bg-white p-1">
          {['installations', 'equipment'].map((t) => (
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

      {/* Serial Number Quick Search */}
      <form onSubmit={handleSerialLookup} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={serialSearch}
            onChange={(e) => setSerialSearch(e.target.value)}
            placeholder="Lookup installed purifier by exact Serial Number (e.g. AQ-SN-2026-001)..."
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
          data={installations}
          columns={[
            { header: 'Installation #', accessor: 'installation_num', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.installation_num}</span> },
            { header: 'Customer', accessor: 'customer_name' },
            { header: 'Site', accessor: 'site_name', render: (r) => r.site_name || '-' },
            { header: 'Technician', accessor: 'technician_name', render: (r) => r.technician_name || 'Unassigned' },
            { header: 'Scheduled Date', accessor: 'scheduled_date', render: (r) => r.scheduled_date || '-' },
            { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
            { header: 'Ack', accessor: 'customer_acknowledgement', render: (r) => r.customer_acknowledgement ? <CheckCircle2 className="h-4 w-4 text-teal-600" /> : '-' },
          ]}
        />
      )}

      {tab === 'equipment' && (
        <DataTable
          loading={loading}
          data={equipment}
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
    </div>
  );
};
