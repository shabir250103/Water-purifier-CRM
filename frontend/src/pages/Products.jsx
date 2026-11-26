import React, { useEffect, useState } from 'react';
import { Plus, Pencil, SlidersHorizontal } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

const EMPTY_PROD = {
  product_code: '', name: '', brand: '', model_number: '', category: 'DOMESTIC_RO',
  product_type: 'PURIFIER', cost_price: '', price: '', gst_rate: '18',
  hsn_code: '84212190', warranty_months: '12', description: ''
};

const EMPTY_SPEC = {
  purification_technology: 'RO + UV + UF + TDS Controller',
  storage_capacity_litres: '12.00',
  purification_rate_lph: '15.00',
  membrane_type: '75 GPD Thin Film Composite',
  filter_stages: 6,
  max_input_tds_ppm: 2000,
  power_consumption_watts: '60W',
  installation_type: 'Wall Mount / Counter Top',
};

export const Products = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_PROD);

  const [specModal, setSpecModal] = useState(null);
  const [specForm, setSpecForm] = useState(EMPTY_SPEC);
  const [msg, setMsg] = useState('');

  const fetchProducts = () => {
    setLoading(true);
    apiClient.get('/products/')
      .then((res) => setProducts(Array.isArray(res.data) ? res.data : res.data.results || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchProducts(); }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_PROD);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditingId(row.id);
    setForm({
      product_code: row.product_code || '',
      name: row.name || row.product_name || '',
      brand: row.brand || '',
      model_number: row.model_number || '',
      category: row.category || 'DOMESTIC_RO',
      product_type: row.product_type || 'PURIFIER',
      cost_price: row.cost_price || '',
      price: row.price || '',
      gst_rate: row.gst_rate || '18',
      hsn_code: row.hsn_code || '',
      warranty_months: row.warranty_months || '12',
      description: row.description || '',
    });
    setModalOpen(true);
  };

  const openSpecs = (row) => {
    setSpecModal(row);
    if (row.specifications) {
      setSpecForm({ ...EMPTY_SPEC, ...row.specifications });
    } else {
      setSpecForm(EMPTY_SPEC);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingId) {
      await apiClient.patch(`/products/${editingId}/`, form);
      setMsg('Product updated successfully.');
    } else {
      await apiClient.post('/products/', form);
      setMsg('Product added to catalogue.');
    }
    setModalOpen(false);
    fetchProducts();
  };

  const handleSaveSpecs = async (e) => {
    e.preventDefault();
    await apiClient.post(`/products/${specModal.id}/specifications/`, specForm);
    setSpecModal(null);
    setMsg('Purifier specifications saved.');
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
    {
      header: 'Actions',
      accessor: 'id',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button onClick={() => openEdit(r)} title="Edit Product" className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-800 hover:bg-blue-100">
            <Pencil className="h-3.5 w-3.5" />
          </button>
          {r.product_type === 'PURIFIER' && (
            <button onClick={() => openSpecs(r)} title="Purifier Specs" className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2 py-1 text-xs font-medium text-teal-800 hover:bg-teal-100">
              <SlidersHorizontal className="h-3.5 w-3.5" /> Specs
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Water Purifier & Spares Catalogue</h2>
          <p className="text-sm text-slate-500">Manage RO/UV/UF purifiers, technical specifications, membranes, filters, and spare parts.</p>
        </div>
        <button onClick={openCreate} className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
          <Plus className="h-4 w-4" /> Add Product
        </button>
      </div>

      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{msg}</div>}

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

      <FormModal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Product' : 'Add Purifier or Spare Part'} maxWidth="max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Product Code / SKU *</label>
              <input required value={form.product_code} onChange={(e) => setForm({ ...form, product_code: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Brand</label>
              <input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Model Number</label>
              <input value={form.model_number} onChange={(e) => setForm({ ...form, model_number: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Product Name *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">HSN Code</label>
              <input value={form.hsn_code} onChange={(e) => setForm({ ...form, hsn_code: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Cost Price (₹)</label>
              <input type="number" step="0.01" value={form.cost_price} onChange={(e) => setForm({ ...form, cost_price: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Selling Price (₹) *</label>
              <input type="number" step="0.01" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">GST Rate (%)</label>
              <input type="number" step="0.01" value={form.gst_rate} onChange={(e) => setForm({ ...form, gst_rate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Warranty (Mo)</label>
              <input type="number" value={form.warranty_months} onChange={(e) => setForm({ ...form, warranty_months: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Description</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-5 py-2 text-sm font-semibold text-white">
              {editingId ? 'Update Product' : 'Save Product'}
            </button>
          </div>
        </form>
      </FormModal>

      {/* Purifier Technical Specifications Modal */}
      <FormModal isOpen={!!specModal} onClose={() => setSpecModal(null)} title={`Technical Specifications — ${specModal?.product_name || ''}`} maxWidth="max-w-2xl">
        <form onSubmit={handleSaveSpecs} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">Purification Technology *</label>
              <input required value={specForm.purification_technology} onChange={(e) => setSpecForm({ ...specForm, purification_technology: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Storage Capacity (Litres)</label>
              <input type="number" step="0.1" value={specForm.storage_capacity_litres} onChange={(e) => setSpecForm({ ...specForm, storage_capacity_litres: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Purification Rate (LPH)</label>
              <input type="number" step="0.1" value={specForm.purification_rate_lph} onChange={(e) => setSpecForm({ ...specForm, purification_rate_lph: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Membrane Specification</label>
              <input value={specForm.membrane_type} onChange={(e) => setSpecForm({ ...specForm, membrane_type: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Filter Stages</label>
              <input type="number" value={specForm.filter_stages} onChange={(e) => setSpecForm({ ...specForm, filter_stages: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Max Input TDS (ppm)</label>
              <input type="number" value={specForm.max_input_tds_ppm} onChange={(e) => setSpecForm({ ...specForm, max_input_tds_ppm: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Installation Type</label>
              <input value={specForm.installation_type} onChange={(e) => setSpecForm({ ...specForm, installation_type: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSpecModal(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-teal-600 px-5 py-2 text-sm font-semibold text-white">Save Specifications</button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
