import React, { useEffect, useState } from 'react';
import { ArrowRightCircle, Plus } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

export const Sales = () => {
  const [tab, setTab] = useState('quotations');
  const [leads, setLeads] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const [leadModal, setLeadModal] = useState(false);
  const [leadForm, setLeadForm] = useState({ customer: '', source: 'Website', stage: 'NEW_LEAD', follow_up_date: '', notes: '' });

  const [quotModal, setQuotModal] = useState(false);
  const [quotForm, setQuotForm] = useState({ customer: '', product: '', quantity: 1, price: '', installation_charges: '1500', overall_discount: '0' });

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      apiClient.get('/leads/').catch(() => ({ data: [] })),
      apiClient.get('/quotations/').catch(() => ({ data: [] })),
      apiClient.get('/sales-orders/').catch(() => ({ data: [] })),
      apiClient.get('/customers/').catch(() => ({ data: [] })),
      apiClient.get('/products/').catch(() => ({ data: [] })),
    ])
      .then(([lRes, qRes, oRes, cRes, pRes]) => {
        setLeads(Array.isArray(lRes.data) ? lRes.data : lRes.data.results || []);
        setQuotations(Array.isArray(qRes.data) ? qRes.data : qRes.data.results || []);
        setOrders(Array.isArray(oRes.data) ? oRes.data : oRes.data.results || []);
        setCustomers(Array.isArray(cRes.data) ? cRes.data : cRes.data.results || []);
        setProducts(Array.isArray(pRes.data) ? pRes.data : pRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, []);

  const handleCreateLead = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/leads/', {
        ...leadForm,
        follow_up_date: leadForm.follow_up_date || null,
      });
      setLeadModal(false);
      setLeadForm({ customer: '', source: 'Website', stage: 'NEW_LEAD', follow_up_date: '', notes: '' });
      setMsg('Lead created successfully.');
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Failed to create lead.');
    }
  };

  const handleCreateQuotation = async (e) => {
    e.preventDefault();
    try {
      const selectedProd = products.find((p) => String(p.id) === String(quotForm.product));
      const unitPrice = quotForm.price || selectedProd?.price || 0;
      const qRes = await apiClient.post('/quotations/', {
        customer: quotForm.customer,
        status: 'Open',
        installation_charges: quotForm.installation_charges || 0,
        overall_discount: quotForm.overall_discount || 0,
        items: [
          {
            line_num: 1,
            item: quotForm.product,
            quantity: quotForm.quantity,
            price: unitPrice,
            tax_percent: selectedProd?.gst_rate || 18,
          },
        ],
      });
      setQuotModal(false);
      setQuotForm({ customer: '', product: '', quantity: 1, price: '', installation_charges: '1500', overall_discount: '0' });
      setMsg(`Quotation ${qRes.data.quotation_num || ''} created.`);
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Failed to create quotation.');
    }
  };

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
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 bg-white p-1">
            {['leads', 'quotations', 'orders'].map((t) => (
              <button
                key={t}
                onClick={() => { setTab(t); setStatusFilter(''); }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${tab === t ? 'bg-blue-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {t}
              </button>
            ))}
          </div>
          {tab === 'leads' && (
            <button onClick={() => setLeadModal(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800">
              <Plus className="h-4 w-4" /> New Lead
            </button>
          )}
          {tab === 'quotations' && (
            <button onClick={() => setQuotModal(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800">
              <Plus className="h-4 w-4" /> New Quotation
            </button>
          )}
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
          data={leads.filter((l) => !statusFilter || l.stage === statusFilter)}
          searchPlaceholder="Search leads by customer or source..."
          filters={[
            {
              label: 'All Pipeline Stages',
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { value: 'NEW_LEAD', label: 'New Lead' },
                { value: 'CONTACTED', label: 'Contacted' },
                { value: 'WATER_TEST_PENDING', label: 'Water Test Pending' },
                { value: 'WATER_TEST_COMPLETED', label: 'Water Test Completed' },
                { value: 'QUOTATION_SENT', label: 'Quotation Sent' },
                { value: 'WON', label: 'Won' },
                { value: 'LOST', label: 'Lost' },
              ],
            },
          ]}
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
          data={quotations.filter((q) => !statusFilter || q.status === statusFilter)}
          searchPlaceholder="Search quotations by # or customer..."
          filters={[
            {
              label: 'All Statuses',
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { value: 'Draft', label: 'Draft' },
                { value: 'Open', label: 'Open' },
                { value: 'Closed', label: 'Closed' },
                { value: 'Canceled', label: 'Canceled' },
              ],
            },
          ]}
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
          data={orders.filter((o) => !statusFilter || o.payment_status === statusFilter)}
          searchPlaceholder="Search orders by # or customer..."
          filters={[
            {
              label: 'All Payment Statuses',
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { value: 'PENDING', label: 'Pending' },
                { value: 'PARTIAL', label: 'Partial' },
                { value: 'PAID', label: 'Paid' },
              ],
            },
          ]}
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

      {/* New Lead Modal */}
      <FormModal isOpen={leadModal} onClose={() => setLeadModal(false)} title="Create Sales Lead">
        <form onSubmit={handleCreateLead} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Customer *</label>
            <select required value={leadForm.customer} onChange={(e) => setLeadForm({ ...leadForm, customer: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select Customer</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Source</label>
              <select value={leadForm.source} onChange={(e) => setLeadForm({ ...leadForm, source: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="Website">Website</option>
                <option value="Referral">Referral</option>
                <option value="Walk-in">Walk-in</option>
                <option value="Cold Call">Cold Call</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Follow-up Date</label>
              <input type="date" value={leadForm.follow_up_date} onChange={(e) => setLeadForm({ ...leadForm, follow_up_date: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setLeadModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white">Save Lead</button>
          </div>
        </form>
      </FormModal>

      {/* New Quotation Modal */}
      <FormModal isOpen={quotModal} onClose={() => setQuotModal(false)} title="Create Water Purifier Quotation">
        <form onSubmit={handleCreateQuotation} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Customer *</label>
            <select required value={quotForm.customer} onChange={(e) => setQuotForm({ ...quotForm, customer: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select Customer</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Purifier / Product *</label>
            <select required value={quotForm.product} onChange={(e) => {
              const prod = products.find((p) => String(p.id) === e.target.value);
              setQuotForm({ ...quotForm, product: e.target.value, price: prod?.price || '' });
            }} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select Product</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.product_code} - {p.product_name} (₹{p.price})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Qty *</label>
              <input type="number" min="1" required value={quotForm.quantity} onChange={(e) => setQuotForm({ ...quotForm, quantity: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Unit Price (₹) *</label>
              <input type="number" required value={quotForm.price} onChange={(e) => setQuotForm({ ...quotForm, price: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Install Fee (₹)</label>
              <input type="number" value={quotForm.installation_charges} onChange={(e) => setQuotForm({ ...quotForm, installation_charges: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setQuotModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white">Create Quotation</button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
