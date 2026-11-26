import React, { useEffect, useState } from 'react';
import { ArrowRightCircle } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';

export const Sales = () => {
  const [tab, setTab] = useState('quotations');
  const [leads, setLeads] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      apiClient.get('/leads/').catch(() => ({ data: [] })),
      apiClient.get('/quotations/').catch(() => ({ data: [] })),
      apiClient.get('/sales-orders/').catch(() => ({ data: [] })),
    ])
      .then(([lRes, qRes, oRes]) => {
        setLeads(Array.isArray(lRes.data) ? lRes.data : lRes.data.results || []);
        setQuotations(Array.isArray(qRes.data) ? qRes.data : qRes.data.results || []);
        setOrders(Array.isArray(oRes.data) ? oRes.data : oRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, []);

  const handleConvertOrder = async (quotId) => {
    try {
      const res = await apiClient.post(`/quotations/${quotId}/convert-order/`);
      setMsg(res.data.message);
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Conversion failed');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Sales Pipeline & Order Processing</h2>
          <p className="text-sm text-slate-500">Manage leads, quotations with GST/installation charges, and sales orders.</p>
        </div>
        <div className="flex rounded-lg border border-slate-200 bg-white p-1">
          {['leads', 'quotations', 'orders'].map((t) => (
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

      {msg && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm text-teal-800">
          {msg}
        </div>
      )}

      {tab === 'leads' && (
        <DataTable
          loading={loading}
          data={leads}
          columns={[
            { header: 'ID', accessor: 'id' },
            { header: 'Customer', accessor: 'customer_name', render: (r) => r.customer_name || r.customer },
            { header: 'Source', accessor: 'source' },
            { header: 'Pipeline Stage', accessor: 'stage', render: (r) => <StatusBadge status={r.stage || r.status} /> },
            { header: 'Follow-up', accessor: 'follow_up_date', render: (r) => r.follow_up_date || '-' },
          ]}
        />
      )}

      {tab === 'quotations' && (
        <DataTable
          loading={loading}
          data={quotations}
          columns={[
            { header: 'Quotation #', accessor: 'quotation_num', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.quotation_num}</span> },
            { header: 'Customer', accessor: 'customer_name' },
            { header: 'Date', accessor: 'doc_date' },
            { header: 'Grand Total', accessor: 'grand_total', render: (r) => <span className="font-semibold">₹{Number(r.grand_total || 0).toLocaleString()}</span> },
            { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
            {
              header: 'Actions',
              accessor: 'id',
              render: (r) => r.status !== 'Closed' && r.status !== 'Canceled' ? (
                <button
                  onClick={() => handleConvertOrder(r.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-700"
                >
                  <ArrowRightCircle className="h-3.5 w-3.5" /> Convert to Order
                </button>
              ) : '-'
            },
          ]}
        />
      )}

      {tab === 'orders' && (
        <DataTable
          loading={loading}
          data={orders}
          columns={[
            { header: 'Order #', accessor: 'sales_order_num', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.sales_order_num}</span> },
            { header: 'Customer', accessor: 'customer_name' },
            { header: 'Date', accessor: 'doc_date' },
            { header: 'Grand Total', accessor: 'grand_total', render: (r) => <span className="font-semibold">₹{Number(r.grand_total || 0).toLocaleString()}</span> },
            { header: 'Payment', accessor: 'payment_status', render: (r) => <StatusBadge status={r.payment_status || 'PENDING'} /> },
            { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      )}
    </div>
  );
};
