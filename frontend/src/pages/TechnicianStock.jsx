import React, { useEffect, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/ui/DataTable';
import { FormModal } from '../components/ui/FormModal';

export const TechnicianStock = () => {
  const { isTechnician } = useAuth();
  const [techStocks, setTechStocks] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [techFilter, setTechFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ from_warehouse: '', to_technician: '', product: '', quantity: 1, notes: '' });
  const [msg, setMsg] = useState('');

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      apiClient.get('/technician-stock/').catch(() => ({ data: [] })),
      !isTechnician ? apiClient.get('/warehouses/').catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      !isTechnician ? apiClient.get('/products/').catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      !isTechnician ? apiClient.get('/technicians/').catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
    ])
      .then(([tsRes, wRes, pRes, tRes]) => {
        setTechStocks(Array.isArray(tsRes.data) ? tsRes.data : tsRes.data.results || []);
        setWarehouses(Array.isArray(wRes.data) ? wRes.data : wRes.data.results || []);
        setProducts(Array.isArray(pRes.data) ? pRes.data : pRes.data.results || []);
        setTechnicians(Array.isArray(tRes.data) ? tRes.data : tRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, [isTechnician]);

  const handleIssue = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/transfers/', form);
      setModalOpen(false);
      setForm({ from_warehouse: '', to_technician: '', product: '', quantity: 1, notes: '' });
      setMsg('Spare parts issued to technician van stock.');
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Issue failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Technician Van Stock</h2>
          <p className="text-sm text-slate-500">Track filters, membranes, and spare parts allocated to each field technician.</p>
        </div>
        {!isTechnician && (
          <button onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700">
            <ArrowLeftRight className="h-4 w-4" /> Issue to Technician
          </button>
        )}
      </div>

      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{msg}</div>}

      <DataTable
        loading={loading}
        data={techStocks.filter((s) => !techFilter || String(s.technician) === String(techFilter))}
        searchPlaceholder="Search by technician, SKU, spare part..."
        filters={!isTechnician ? [
          {
            label: 'All Technicians',
            value: techFilter,
            onChange: setTechFilter,
            options: technicians.map((t) => ({ value: String(t.id), label: t.name })),
          },
        ] : []}
        columns={[
          { header: 'Technician', accessor: 'technician_name', render: (r) => <span className="font-medium text-slate-900">{r.technician_name}</span> },
          { header: 'SKU', accessor: 'product_code', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.product_code}</span> },
          { header: 'Spare Part / Filter', accessor: 'product_name' },
          { header: 'Allocated Qty', accessor: 'quantity', render: (r) => <span className="font-bold text-teal-700">{r.quantity}</span> },
        ]}
      />

      <FormModal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Issue Parts to Technician Van Stock">
        <form onSubmit={handleIssue} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">From Warehouse *</label>
              <select required value={form.from_warehouse} onChange={(e) => setForm({ ...form, from_warehouse: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Select Warehouse</option>
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Technician *</label>
              <select required value={form.to_technician} onChange={(e) => setForm({ ...form, to_technician: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Select Technician</option>
                {technicians.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Spare Part / Filter *</label>
              <select required value={form.product} onChange={(e) => setForm({ ...form, product: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Select Part</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.product_code} - {p.product_name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Quantity *</label>
              <input type="number" min="1" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white">Issue Stock</button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
