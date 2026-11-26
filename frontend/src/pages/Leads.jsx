import React, { useEffect, useState } from 'react';
import { Plus, Pencil, ArrowRightCircle, FlaskConical } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

const EMPTY_LEAD = { customer: '', source: 'Website', stage: 'NEW_LEAD', follow_up_date: '', notes: '' };

export const Leads = () => {
  const [leads, setLeads] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [stageFilter, setStageFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_LEAD);
  const [msg, setMsg] = useState('');

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      apiClient.get('/leads/').catch(() => ({ data: [] })),
      apiClient.get('/customers/').catch(() => ({ data: [] })),
    ])
      .then(([lRes, cRes]) => {
        setLeads(Array.isArray(lRes.data) ? lRes.data : lRes.data.results || []);
        setCustomers(Array.isArray(cRes.data) ? cRes.data : cRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, []);

  const openEdit = (row) => {
    setEditingId(row.id);
    setForm({
      customer: row.customer || '',
      source: row.source || 'Website',
      stage: row.stage || 'NEW_LEAD',
      follow_up_date: row.follow_up_date || '',
      notes: row.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = { ...form, follow_up_date: form.follow_up_date || null };
    if (editingId) {
      await apiClient.patch(`/leads/${editingId}/`, payload);
      setMsg('Lead updated.');
    } else {
      await apiClient.post('/leads/', payload);
      setMsg('Lead created.');
    }
    setModalOpen(false);
    fetchAll();
  };

  const handleConvertToEnquiry = async (row) => {
    try {
      await apiClient.post('/enquiries/', {
        customer: row.customer,
        status: 'open',
        remarks: row.notes || `Converted from Lead #${row.id} (${row.source || 'Direct'})`,
      });
      await apiClient.patch(`/leads/${row.id}/`, { stage: 'CONTACTED' });
      setMsg(`Lead #${row.id} converted to Enquiry.`);
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Conversion failed.');
    }
  };

  const handleConvertToWaterTest = async (row) => {
    try {
      await apiClient.patch(`/leads/${row.id}/`, { stage: 'WATER_TEST_PENDING' });
      setMsg(`Lead #${row.id} moved to Water Test Pending. Open Water Quality Tests to record TDS.`);
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Update failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Leads Pipeline</h2>
          <p className="text-sm text-slate-500">Track water purifier prospects from initial contact to water test and conversion.</p>
        </div>
        <button onClick={() => { setEditingId(null); setForm(EMPTY_LEAD); setModalOpen(true); }} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
          <Plus className="h-4 w-4" /> New Lead
        </button>
      </div>

      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{msg}</div>}

      <DataTable
        loading={loading}
        data={leads.filter((l) => !stageFilter || l.stage === stageFilter)}
        searchPlaceholder="Search leads by customer or source..."
        filters={[
          {
            label: 'All Pipeline Stages',
            value: stageFilter,
            onChange: setStageFilter,
            options: [
              { value: 'NEW_LEAD', label: 'New Lead' },
              { value: 'CONTACTED', label: 'Contacted' },
              { value: 'WATER_TEST_PENDING', label: 'Water Test Pending' },
              { value: 'WATER_TEST_COMPLETED', label: 'Water Test Completed' },
              { value: 'PRODUCT_RECOMMENDED', label: 'Product Recommended' },
              { value: 'QUOTATION_SENT', label: 'Quotation Sent' },
              { value: 'WON', label: 'Won' },
              { value: 'LOST', label: 'Lost' },
            ],
          },
        ]}
        columns={[
          { header: 'ID', accessor: 'id' },
          { header: 'Customer', accessor: 'customer_name', render: (r) => <span className="font-medium text-slate-900">{r.customer_name || r.customer}</span> },
          { header: 'Source', accessor: 'source' },
          { header: 'Pipeline Stage', accessor: 'stage', render: (r) => <StatusBadge status={r.stage || r.status} /> },
          { header: 'Follow-up Date', accessor: 'follow_up_date', render: (r) => r.follow_up_date || '-' },
          {
            header: 'Actions',
            accessor: 'id',
            render: (r) => (
              <div className="flex flex-wrap items-center gap-1.5">
                <button onClick={() => openEdit(r)} title="Edit Lead" className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-800 hover:bg-blue-100">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                {r.stage !== 'WON' && r.stage !== 'LOST' && (
                  <>
                    <button onClick={() => handleConvertToEnquiry(r)} className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2 py-1 text-xs font-medium text-white hover:bg-teal-700">
                      <ArrowRightCircle className="h-3.5 w-3.5" /> To Enquiry
                    </button>
                    <button onClick={() => handleConvertToWaterTest(r)} className="inline-flex items-center gap-1 rounded-lg bg-blue-900 px-2 py-1 text-xs font-medium text-white hover:bg-blue-800">
                      <FlaskConical className="h-3.5 w-3.5" /> Water Test
                    </button>
                  </>
                )}
              </div>
            ),
          },
        ]}
      />

      <FormModal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Sales Lead' : 'Create Sales Lead'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Customer *</label>
            <select required value={form.customer} onChange={(e) => setForm({ ...form, customer: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select Customer</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Pipeline Stage</label>
              <select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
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
              <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="Website">Website</option>
                <option value="Referral">Referral</option>
                <option value="Walk-in">Walk-in</option>
                <option value="Cold Call">Cold Call</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Follow-up Date</label>
            <input type="date" value={form.follow_up_date} onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white">{editingId ? 'Update Lead' : 'Save Lead'}</button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
