import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

export const Products = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    product_code: '', name: '', brand: '', category: 'DOMESTIC_RO',
    product_type: 'PURIFIER', cost_price: '', price: '', gst_rate: '18', warranty_months: '12'
  });

  const fetchProducts = () => {
    setLoading(true);
    apiClient.get('/products/')
      .then((res) => setProducts(Array.isArray(res.data) ? res.data : res.data.results || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchProducts(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await apiClient.post('/products/', form);
    setModalOpen(false);
    setForm({ product_code: '', name: '', brand: '', category: 'DOMESTIC_RO', product_type: 'PURIFIER', cost_price: '', price: '', gst_rate: '18', warranty_months: '12' });
    fetchProducts();
  };

  const columns = [
    { header: 'SKU / Code', accessor: 'product_code', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.product_code}</span> },
    { header: 'Product Name', accessor: 'product_name', render: (r) => <span className="font-medium text-slate-900">{r.product_name}</span> },
    { header: 'Category', accessor: 'category_display', render: (r) => <span className="text-xs">{r.category_display || r.category}</span> },
    { header: 'Type', accessor: 'product_type_display', render: (r) => <span className="rounded bg-slate-100 px-2 py-0.5 text-xs">{r.product_type_display || r.product_type}</span> },
    { header: 'Price', accessor: 'price', render: (r) => <span className="font-semibold">₹{Number(r.price || 0).toLocaleString()}</span> },
    { header: 'GST', accessor: 'gst_rate', render: (r) => `${r.gst_rate}%` },
    { header: 'Warranty', accessor: 'warranty_months', render: (r) => `${r.warranty_months} mo` },
    { header: 'Status', accessor: 'is_active', render: (r) => <StatusBadge status={r.is_active ? 'active' : 'inactive'} /> },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Water Purifier & Spares Catalogue</h2>
          <p className="text-sm text-slate-500">Manage RO/UV/UF purifiers, membranes, sediment filters, pumps, and accessories.</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
          <Plus className="h-4 w-4" /> Add Product
        </button>
      </div>

      <DataTable
        columns={columns}
        data={products.filter((p) => (!categoryFilter || p.category === categoryFilter) && (!typeFilter || p.product_type === typeFilter))}
        loading={loading}
        searchPlaceholder="Search by SKU, name, brand..."
        filters={[
          {
            label: 'All Categories',
            value: categoryFilter,
            onChange: setCategoryFilter,
            options: [
              { value: 'DOMESTIC_RO', label: 'Domestic RO' },
              { value: 'COMMERCIAL_RO', label: 'Commercial RO' },
              { value: 'INDUSTRIAL_RO', label: 'Industrial RO' },
              { value: 'UV_PURIFIER', label: 'UV Purifier' },
              { value: 'RO_UV_UF', label: 'RO + UV + UF' },
              { value: 'SEDIMENT_FILTER', label: 'Sediment Filter' },
              { value: 'CARBON_FILTER', label: 'Carbon Filter' },
              { value: 'RO_MEMBRANE', label: 'RO Membrane' },
              { value: 'PUMP', label: 'Booster Pump' },
            ],
          },
          {
            label: 'All Types',
            value: typeFilter,
            onChange: setTypeFilter,
            options: [
              { value: 'PURIFIER', label: 'Water Purifier' },
              { value: 'CONSUMABLE', label: 'Consumable / Filter' },
              { value: 'SPARE_PART', label: 'Spare Part' },
            ],
          },
        ]}
      />

      <FormModal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add Purifier or Spare Part">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Product Code / SKU *</label>
              <input required value={form.product_code} onChange={(e) => setForm({ ...form, product_code: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Brand</label>
              <input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Product Name *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="DOMESTIC_RO">Domestic RO</option>
                <option value="COMMERCIAL_RO">Commercial RO</option>
                <option value="INDUSTRIAL_RO">Industrial RO</option>
                <option value="UV_PURIFIER">UV Purifier</option>
                <option value="UF_PURIFIER">UF Purifier</option>
                <option value="RO_UV">RO + UV</option>
                <option value="RO_UV_UF">RO + UV + UF</option>
                <option value="WATER_SOFTENER">Water Softener</option>
                <option value="RO_MEMBRANE">RO Membrane</option>
                <option value="SEDIMENT_FILTER">Sediment Filter</option>
                <option value="CARBON_FILTER">Carbon Filter</option>
                <option value="PUMP">Booster Pump</option>
                <option value="SPARE_PARTS">Spare Parts</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Product Type</label>
              <select value={form.product_type} onChange={(e) => setForm({ ...form, product_type: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="PURIFIER">Water Purifier</option>
                <option value="CONSUMABLE">Filter / Membrane</option>
                <option value="SPARE_PART">Spare Part</option>
                <option value="ACCESSORY">Accessory</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Selling Price *</label>
              <input type="number" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">GST %</label>
              <input type="number" value={form.gst_rate} onChange={(e) => setForm({ ...form, gst_rate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Warranty (Mo)</label>
              <input type="number" value={form.warranty_months} onChange={(e) => setForm({ ...form, warranty_months: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white">Save Product</button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
