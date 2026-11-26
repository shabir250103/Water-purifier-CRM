import React, { useEffect, useState } from 'react';
import { ArrowRightCircle, Plus, Pencil, Trash2 } from 'lucide-react';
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
  const [editingLeadId, setEditingLeadId] = useState(null);
  const [leadForm, setLeadForm] = useState({ customer: '', source: 'Website', stage: 'NEW_LEAD', follow_up_date: '', notes: '' });

  const [quotModal, setQuotModal] = useState(false);
  const [editingQuotId, setEditingQuotId] = useState(null);
  const [quotForm, setQuotForm] = useState({
    customer: '', status: 'Open', installation_charges: '1500', transportation_charges: '0', overall_discount: '0',
    lines: [{ item: '', quantity: 1, price: 0, discount_percent: 0, tax_percent: 18 }]
  });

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

  const openEditLead = (row) => {
    setEditingLeadId(row.id);
    setLeadForm({
      customer: row.customer || '',
      source: row.source || 'Website',
      stage: row.stage || 'NEW_LEAD',
      follow_up_date: row.follow_up_date || '',
      notes: row.notes || '',
    });
    setLeadModal(true);
  };

  const handleSaveLead = async (e) => {
    e.preventDefault();
    const payload = { ...leadForm, follow_up_date: leadForm.follow_up_date || null };
    try {
      if (editingLeadId) {
        await apiClient.patch(`/leads/${editingLeadId}/`, payload);
        setMsg('Lead updated.');
      } else {
        await apiClient.post('/leads/', payload);
        setMsg('Lead created.');
      }
      setLeadModal(false);
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Failed to save lead.');
    }
  };

  const openCreateQuotation = () => {
    setEditingQuotId(null);
    setQuotForm({
      customer: '', status: 'Open', installation_charges: '1500', transportation_charges: '0', overall_discount: '0',
      lines: [{ item: '', quantity: 1, price: 0, discount_percent: 0, tax_percent: 18 }]
    });
    setQuotModal(true);
  };

  const openEditQuotation = (row) => {
    setEditingQuotId(row.id);
    setQuotForm({
      customer: row.customer || '',
      status: row.status || 'Open',
      installation_charges: row.installation_charges || '0',
      transportation_charges: row.transportation_charges || '0',
      overall_discount: row.overall_discount || '0',
      lines: (row.items || []).length > 0 ? row.items.map((l) => ({
        item: l.item || '',
        quantity: l.quantity || 1,
        price: l.price || 0,
        discount_percent: l.discount_percent || 0,
        tax_percent: l.tax_percent || 18,
      })) : [{ item: '', quantity: 1, price: 0, discount_percent: 0, tax_percent: 18 }]
    });
    setQuotModal(true);
  };

  const updateLine = (idx, field, val) => {
    const next = [...quotForm.lines];
    next[idx] = { ...next[idx], [field]: val };
    if (field === 'item') {
      const p = products.find((x) => String(x.id) === String(val));
      if (p) {
        next[idx].price = Number(p.price || 0);
        next[idx].tax_percent = Number(p.gst_rate || 18);
      }
    }
    setQuotForm({ ...quotForm, lines: next });
  };

  const handleSaveQuotation = async (e) => {
    e.preventDefault();
    try {
      if (editingQuotId) {
        await apiClient.patch(`/quotations/${editingQuotId}/`, {
          customer: quotForm.customer,
          status: quotForm.status,
          installation_charges: quotForm.installation_charges || 0,
          transportation_charges: quotForm.transportation_charges || 0,
          overall_discount: quotForm.overall_discount || 0,
        });
        setMsg('Quotation updated.');
      } else {
        const res = await apiClient.post('/quotations/', {
          customer: quotForm.customer,
          status: quotForm.status,
          installation_charges: quotForm.installation_charges || 0,
          transportation_charges: quotForm.transportation_charges || 0,
          overall_discount: quotForm.overall_discount || 0,
          items: quotForm.lines.map((l, i) => ({ ...l, line_num: i + 1 })),
        });
        setMsg(`Quotation ${res.data.quotation_num || ''} created.`);
      }
      setQuotModal(false);
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Failed to save quotation.');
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

  const calcPreviewTotal = () => {
    let sub = 0;
    let tax = 0;
    quotForm.lines.forEach((l) => {
      const base = Number(l.quantity || 0) * Number(l.price || 0);
      const disc = (base * Number(l.discount_percent || 0)) / 100;
      const taxable = base - disc;
      sub += taxable;
      tax += (taxable * Number(l.tax_percent || 0)) / 100;
    });
    const extra = Number(quotForm.installation_charges || 0) + Number(quotForm.transportation_charges || 0);
    return Math.max(0, sub + extra + tax - Number(quotForm.overall_discount || 0));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Sales Pipeline & Order Processing</h2>
          <p className="text-sm text-slate-500">Manage leads, multi-line quotations with GST & installation charges, and sales orders.</p>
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
            <button onClick={() => { setEditingLeadId(null); setLeadForm({ customer: '', source: 'Website', stage: 'NEW_LEAD', follow_up_date: '', notes: '' }); setLeadModal(true); }} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800">
              <Plus className="h-4 w-4" /> New Lead
            </button>
          )}
          {tab === 'quotations' && (
            <button onClick={openCreateQuotation} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800">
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
            {
              header: 'Actions',
              accessor: 'id',
              render: (r) => (
                <button onClick={() => openEditLead(r)} title="Edit Lead" className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-800 hover:bg-blue-100">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              ),
            },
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
              render: (r) => (
                <div className="flex items-center gap-1.5">
                  <button onClick={() => openEditQuotation(r)} title="Edit Quotation" className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-800 hover:bg-blue-100">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  {r.status !== 'Closed' && r.status !== 'Canceled' && (
                    <button
                      onClick={() => handleConvertOrder(r.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-700"
                    >
                      <ArrowRightCircle className="h-3.5 w-3.5" /> Convert
                    </button>
                  )}
                </div>
              ),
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

      {/* Create / Edit Lead Modal */}
      <FormModal isOpen={leadModal} onClose={() => setLeadModal(false)} title={editingLeadId ? 'Edit Sales Lead' : 'Create Sales Lead'}>
        <form onSubmit={handleSaveLead} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Customer *</label>
            <select required value={leadForm.customer} onChange={(e) => setLeadForm({ ...leadForm, customer: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select Customer</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Pipeline Stage</label>
              <select value={leadForm.stage} onChange={(e) => setLeadForm({ ...leadForm, stage: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="NEW_LEAD">New Lead</option>
                <option value="CONTACTED">Contacted</option>
                <option value="WATER_TEST_PENDING">Water Test Pending</option>
                <option value="WATER_TEST_COMPLETED">Water Test Completed</option>
                <option value="PRODUCT_RECOMMENDED">Product Recommended</option>
                <option value="QUOTATION_SENT">Quotation Sent</option>
                <option value="NEGOTIATION">Negotiation</option>
                <option value="WON">Won</option>
                <option value="LOST">Lost</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Source</label>
              <select value={leadForm.source} onChange={(e) => setLeadForm({ ...leadForm, source: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="Website">Website</option>
                <option value="Referral">Referral</option>
                <option value="Walk-in">Walk-in</option>
                <option value="Cold Call">Cold Call</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Follow-up Date</label>
            <input type="date" value={leadForm.follow_up_date} onChange={(e) => setLeadForm({ ...leadForm, follow_up_date: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
            <textarea rows={2} value={leadForm.notes} onChange={(e) => setLeadForm({ ...leadForm, notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setLeadModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white">{editingLeadId ? 'Update Lead' : 'Save Lead'}</button>
          </div>
        </form>
      </FormModal>

      {/* Multi-line Create / Edit Quotation Modal */}
      <FormModal isOpen={quotModal} onClose={() => setQuotModal(false)} title={editingQuotId ? 'Edit Quotation' : 'Create Water Purifier Quotation'} maxWidth="max-w-3xl">
        <form onSubmit={handleSaveQuotation} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Customer *</label>
              <select required value={quotForm.customer} onChange={(e) => setQuotForm({ ...quotForm, customer: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Select Customer</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Status</label>
              <select value={quotForm.status} onChange={(e) => setQuotForm({ ...quotForm, status: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="Draft">Draft</option>
                <option value="Open">Open</option>
                <option value="Closed">Closed</option>
                <option value="Canceled">Canceled</option>
              </select>
            </div>
          </div>

          {!editingQuotId && (
            <div className="space-y-2 border-t border-slate-200 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-900">Line Items (Purifiers, Spares & Services)</span>
                <button type="button" onClick={() => setQuotForm({ ...quotForm, lines: [...quotForm.lines, { item: '', quantity: 1, price: 0, discount_percent: 0, tax_percent: 18 }] })} className="text-xs font-semibold text-teal-700 hover:underline">
                  + Add Line Item
                </button>
              </div>
              {quotForm.lines.map((line, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-end rounded-lg bg-slate-50 p-2.5 border border-slate-200">
                  <div className="col-span-5">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Product *</label>
                    <select required value={line.item} onChange={(e) => updateLine(idx, 'item', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs">
                      <option value="">Select Item</option>
                      {products.map((p) => <option key={p.id} value={p.id}>{p.product_code} - {p.product_name}</option>)}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Qty</label>
                    <input type="number" min="1" required value={line.quantity} onChange={(e) => updateLine(idx, 'quantity', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs" />
                  </div>
                  <div className="col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Price (₹)</label>
                    <input type="number" required value={line.price} onChange={(e) => updateLine(idx, 'price', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs" />
                  </div>
                  <div className="col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">GST %</label>
                    <input type="number" value={line.tax_percent} onChange={(e) => updateLine(idx, 'tax_percent', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs" />
                  </div>
                  <div className="col-span-1 flex justify-end">
                    {quotForm.lines.length > 1 && (
                      <button type="button" onClick={() => setQuotForm({ ...quotForm, lines: quotForm.lines.filter((_, i) => i !== idx) })} className="p-1.5 text-red-500 hover:text-red-700">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-3 gap-3 border-t border-slate-200 pt-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Installation Charges (₹)</label>
              <input type="number" value={quotForm.installation_charges} onChange={(e) => setQuotForm({ ...quotForm, installation_charges: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Transportation (₹)</label>
              <input type="number" value={quotForm.transportation_charges} onChange={(e) => setQuotForm({ ...quotForm, transportation_charges: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Overall Discount (₹)</label>
              <input type="number" value={quotForm.overall_discount} onChange={(e) => setQuotForm({ ...quotForm, overall_discount: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          {!editingQuotId && (
            <div className="flex justify-end rounded-lg bg-blue-50 px-4 py-2 text-sm font-bold text-blue-950">
              Estimated Grand Total: ₹{calcPreviewTotal().toLocaleString()}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setQuotModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-5 py-2 text-sm font-semibold text-white">
              {editingQuotId ? 'Update Quotation' : 'Save Quotation'}
            </button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
