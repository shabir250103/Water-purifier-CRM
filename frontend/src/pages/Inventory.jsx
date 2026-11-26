import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeftRight, SlidersHorizontal } from 'lucide-react';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

export const Inventory = () => {
  const { isTechnician } = useAuth();
  const [tab, setTab] = useState(isTechnician ? 'technician' : 'warehouse');
  const [stocks, setStocks] = useState([]);
  const [techStocks, setTechStocks] = useState([]);
  const [movements, setMovements] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [alertFilter, setAlertFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const [transferModal, setTransferModal] = useState(false);
  const [transferForm, setTransferForm] = useState({ from_warehouse: '', to_technician: '', to_warehouse: '', product: '', quantity: 1, notes: '' });

  const [adjModal, setAdjModal] = useState(false);
  const [adjForm, setAdjForm] = useState({ warehouse: '', product: '', adjustment_type: 'ADD', quantity: 1, reason: '' });

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      !isTechnician ? apiClient.get('/inventory/stock/').catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      apiClient.get('/technician-stock/').catch(() => ({ data: [] })),
      !isTechnician ? apiClient.get('/inventory/movements/').catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      !isTechnician ? apiClient.get('/warehouses/').catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      !isTechnician ? apiClient.get('/products/').catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      !isTechnician ? apiClient.get('/technicians/').catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
    ])
      .then(([sRes, tRes, mRes, wRes, pRes, techRes]) => {
        setStocks(Array.isArray(sRes.data) ? sRes.data : sRes.data.results || []);
        setTechStocks(Array.isArray(tRes.data) ? tRes.data : tRes.data.results || []);
        setMovements(Array.isArray(mRes.data) ? mRes.data : mRes.data.results || []);
        setWarehouses(Array.isArray(wRes.data) ? wRes.data : wRes.data.results || []);
        setProducts(Array.isArray(pRes.data) ? pRes.data : pRes.data.results || []);
        setTechnicians(Array.isArray(techRes.data) ? techRes.data : techRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, [isTechnician]);

  const handleTransfer = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/transfers/', {
        from_warehouse: transferForm.from_warehouse,
        to_technician: transferForm.to_technician || null,
        to_warehouse: transferForm.to_warehouse || null,
        product: transferForm.product,
        quantity: transferForm.quantity,
        notes: transferForm.notes,
      });
      setTransferModal(false);
      setTransferForm({ from_warehouse: '', to_technician: '', to_warehouse: '', product: '', quantity: 1, notes: '' });
      setMsg('Stock transferred successfully.');
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Transfer failed.');
    }
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/adjustments/', adjForm);
      setAdjModal(false);
      setAdjForm({ warehouse: '', product: '', adjustment_type: 'ADD', quantity: 1, reason: '' });
      setMsg('Stock adjusted successfully.');
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Adjustment failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Inventory & Technician Stock</h2>
          <p className="text-sm text-slate-500">Track warehouse stock, low-stock alerts, technician van stock, and stock movements.</p>
        </div>
        {!isTechnician && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-slate-200 bg-white p-1">
              {['warehouse', 'technician', 'movements'].map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${tab === t ? 'bg-blue-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                  {t}
                </button>
              ))}
            </div>
            <button onClick={() => setTransferModal(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700">
              <ArrowLeftRight className="h-3.5 w-3.5" /> Transfer / Issue
            </button>
            <button onClick={() => setAdjModal(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800">
              <SlidersHorizontal className="h-3.5 w-3.5" /> Adjust Stock
            </button>
          </div>
        )}
      </div>

      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{msg}</div>}

      {tab === 'warehouse' && !isTechnician && (
        <DataTable
          loading={loading}
          data={stocks.filter((s) => !alertFilter || (alertFilter === 'low' ? s.is_low_stock : !s.is_low_stock))}
          searchPlaceholder="Search by warehouse, SKU, product..."
          filters={[
            {
              label: 'All Stock Levels',
              value: alertFilter,
              onChange: setAlertFilter,
              options: [
                { value: 'low', label: 'Low Stock Only' },
                { value: 'ok', label: 'Healthy Stock' },
              ],
            },
          ]}
          columns={[
            { header: 'Warehouse', accessor: 'warehouse_name' },
            { header: 'SKU', accessor: 'product_code', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.product_code}</span> },
            { header: 'Product', accessor: 'product_name' },
            { header: 'On Hand', accessor: 'quantity', render: (r) => <span className="font-semibold">{r.quantity}</span> },
            { header: 'Reserved', accessor: 'reserved_quantity' },
            { header: 'Available', accessor: 'available_quantity', render: (r) => <span className="font-bold text-teal-700">{r.available_quantity}</span> },
            {
              header: 'Alert',
              accessor: 'is_low_stock',
              render: (r) => r.is_low_stock ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 border border-red-200">
                  <AlertTriangle className="h-3 w-3" /> Low Stock
                </span>
              ) : <StatusBadge status="ACTIVE" />
            },
          ]}
        />
      )}

      {tab === 'technician' && (
        <DataTable
          loading={loading}
          data={techStocks}
          searchPlaceholder="Search technician van stock..."
          columns={[
            { header: 'Technician', accessor: 'technician_name', render: (r) => <span className="font-medium text-slate-900">{r.technician_name}</span> },
            { header: 'SKU', accessor: 'product_code', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.product_code}</span> },
            { header: 'Spare Part / Filter', accessor: 'product_name' },
            { header: 'Allocated Qty', accessor: 'quantity', render: (r) => <span className="font-bold text-teal-700">{r.quantity}</span> },
          ]}
        />
      )}

      {tab === 'movements' && !isTechnician && (
        <DataTable
          loading={loading}
          data={movements}
          searchPlaceholder="Search stock movements..."
          columns={[
            { header: 'Type', accessor: 'movement_type', render: (r) => <StatusBadge status={r.movement_type} /> },
            { header: 'SKU', accessor: 'product_code' },
            { header: 'Qty', accessor: 'quantity', render: (r) => <span className="font-semibold">{r.quantity}</span> },
            { header: 'Warehouse', accessor: 'warehouse_name', render: (r) => r.warehouse_name || '-' },
            { header: 'Technician', accessor: 'technician_name', render: (r) => r.technician_name || '-' },
            { header: 'Reference', accessor: 'reference_id', render: (r) => r.reference_id || '-' },
            { header: 'Notes', accessor: 'notes' },
          ]}
        />
      )}

      {/* Stock Transfer / Issue to Technician Modal */}
      <FormModal isOpen={transferModal} onClose={() => setTransferModal(false)} title="Transfer Stock / Issue to Technician">
        <form onSubmit={handleTransfer} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">From Warehouse *</label>
              <select required value={transferForm.from_warehouse} onChange={(e) => setTransferForm({ ...transferForm, from_warehouse: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Select Warehouse</option>
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">To Technician (Van Stock)</label>
              <select value={transferForm.to_technician} onChange={(e) => setTransferForm({ ...transferForm, to_technician: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Select Technician (Optional)</option>
                {technicians.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Product / Spare Part *</label>
              <select required value={transferForm.product} onChange={(e) => setTransferForm({ ...transferForm, product: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Select Product</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.product_code} - {p.product_name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Quantity *</label>
              <input type="number" min="1" required value={transferForm.quantity} onChange={(e) => setTransferForm({ ...transferForm, quantity: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
            <input value={transferForm.notes} onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })} placeholder="e.g. Weekly technician van issue" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTransferModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white">Execute Transfer</button>
          </div>
        </form>
      </FormModal>

      {/* Stock Adjustment Modal */}
      <FormModal isOpen={adjModal} onClose={() => setAdjModal(false)} title="Adjust Warehouse Stock">
        <form onSubmit={handleAdjust} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Warehouse *</label>
              <select required value={adjForm.warehouse} onChange={(e) => setAdjForm({ ...adjForm, warehouse: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Select Warehouse</option>
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Adjustment Type</label>
              <select value={adjForm.adjustment_type} onChange={(e) => setAdjForm({ ...adjForm, adjustment_type: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="ADD">Add Stock</option>
                <option value="SUBTRACT">Deduct Stock</option>
                <option value="DAMAGED">Mark Damaged</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Product *</label>
              <select required value={adjForm.product} onChange={(e) => setAdjForm({ ...adjForm, product: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Select Product</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.product_code} - {p.product_name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Quantity *</label>
              <input type="number" min="1" required value={adjForm.quantity} onChange={(e) => setAdjForm({ ...adjForm, quantity: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Reason *</label>
            <input required value={adjForm.reason} onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })} placeholder="e.g. Physical audit count" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAdjModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white">Save Adjustment</button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
