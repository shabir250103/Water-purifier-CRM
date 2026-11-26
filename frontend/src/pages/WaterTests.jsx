import React, { useEffect, useState } from 'react';
import { Plus, FlaskConical, Pencil, Eye, ArrowRightCircle } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { FormModal } from '../components/ui/FormModal';
import { DetailDrawer } from '../components/ui/DetailDrawer';

const EMPTY_WT = {
  customer: '', customer_site: '', water_source: 'borewell',
  input_tds: '', output_tds: '', ph_value: '7.2', hardness: '',
  turbidity: '', conductivity: '', technician_name: '', test_notes: ''
};

export const WaterTests = () => {
  const [tests, setTests] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sourceFilter, setSourceFilter] = useState('');
  const [techFilter, setTechFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_WT);

  const [recDrawer, setRecDrawer] = useState(false);
  const [recData, setRecData] = useState(null);
  const [msg, setMsg] = useState('');

  const fetchData = () => {
    setLoading(true);
    Promise.all([
      apiClient.get('/water-tests/'),
      apiClient.get('/customers/'),
      apiClient.get('/customer-sites/').catch(() => ({ data: [] })),
    ])
      .then(([tRes, cRes, sRes]) => {
        setTests(Array.isArray(tRes.data) ? tRes.data : tRes.data.results || []);
        setCustomers(Array.isArray(cRes.data) ? cRes.data : cRes.data.results || []);
        setSites(Array.isArray(sRes.data) ? sRes.data : sRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_WT);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditingId(row.id);
    setForm({
      customer: row.customer || '',
      customer_site: row.customer_site || '',
      water_source: row.water_source || 'borewell',
      input_tds: row.input_tds || '',
      output_tds: row.output_tds || '',
      ph_value: row.ph_value || '',
      hardness: row.hardness || '',
      turbidity: row.turbidity || '',
      conductivity: row.conductivity || '',
      technician_name: row.technician_name || '',
      test_notes: row.test_notes || '',
    });
    setModalOpen(true);
  };

  const openRecommendation = async (row) => {
    setRecDrawer(true);
    setRecData(null);
    const res = await apiClient.get(`/water-tests/${row.id}/recommendation/`);
    setRecData(res.data);
  };

  const handleConvertToQuotation = async (row) => {
    try {
      const recRes = await apiClient.get(`/water-tests/${row.id}/recommendation/`);
      const topProduct = (recRes.data.matching_products || [])[0];
      const items = topProduct
        ? [{ line_num: 1, item: topProduct.id, quantity: 1, price: topProduct.price, tax_percent: topProduct.gst_rate || 18 }]
        : [];
      const qRes = await apiClient.post('/quotations/', {
        customer: row.customer,
        customer_site: row.customer_site || null,
        water_test: row.id,
        status: 'Open',
        installation_charges: 1500,
        items,
      });
      setMsg(`Converted Water Test ${row.test_code} to Quotation ${qRes.data.quotation_num || ''}.`);
    } catch (err) {
      setMsg(err.response?.data?.error || 'Could not convert water test to quotation.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      customer_site: form.customer_site || null,
      output_tds: form.output_tds || null,
      ph_value: form.ph_value || null,
      hardness: form.hardness || null,
      turbidity: form.turbidity || null,
      conductivity: form.conductivity || null,
    };
    if (editingId) {
      await apiClient.patch(`/water-tests/${editingId}/`, payload);
    } else {
      await apiClient.post('/water-tests/', payload);
    }
    setModalOpen(false);
    fetchData();
  };

  const customerSites = sites.filter((s) => String(s.customer) === String(form.customer));

  const columns = [
    { header: 'Test Code', accessor: 'test_code', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.test_code}</span> },
    { header: 'Customer', accessor: 'customer_name', render: (r) => <span className="font-medium text-slate-900">{r.customer_name}</span> },
    { header: 'Site', accessor: 'site_name', render: (r) => r.site_name || '-' },
    { header: 'Source', accessor: 'water_source_display' },
    { header: 'Input TDS', accessor: 'input_tds', render: (r) => <span className="font-semibold text-amber-700">{r.input_tds} ppm</span> },
    { header: 'Hardness', accessor: 'hardness', render: (r) => (r.hardness ? `${r.hardness} ppm` : '-') },
    { header: 'Recommended', accessor: 'recommended_technology_display', render: (r) => <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-900">{r.recommended_technology_display || r.recommended_technology}</span> },
    { header: 'Date', accessor: 'test_date' },
    {
      header: 'Actions',
      accessor: 'id',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button onClick={() => openRecommendation(r)} title="View Recommendation" className="rounded-lg border border-teal-200 bg-teal-50 p-1.5 text-teal-800 hover:bg-teal-100">
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => openEdit(r)} title="Edit Water Test" className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-800 hover:bg-blue-100">
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => handleConvertToQuotation(r)} className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2 py-1 text-xs font-medium text-white hover:bg-teal-700">
            <ArrowRightCircle className="h-3.5 w-3.5" /> To Quotation
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Water Quality Testing</h2>
          <p className="text-sm text-slate-500">Record TDS, pH, hardness, turbidity readings and generate purifier recommendations.</p>
        </div>
        <button onClick={openCreate} className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700">
          <Plus className="h-4 w-4" /> New Water Test
        </button>
      </div>

      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{msg}</div>}

      <DataTable
        columns={columns}
        data={tests.filter((t) => (!sourceFilter || t.water_source === sourceFilter) && (!techFilter || t.recommended_technology === techFilter))}
        loading={loading}
        searchPlaceholder="Search by test code or customer..."
        filters={[
          {
            label: 'All Water Sources',
            value: sourceFilter,
            onChange: setSourceFilter,
            options: [
              { value: 'corporation', label: 'Corporation Water' },
              { value: 'borewell', label: 'Borewell' },
              { value: 'tanker', label: 'Tanker Water' },
              { value: 'open_well', label: 'Open Well' },
            ],
          },
          {
            label: 'All Recommendations',
            value: techFilter,
            onChange: setTechFilter,
            options: [
              { value: 'UV', label: 'UV Purifier' },
              { value: 'RO_UV', label: 'RO + UV' },
              { value: 'RO_UV_UF', label: 'RO + UV + UF' },
              { value: 'RO_SOFTENER', label: 'RO + Softener' },
            ],
          },
        ]}
      />

      <FormModal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Water Quality Test' : 'Record Water Quality Test'} maxWidth="max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Customer *</label>
              <select required value={form.customer} onChange={(e) => setForm({ ...form, customer: e.target.value, customer_site: '' })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Select Customer</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Installation Site</label>
              <select value={form.customer_site} onChange={(e) => setForm({ ...form, customer_site: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Primary / Unspecified Site</option>
                {customerSites.map((s) => <option key={s.id} value={s.id}>{s.site_name} ({s.water_source_display})</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Water Source</label>
              <select value={form.water_source} onChange={(e) => setForm({ ...form, water_source: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="corporation">Corporation Water</option>
                <option value="borewell">Borewell</option>
                <option value="tanker">Tanker Water</option>
                <option value="open_well">Open Well</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Tested By (Technician)</label>
              <input value={form.technician_name} onChange={(e) => setForm({ ...form, technician_name: e.target.value })} placeholder="Technician name" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          <div className="border-t border-slate-200 pt-3">
            <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-teal-700">Water Chemistry Readings</h4>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Input TDS (ppm) *</label>
                <input type="number" step="0.01" required value={form.input_tds} onChange={(e) => setForm({ ...form, input_tds: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Output TDS (ppm)</label>
                <input type="number" step="0.01" value={form.output_tds} onChange={(e) => setForm({ ...form, output_tds: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">pH Value (0–14)</label>
                <input type="number" step="0.1" value={form.ph_value} onChange={(e) => setForm({ ...form, ph_value: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Hardness (ppm)</label>
                <input type="number" step="0.01" value={form.hardness} onChange={(e) => setForm({ ...form, hardness: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Turbidity (NTU)</label>
                <input type="number" step="0.01" value={form.turbidity} onChange={(e) => setForm({ ...form, turbidity: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Conductivity (µS/cm)</label>
                <input type="number" step="0.01" value={form.conductivity} onChange={(e) => setForm({ ...form, conductivity: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Test Notes / Observations</label>
            <textarea rows={2} value={form.test_notes} onChange={(e) => setForm({ ...form, test_notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-5 py-2 text-sm font-semibold text-white">
              <FlaskConical className="h-4 w-4" /> {editingId ? 'Update Test' : 'Save & Recommend'}
            </button>
          </div>
        </form>
      </FormModal>

      <DetailDrawer
        isOpen={recDrawer}
        onClose={() => setRecDrawer(false)}
        title={`Water Analysis — ${recData?.test_code || ''}`}
        subtitle={`${recData?.customer_name || ''} · ${recData?.water_source || ''}`}
      >
        {!recData ? (
          <div className="text-sm text-slate-500">Loading analysis...</div>
        ) : (
          <div className="space-y-5">
            <div className="rounded-xl border border-teal-200 bg-teal-50 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-teal-800">Recommended Purification System</p>
              <p className="mt-1 text-lg font-bold text-teal-950">{recData.recommended_technology_display}</p>
              <p className="mt-2 text-sm text-teal-900">{recData.customer_summary}</p>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Matching Purifiers in Catalogue</h4>
              <div className="space-y-2">
                {(recData.matching_products || []).map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{p.product_name}</p>
                      <p className="text-xs text-slate-500">{p.product_code} · {p.category_display}</p>
                    </div>
                    <span className="font-bold text-blue-900">₹{Number(p.price).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  );
};
