import React, { useEffect, useState } from 'react';
import { Plus, Pencil, ArrowRightCircle } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

const EMPTY_ENQ = { customer: '', status: 'open', remarks: '', executivename: '' };

export const Enquiries = () => {
  const [enquiries, setEnquiries] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_ENQ);
  const [msg, setMsg] = useState('');

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      apiClient.get('/enquiries/').catch(() => ({ data: [] })),
      apiClient.get('/customers/').catch(() => ({ data: [] })),
    ])
      .then(([eRes, cRes]) => {
        setEnquiries(Array.isArray(eRes.data) ? eRes.data : eRes.data.results || []);
        setCustomers(Array.isArray(cRes.data) ? cRes.data : cRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, []);

  const openEdit = (row) => {
    setEditingId(row.id);
    setForm({
      customer: row.customer || '',
      status: row.status || 'open',
      remarks: row.remarks || '',
      executivename: row.executivename || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (editingId) {
      await apiClient.patch(`/enquiries/${editingId}/`, form);
      setMsg('Enquiry updated.');
    } else {
      await apiClient.post('/enquiries/', form);
      setMsg('Enquiry created.');
    }
    setModalOpen(false);
    fetchAll();
  };

  const handleConvertToQuotation = async (id) => {
    try {
      const preview = await apiClient.get(`/enquiries/${id}/convert-to-quotation/`);
      const qRes = await apiClient.post('/quotations/', {
        customer: preview.data.customer,
        status: 'Open',
        items: preview.data.lines || [],
      });
      setMsg(`Enquiry converted to Quotation ${qRes.data.quotation_num || ''}.`);
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Could not convert enquiry.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Customer Enquiries</h2>
          <p className="text-sm text-slate-500">Log customer purifier enquiries, track follow-ups, and convert to quotations.</p>
        </div>
        <button onClick={() => { setEditingId(null); setForm(EMPTY_ENQ); setModalOpen(true); }} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
          <Plus className="h-4 w-4" /> New Enquiry
        </button>
      </div>

      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{msg}</div>}

      <DataTable
        loading={loading}
        data={enquiries.filter((e) => !statusFilter || e.status === statusFilter)}
        searchPlaceholder="Search enquiries by #, customer..."
        filters={[
          {
            label: 'All Statuses',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: 'open', label: 'Open' },
              { value: 'converted', label: 'Converted' },
              { value: 'closed', label: 'Closed' },
            ],
          },
        ]}
        columns={[
          { header: 'Enquiry #', accessor: 'doc_num', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">INQ-{r.doc_num || r.id}</span> },
          { header: 'Customer', accessor: 'customer_name', render: (r) => <span className="font-medium text-slate-900">{r.customer_name || r.customer}</span> },
          { header: 'Date', accessor: 'doc_date' },
          { header: 'Executive', accessor: 'executivename', render: (r) => r.executivename || '-' },
          { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
          {
            header: 'Actions',
            accessor: 'id',
            render: (r) => (
              <div className="flex items-center gap-1.5">
                <button onClick={() => openEdit(r)} title="Edit Enquiry" className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-800 hover:bg-blue-100">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                {r.status !== 'converted' && (
                  <button onClick={() => handleConvertToQuotation(r.id)} className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-700">
                    <ArrowRightCircle className="h-3.5 w-3.5" /> To Quotation
                  </button>
                )}
              </div>
            ),
          },
        ]}
      />

      <FormModal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Enquiry' : 'Create Customer Enquiry'}>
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
              <label className="mb-1 block text-xs font-semibold text-slate-600">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="open">Open</option>
                <option value="converted">Converted</option>
                <option value="closed">Closed</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Sales Executive</label>
              <input value={form.executivename} onChange={(e) => setForm({ ...form, executivename: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Remarks / Requirement</label>
            <textarea rows={3} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white">{editingId ? 'Update Enquiry' : 'Save Enquiry'}</button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
