import React, { useEffect, useState } from 'react';
import { Plus, Pencil, FileText, Wrench } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

export const SalesOrders = () => {
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    customer: '', status: 'Open', payment_status: 'PENDING', delivery_status: 'PENDING',
    product: '', quantity: 1, price: '', installation_charges: '1500'
  });

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      apiClient.get('/sales-orders/').catch(() => ({ data: [] })),
      apiClient.get('/customers/').catch(() => ({ data: [] })),
      apiClient.get('/products/').catch(() => ({ data: [] })),
    ])
      .then(([oRes, cRes, pRes]) => {
        setOrders(Array.isArray(oRes.data) ? oRes.data : oRes.data.results || []);
        setCustomers(Array.isArray(cRes.data) ? cRes.data : cRes.data.results || []);
        setProducts(Array.isArray(pRes.data) ? pRes.data : pRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, []);

  const openEdit = (row) => {
    setEditingId(row.id);
    setForm({
      customer: row.customer || '',
      status: row.status || 'Open',
      payment_status: row.payment_status || 'PENDING',
      delivery_status: row.delivery_status || 'PENDING',
      product: '',
      quantity: 1,
      price: '',
      installation_charges: row.installation_charges || '0',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await apiClient.patch(`/sales-orders/${editingId}/`, {
          customer: form.customer,
          status: form.status,
          payment_status: form.payment_status,
          delivery_status: form.delivery_status,
        });
        setMsg('Sales Order updated.');
      } else {
        const prod = products.find((p) => String(p.id) === String(form.product));
        const unitPrice = form.price || prod?.price || 0;
        const res = await apiClient.post('/sales-orders/', {
          customer: form.customer,
          status: form.status,
          payment_status: form.payment_status,
          delivery_status: form.delivery_status,
          installation_charges: form.installation_charges || 0,
          items: [{ line_num: 1, item: form.product, quantity: form.quantity, price: unitPrice, tax_percent: prod?.gst_rate || 18 }],
        });
        setMsg(`Sales Order ${res.data.sales_order_num || ''} created.`);
      }
      setModalOpen(false);
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Failed to save Sales Order.');
    }
  };

  const handleConvertToInvoice = async (id) => {
    try {
      const res = await apiClient.post(`/sales-orders/${id}/convert-to-invoice/`);
      setMsg(`Invoice ${res.data.invoice_num || ''} generated from Sales Order.`);
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Could not convert to invoice.');
    }
  };

  const handleConvertToInstallation = async (row) => {
    try {
      const res = await apiClient.post('/installations/', {
        customer: row.customer,
        customer_site: row.customer_site || null,
        sales_order: row.id,
        status: 'scheduled',
        notes: `Scheduled from Sales Order ${row.sales_order_num}`,
      });
      setMsg(`Installation ${res.data.installation_num || ''} created from Sales Order ${row.sales_order_num}.`);
    } catch (err) {
      setMsg(err.response?.data?.error || 'Could not create installation.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Sales Orders</h2>
          <p className="text-sm text-slate-500">Manage confirmed purifier orders, delivery status, and invoice generation.</p>
        </div>
        <button onClick={() => { setEditingId(null); setForm({ customer: '', status: 'Open', payment_status: 'PENDING', delivery_status: 'PENDING', product: '', quantity: 1, price: '', installation_charges: '1500' }); setModalOpen(true); }} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
          <Plus className="h-4 w-4" /> New Sales Order
        </button>
      </div>

      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{msg}</div>}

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
          { header: 'Customer', accessor: 'customer_name', render: (r) => <span className="font-medium text-slate-900">{r.customer_name}</span> },
          { header: 'Date', accessor: 'doc_date' },
          { header: 'Grand Total', accessor: 'grand_total', render: (r) => <span className="font-semibold">₹{Number(r.grand_total || 0).toLocaleString()}</span> },
          { header: 'Payment', accessor: 'payment_status', render: (r) => <StatusBadge status={r.payment_status || 'PENDING'} /> },
          { header: 'Delivery', accessor: 'delivery_status', render: (r) => <StatusBadge status={r.delivery_status || 'PENDING'} /> },
          { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
          {
            header: 'Actions',
            accessor: 'id',
            render: (r) => (
              <div className="flex items-center gap-1.5">
                <button onClick={() => openEdit(r)} title="Edit Order" className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-800 hover:bg-blue-100">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                {r.status !== 'Closed' && r.status !== 'Canceled' && (
                  <>
                    <button onClick={() => handleConvertToInvoice(r.id)} className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2 py-1 text-xs font-medium text-white hover:bg-teal-700">
                      <FileText className="h-3.5 w-3.5" /> Invoice
                    </button>
                    <button onClick={() => handleConvertToInstallation(r)} className="inline-flex items-center gap-1 rounded-lg bg-blue-900 px-2 py-1 text-xs font-medium text-white hover:bg-blue-800">
                      <Wrench className="h-3.5 w-3.5" /> To Install
                    </button>
                  </>
                )}
              </div>
            ),
          },
        ]}
      />

      <FormModal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Sales Order' : 'Create Sales Order'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Customer *</label>
            <select required value={form.customer} onChange={(e) => setForm({ ...form, customer: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select Customer</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          {!editingId && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Purifier / Product *</label>
                <select required value={form.product} onChange={(e) => {
                  const p = products.find((x) => String(x.id) === e.target.value);
                  setForm({ ...form, product: e.target.value, price: p?.price || '' });
                }} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  <option value="">Select Product</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.product_code} - {p.product_name} (₹{p.price})</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Quantity *</label>
                  <input type="number" min="1" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Unit Price (₹) *</label>
                  <input type="number" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </div>
            </>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Payment Status</label>
              <select value={form.payment_status} onChange={(e) => setForm({ ...form, payment_status: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="PENDING">Pending</option>
                <option value="PARTIAL">Partial</option>
                <option value="PAID">Paid</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Delivery Status</label>
              <select value={form.delivery_status} onChange={(e) => setForm({ ...form, delivery_status: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="PENDING">Pending</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="DELIVERED">Delivered</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white">{editingId ? 'Update Order' : 'Create Order'}</button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
