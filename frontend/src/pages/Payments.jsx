import React, { useEffect, useState } from 'react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';

export const Payments = () => {
  const [payments, setPayments] = useState([]);
  const [methodFilter, setMethodFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiClient.get('/payments/')
      .then((res) => setPayments(Array.isArray(res.data) ? res.data : res.data.results || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Payments Ledger</h2>
        <p className="text-sm text-slate-500">Track all advance payments, partial invoice payments, and UTR/transaction references.</p>
      </div>

      <DataTable
        loading={loading}
        data={payments.filter((p) => !methodFilter || p.method === methodFilter)}
        searchPlaceholder="Search by reference #, invoice, customer..."
        filters={[
          {
            label: 'All Payment Methods',
            value: methodFilter,
            onChange: setMethodFilter,
            options: [
              { value: 'UPI', label: 'UPI' },
              { value: 'Bank Transfer', label: 'Bank Transfer' },
              { value: 'Cash', label: 'Cash' },
              { value: 'Card', label: 'Card' },
              { value: 'Cheque', label: 'Cheque' },
            ],
          },
        ]}
        columns={[
          { header: 'ID', accessor: 'id', render: (r) => <span className="font-mono text-xs text-slate-500">PAY-{r.id}</span> },
          { header: 'Reference #', accessor: 'reference_number', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.reference_number || '-'}</span> },
          { header: 'Method', accessor: 'method' },
          { header: 'Type', accessor: 'payment_type', render: (r) => <span className="text-xs capitalize">{String(r.payment_type || 'INVOICE_PAYMENT').replace(/_/g, ' ')}</span> },
          { header: 'Amount', accessor: 'amount', render: (r) => <span className="font-bold text-teal-700">₹{Number(r.amount || 0).toLocaleString()}</span> },
          { header: 'Date', accessor: 'paid_at', render: (r) => (r.paid_at ? new Date(r.paid_at).toLocaleDateString() : '-') },
          { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status || 'SUCCESS'} /> },
        ]}
      />
    </div>
  );
};
