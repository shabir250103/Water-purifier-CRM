import React, { useEffect, useState } from 'react';
import { CreditCard } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

export const Finance = () => {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [payModal, setPayModal] = useState(null);
  const [payForm, setPayForm] = useState({ amount: '', method: 'UPI', reference_number: '', notes: '' });
  const [msg, setMsg] = useState('');

  const fetchInvoices = () => {
    setLoading(true);
    apiClient.get('/invoices/')
      .then((res) => setInvoices(Array.isArray(res.data) ? res.data : res.data.results || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchInvoices(); }, []);

  const handlePay = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/invoices/${payModal.id}/allocate-payment/`, payForm);
      setPayModal(null);
      setPayForm({ amount: '', method: 'UPI', reference_number: '', notes: '' });
      setMsg('Payment allocated successfully.');
      fetchInvoices();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Payment allocation failed.');
    }
  };

  const columns = [
    { header: 'Invoice #', accessor: 'invoice_num', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.invoice_num}</span> },
    { header: 'Customer', accessor: 'customer_name' },
    { header: 'Type', accessor: 'invoice_type', render: (r) => <span className="text-xs capitalize">{String(r.invoice_type || 'PRODUCT_SALES').replace(/_/g, ' ')}</span> },
    { header: 'Date', accessor: 'doc_date' },
    { header: 'Grand Total', accessor: 'grand_total', render: (r) => <span className="font-semibold">₹{Number(r.grand_total || 0).toLocaleString()}</span> },
    { header: 'Paid', accessor: 'paid_amount', render: (r) => <span className="text-teal-700">₹{Number(r.paid_amount || 0).toLocaleString()}</span> },
    { header: 'Payment Status', accessor: 'payment_status', render: (r) => <StatusBadge status={r.payment_status || 'UNPAID'} /> },
    {
      header: 'Actions',
      accessor: 'id',
      render: (r) => r.payment_status !== 'PAID' ? (
        <button onClick={() => setPayModal(r)} className="inline-flex items-center gap-1 rounded bg-blue-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-800">
          <CreditCard className="h-3.5 w-3.5" /> Record Payment
        </button>
      ) : '-'
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Finance, Invoices & Payments</h2>
        <p className="text-sm text-slate-500">Manage product, installation, service, and AMC invoices with partial payment allocation.</p>
      </div>

      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{msg}</div>}

      <DataTable columns={columns} data={invoices} loading={loading} searchPlaceholder="Search by invoice # or customer..." />

      <FormModal isOpen={!!payModal} onClose={() => setPayModal(null)} title={`Allocate Payment - ${payModal?.invoice_num || ''}`}>
        <form onSubmit={handlePay} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Amount (₹) *</label>
              <input type="number" step="0.01" required value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Method</label>
              <select value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="UPI">UPI</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
                <option value="Cheque">Cheque</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Reference Number</label>
            <input value={payForm.reference_number} onChange={(e) => setPayForm({ ...payForm, reference_number: e.target.value })} placeholder="Transaction / UTR ID" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayModal(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white">Save Payment</button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
