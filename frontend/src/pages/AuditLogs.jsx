import React, { useEffect, useState } from 'react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';

export const AuditLogs = () => {
  const [logs, setLogs] = useState([]);
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiClient.get('/audit-logs/')
      .then((res) => setLogs(Array.isArray(res.data) ? res.data : res.data.results || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">System Audit Logs</h2>
        <p className="text-sm text-slate-500">Immutable security & compliance trail of logins, record changes, payments, and status updates.</p>
      </div>

      <DataTable
        loading={loading}
        data={logs.filter((l) => !actionFilter || l.action === actionFilter)}
        searchPlaceholder="Search by user, model, object ID..."
        filters={[
          {
            label: 'All Actions',
            value: actionFilter,
            onChange: setActionFilter,
            options: [
              { value: 'LOGIN', label: 'Login' },
              { value: 'CREATE', label: 'Create' },
              { value: 'UPDATE', label: 'Update' },
              { value: 'STATUS_CHANGE', label: 'Status Change' },
              { value: 'PAYMENT', label: 'Payment' },
            ],
          },
        ]}
        columns={[
          { header: 'Timestamp', accessor: 'timestamp', render: (r) => new Date(r.timestamp).toLocaleString() },
          { header: 'User', accessor: 'user_name', render: (r) => <span className="font-semibold text-slate-900">{r.user_name || 'System'}</span> },
          { header: 'Action', accessor: 'action', render: (r) => <StatusBadge status={r.action} /> },
          { header: 'Model', accessor: 'model_name' },
          { header: 'Object ID', accessor: 'object_id' },
        ]}
      />
    </div>
  );
};
