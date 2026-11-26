import React, { useEffect, useState } from 'react';
import { CreditCard, Plus } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

export const Finance = () => {
  const [invoices, setInvoices] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const [invModal, setInvModal] = useState(false);
  const [invForm, setInvForm] = useState({ customer: '', invoice_type: 'PRODUCT_SALES', product: '', quantity: 1, price: '' });

  const [payModal, setPayModal] = useState(null);
  const [payForm, setPayForm] = useState({ amount: '', method: 'UPI', reference_number: '', notes: '' });

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      apiClient.get('/invoices/').catch(() => ({ data: [] })),
      apiClient.get('/customers/').catch(() => ({ data: [] })),
      apiClient.get('/products/').catch(() => ({ data: [] })),
    ])
      .then(([iRes, cRes, pRes]) => {
        setInvoices(Array.isArray(iRes.data) ? iRes.data : iRes.data.results || []);
        setCustomers(Array.isArray(cRes.data) ? cRes.data : cRes.data.results || []);
        setProducts(Array.isArray(pRes.data) ? pRes.data : pRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, []);

  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    try {
      const prod = products.find((p) => String(p.id) === String(invForm.product));
      const unitPrice = invForm.price || prod?.price || 0;
      const res = await apiClient.post('/invoices/', {
        customer: invForm.customer,
        invoice_type: invForm.invoice_type,
        status: 'Open',
        items: [
          {
            line_num: 1,
            item: invForm.product,
            quantity: invForm.quantity,
            price: unitPrice,
            tax_percent: prod?.gst_rate || 18,
          },
        ],
      });
      setInvModal(false);
      setInvForm({ customer: '', invoice_type: 'PRODUCT_SALES', product: '', quantity: 1, price: '' });
      setMsg(`Invoice ${res.data.invoice_num || ''} created.`);
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Failed to create invoice.');
    }
  };

  const handlePay = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/invoices/${payModal.id}/allocate-payment/`, payForm);
      setPayModal(null);
      setPayForm({ amount: '', method: 'UPI', reference_number: '', notes: '' });
      setMsg('Payment allocated successfully.');
      fetchAll();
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Finance, Invoices & Payments</h2>
          <p className="text-sm text-slate-500">Manage product, installation, service, and AMC invoices with partial payment allocation.</p>
        </div>
        <button onClick={() => setInvModal(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
          <Plus className="h-4 w-4" /> New Invoice
        </button>
      </div>

      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{msg}</div>}

      <DataTable
        columns={columns}
        data={invoices.filter((i) => (!statusFilter || i.payment_status === statusFilter) && (!typeFilter || i.invoice_type === typeFilter))}
        loading={loading}
        searchPlaceholder="Search by invoice # or customer..."
        filters={[
          {
            label: 'All Payment Statuses',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: 'UNPAID', label: 'Unpaid' },
              { value: 'PARTIAL', label: 'Partial' },
              { value: 'PAID', label: 'Paid' },
            ],
          },
          {
            label: 'All Invoice Types',
            value: typeFilter,
            onChange: setTypeFilter,
            options: [
              { value: 'PRODUCT_SALES', label: 'Product Sales' },
              { value: 'INSTALLATION', label: 'Installation' },
              { value: 'SERVICE', label: 'Service / Repair' },
              { value: 'AMC', label: 'AMC Contract' },
            ],
          },
        ]}
      />

      {/* New Invoice Modal */}
      <FormModal isOpen={invModal} onClose={() => setInvModal(false)} title="Create Tax Invoice">
        <form onSubmit={handleCreateInvoice} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Customer *</label>
              <select required value={invForm.customer} onChange={(e) => setInvForm({ ...invForm, customer: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Select Customer</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Invoice Type</label>
              <select value={invForm.invoice_type} onChange={(e) => setInvForm({ ...invForm, invoice_type: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="PRODUCT_SALES">Product Sales</option>
                <option value="INSTALLATION">Installation</option>
                <option value="SERVICE">Service / Repair</option>
                <option value="AMC">AMC Contract</option>
                <option value="SPARE_PARTS">Spare Parts</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Product / Item *</label>
            <select required value={invForm.product} onChange={(e) => {
              const p = products.find((x) => String(x.id) === e.target.value);
              setInvForm({ ...invForm, product: e.target.value, price: p?.price || '' });
            }} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select Item</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.product_code} - {p.product_name} (₹{p.price})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Quantity *</label>
              <input type="number" min="1" required value={invForm.quantity} onChange={(e) => setInvForm({ ...invForm, quantity: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Unit Price (₹) *</label>
              <input type="number" required value={invForm.price} onChange={(e) => setInvForm({ ...invForm, price: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setInvModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white">Generate Invoice</button>
          </div>
        </form>
      </FormModal>

      {/* Payment Allocation Modal */}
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
