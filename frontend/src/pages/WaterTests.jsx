import React, { useEffect, useState } from 'react';
import { Plus, FlaskConical } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { FormModal } from '../components/ui/FormModal';

export const WaterTests = () => {
  const [tests, setTests] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sourceFilter, setSourceFilter] = useState('');
  const [techFilter, setTechFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ customer: '', water_source: 'borewell', input_tds: '', output_tds: '', ph_value: '7.2', hardness: '', test_notes: '' });

  const fetchData = () => {
    setLoading(true);
    Promise.all([apiClient.get('/water-tests/'), apiClient.get('/customers/')])
      .then(([tRes, cRes]) => {
        setTests(Array.isArray(tRes.data) ? tRes.data : tRes.data.results || []);
        setCustomers(Array.isArray(cRes.data) ? cRes.data : cRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await apiClient.post('/water-tests/', {
      ...form,
      output_tds: form.output_tds || null,
      hardness: form.hardness || null,
    });
    setModalOpen(false);
    setForm({ customer: '', water_source: 'borewell', input_tds: '', output_tds: '', ph_value: '7.2', hardness: '', test_notes: '' });
    fetchData();
  };

  const columns = [
    { header: 'Test Code', accessor: 'test_code', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.test_code}</span> },
    { header: 'Customer', accessor: 'customer_name', render: (r) => <span className="font-medium text-slate-900">{r.customer_name}</span> },
    { header: 'Source', accessor: 'water_source_display' },
    { header: 'Input TDS', accessor: 'input_tds', render: (r) => <span className="font-semibold text-amber-700">{r.input_tds} ppm</span> },
    { header: 'Output TDS', accessor: 'output_tds', render: (r) => (r.output_tds ? <span className="font-semibold text-teal-700">{r.output_tds} ppm</span> : '-') },
    { header: 'pH', accessor: 'ph_value' },
    { header: 'Recommended System', accessor: 'recommended_technology_display', render: (r) => <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-900">{r.recommended_technology_display || r.recommended_technology}</span> },
    { header: 'Date', accessor: 'test_date' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Water Quality Testing</h2>
          <p className="text-sm text-slate-500">Record TDS, pH, hardness readings and generate technical purifier recommendations.</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700">
          <Plus className="h-4 w-4" /> New Water Test
        </button>
      </div>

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

      <FormModal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Record Water Quality Test">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Customer *</label>
            <select required value={form.customer} onChange={(e) => setForm({ ...form, customer: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select Customer</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Water Source</label>
              <select value={form.water_source} onChange={(e) => setForm({ ...form, water_source: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="corporation">Corporation Water</option>
                <option value="borewell">Borewell</option>
                <option value="tanker">Tanker Water</option>
                <option value="open_well">Open Well</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Input TDS (ppm) *</label>
              <input type="number" required value={form.input_tds} onChange={(e) => setForm({ ...form, input_tds: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Output TDS</label>
              <input type="number" value={form.output_tds} onChange={(e) => setForm({ ...form, output_tds: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">pH Value</label>
              <input type="number" step="0.1" value={form.ph_value} onChange={(e) => setForm({ ...form, ph_value: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Hardness (ppm)</label>
              <input type="number" value={form.hardness} onChange={(e) => setForm({ ...form, hardness: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
            <textarea rows={2} value={form.test_notes} onChange={(e) => setForm({ ...form, test_notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white">
              <FlaskConical className="h-4 w-4" /> Save & Recommend
            </button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
