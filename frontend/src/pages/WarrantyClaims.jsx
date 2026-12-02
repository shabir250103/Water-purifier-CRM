import React, { useEffect, useState } from 'react';
import { Plus, Pencil, ShieldAlert, CheckCircle, XCircle, Clock, Search } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

const EMPTY_FORM = {
  customer: '', equipment: '', warranty_card_number: '', issue_description: '',
  claim_date: new Date().toISOString().split('T')[0],
  resolution_notes: '', status: 'PENDING',
};

export const WarrantyClaims = () => {
  const [claims, setClaims] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [resolveModal, setResolveModal] = useState(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [cardSearch, setCardSearch] = useState('');
  const [cardResult, setCardResult] = useState(null);

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      apiClient.get('/warranty-claims/').catch(() => ({ data: [] })),
      apiClient.get('/customers/').catch(() => ({ data: [] })),
      apiClient.get('/equipment/').catch(() => ({ data: [] })),
    ])
      .then(([wRes, cRes, eqRes]) => {
        setClaims(Array.isArray(wRes.data) ? wRes.data : wRes.data.results || []);
        setCustomers(Array.isArray(cRes.data) ? cRes.data : cRes.data.results || []);
        setEquipment(Array.isArray(eqRes.data) ? eqRes.data : eqRes.data.results || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, []);

  const openEdit = (row) => {
    setEditingId(row.id);
    setForm({
      customer: row.customer || '',
      equipment: row.equipment || '',
      warranty_card_number: row.warranty_card_number || '',
      issue_description: row.issue_description || '',
      claim_date: row.claim_date || new Date().toISOString().split('T')[0],
      resolution_notes: row.resolution_notes || '',
      status: row.status || 'PENDING',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form, equipment: form.equipment || null };
      if (editingId) {
        await apiClient.patch(`/warranty-claims/${editingId}/`, payload);
        setMsg('Warranty claim updated.');
      } else if (form.warranty_card_number) {
        await apiClient.post('/warranty-claims/by-card/', payload);
        setMsg(`Warranty claim submitted for card ${form.warranty_card_number}.`);
      } else {
        await apiClient.post('/warranty-claims/', payload);
        setMsg('Warranty claim submitted.');
      }
      setModalOpen(false);
      fetchAll();
    } catch (err) {
      const data = err.response?.data;
      const detail = data?.warranty_card_number || data?.error || data?.detail || 'Failed to save claim.';
      setMsg(Array.isArray(detail) ? detail[0] : typeof detail === 'object' ? JSON.stringify(detail) : detail);
    }
  };

  const handleCardLookup = async (e) => {
    e.preventDefault();
    const card = cardSearch.trim().toUpperCase();
    if (!card) return;
    try {
      const res = await apiClient.get(`/equipment-warranties/by-card/${encodeURIComponent(card)}/`);
      setCardResult({ found: true, ...res.data });
      const w = res.data.warranty || {};
      setForm((prev) => ({
        ...prev,
        warranty_card_number: w.warranty_card_number || card,
        customer: w.customer_id || prev.customer,
        equipment: w.equipment || prev.equipment,
      }));
      setMsg(`Warranty card ${w.warranty_card_number} found.`);
    } catch (err) {
      setCardResult({ found: false });
      setMsg(err.response?.data?.error || `No warranty card found for "${card}".`);
    }
  };

  const handleApprove = async (id) => {
    try {
      await apiClient.post(`/warranty-claims/${id}/approve/`, { resolution_notes: resolutionNotes });
      setMsg('Claim approved.');
      setResolveModal(null);
      setResolutionNotes('');
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Failed to approve claim.');
    }
  };

  const handleReject = async (id) => {
    try {
      await apiClient.post(`/warranty-claims/${id}/reject/`, { resolution_notes: resolutionNotes });
      setMsg('Claim rejected.');
      setResolveModal(null);
      setResolutionNotes('');
      fetchAll();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Failed to reject claim.');
    }
  };

  const lookedUpClaims = cardResult?.found ? (cardResult.claims || []) : claims;
  const filtered = lookedUpClaims.filter(c => !statusFilter || c.status === statusFilter);

  // KPI
  const pending = claims.filter(c => c.status === 'PENDING').length;
  const approved = claims.filter(c => c.status === 'APPROVED' || c.status === 'REPLACED').length;
  const rejected = claims.filter(c => c.status === 'REJECTED').length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Warranty Claims</h2>
          <p className="text-sm text-slate-500">Log customer warranty claims, track approval status, and manage resolutions.</p>
        </div>
        <button
          onClick={() => { setEditingId(null); setForm(EMPTY_FORM); setModalOpen(true); }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
        >
          <Plus className="h-4 w-4" /> New Claim
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-orange-200 bg-orange-50 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-orange-100 p-2.5"><Clock className="h-5 w-5 text-orange-700" /></div>
            <div>
              <p className="text-xs text-orange-700">Pending Review</p>
              <p className="text-2xl font-bold text-orange-800">{pending}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-green-200 bg-green-50 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-green-100 p-2.5"><CheckCircle className="h-5 w-5 text-green-700" /></div>
            <div>
              <p className="text-xs text-green-700">Approved</p>
              <p className="text-2xl font-bold text-green-800">{approved}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-red-100 p-2.5"><XCircle className="h-5 w-5 text-red-700" /></div>
            <div>
              <p className="text-xs text-red-700">Rejected</p>
              <p className="text-2xl font-bold text-red-800">{rejected}</p>
            </div>
          </div>
        </div>
      </div>

      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{msg}</div>}

      <form onSubmit={handleCardLookup} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={cardSearch}
            onChange={(e) => setCardSearch(e.target.value)}
            placeholder="Check claim by warranty card number (e.g. WC-2026-0001)"
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <button type="submit" className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700">
          Check Card
        </button>
        {cardResult && (
          <button
            type="button"
            onClick={() => { setCardResult(null); setCardSearch(''); }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50"
          >
            Clear
          </button>
        )}
      </form>

      {cardResult && (
        <div className={`rounded-xl border p-4 text-sm ${cardResult.found ? 'border-teal-200 bg-teal-50' : 'border-red-200 bg-red-50 text-red-700'}`}>
          {cardResult.found ? (
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="font-mono text-base font-bold text-teal-900">{cardResult.warranty?.warranty_card_number}</p>
                <p className="text-slate-700">
                  {cardResult.warranty?.customer_name} — serial {cardResult.warranty?.equipment_serial || cardResult.warranty?.equipment}
                </p>
                <p className="text-xs text-teal-800">
                  Valid {cardResult.warranty?.start_date} to {cardResult.warranty?.end_date}
                  {cardResult.warranty?.is_valid === false ? ' · expired / inactive' : ' · in warranty'}
                  {typeof cardResult.warranty?.days_remaining === 'number' ? ` · ${cardResult.warranty.days_remaining} days remaining` : ''}
                </p>
                <p className="text-xs text-slate-600">{(cardResult.claims || []).length} claim(s) on this card</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={cardResult.warranty?.status} />
                <button
                  type="button"
                  onClick={() => {
                    const w = cardResult.warranty || {};
                    setEditingId(null);
                    setForm({
                      ...EMPTY_FORM,
                      warranty_card_number: w.warranty_card_number || '',
                      customer: w.customer_id || '',
                      equipment: w.equipment || '',
                    });
                    setModalOpen(true);
                  }}
                  className="rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  New Claim on this Card
                </button>
              </div>
            </div>
          ) : (
            <span>No warranty card registered with number "{cardSearch}".</span>
          )}
        </div>
      )}

      <DataTable
        loading={loading}
        data={filtered}
        searchPlaceholder="Search by customer, warranty card, issue..."
        filters={[
          {
            label: 'All Statuses',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: 'PENDING', label: 'Pending' },
              { value: 'APPROVED', label: 'Approved' },
              { value: 'REJECTED', label: 'Rejected' },
              { value: 'REPLACED', label: 'Replaced' },
            ],
          },
        ]}
        columns={[
          {
            header: 'Claim #', accessor: 'id',
            render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">CLM-{String(r.id).padStart(4, '0')}</span>,
          },
          {
            header: 'Customer', accessor: 'customer_name',
            render: (r) => <span className="font-medium text-slate-900">{r.customer_name || r.customer}</span>,
          },
          {
            header: 'Warranty Card', accessor: 'warranty_card_number',
            render: (r) => <span className="font-mono text-xs font-semibold text-teal-800">{r.warranty_card_number || '—'}</span>,
          },
          {
            header: 'Equipment', accessor: 'equipment',
            render: (r) => r.equipment_serial || (r.equipment ? `EQ-${r.equipment}` : '-'),
          },
          {
            header: 'Issue', accessor: 'issue_description',
            render: (r) => (
              <span className="line-clamp-2 max-w-xs text-sm text-slate-600">{r.issue_description}</span>
            ),
          },
          {
            header: 'Claim Date', accessor: 'claim_date',
            render: (r) => r.claim_date ? new Date(r.claim_date).toLocaleDateString('en-IN') : '-',
          },
          {
            header: 'Resolution', accessor: 'resolution_notes',
            render: (r) => r.resolution_notes ? (
              <span className="line-clamp-1 max-w-[160px] text-xs text-slate-500">{r.resolution_notes}</span>
            ) : <span className="text-xs text-slate-400">—</span>,
          },
          {
            header: 'Status', accessor: 'status',
            render: (r) => <StatusBadge status={r.status || 'PENDING'} />,
          },
          {
            header: 'Actions', accessor: 'id',
            render: (r) => (
              <div className="flex items-center gap-1.5">
                <button onClick={() => openEdit(r)} title="Edit" className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-800 hover:bg-blue-100">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                {r.status === 'PENDING' && (
                  <button
                    onClick={() => { setResolveModal(r); setResolutionNotes(''); }}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-700"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" /> Review
                  </button>
                )}
              </div>
            ),
          },
        ]}
      />

      {/* New / Edit Claim Modal */}
      <FormModal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Warranty Claim' : 'Submit Warranty Claim'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Warranty Card Number *</label>
            <input
              required
              value={form.warranty_card_number}
              onChange={e => setForm({ ...form, warranty_card_number: e.target.value.toUpperCase() })}
              placeholder="WC-2026-0001"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <p className="mt-1 text-xs text-slate-500">Claims are checked against the warranty card issued at installation.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Customer</label>
              <select value={form.customer} onChange={e => setForm({ ...form, customer: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500">
                <option value="">From warranty card</option>
                {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Equipment (Serial)</label>
              <select value={form.equipment} onChange={e => setForm({ ...form, equipment: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500">
                <option value="">From warranty card</option>
                {equipment.map(eq => <option key={eq.id} value={eq.id}>{eq.serial || eq.serial_number || `EQ-${eq.id}`}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Claim Date *</label>
            <input type="date" required value={form.claim_date} onChange={e => setForm({ ...form, claim_date: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500" />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Issue Description *</label>
            <textarea required rows={3} value={form.issue_description} onChange={e => setForm({ ...form, issue_description: e.target.value })}
              placeholder="Describe the defect or problem reported by customer..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500" />
          </div>

          {editingId && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Resolution Notes</label>
              <textarea rows={2} value={form.resolution_notes} onChange={e => setForm({ ...form, resolution_notes: e.target.value })}
                placeholder="Resolution or rejection reason..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500" />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
              {editingId ? 'Update Claim' : 'Submit Claim'}
            </button>
          </div>
        </form>
      </FormModal>

      {/* Review Modal (Approve / Reject) */}
      <FormModal isOpen={!!resolveModal} onClose={() => setResolveModal(null)} title={`Review Claim — ${resolveModal?.customer_name || ''}`}>
        <div className="space-y-4">
          <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
            <p className="font-semibold text-slate-900">Issue Reported:</p>
            <p className="mt-1">{resolveModal?.issue_description}</p>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Resolution / Rejection Notes</label>
            <textarea rows={3} value={resolutionNotes} onChange={e => setResolutionNotes(e.target.value)}
              placeholder="Provide resolution details or reason for rejection..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setResolveModal(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">Cancel</button>
            <button onClick={() => handleReject(resolveModal.id)} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">
              <XCircle className="inline h-4 w-4 mr-1" />Reject
            </button>
            <button onClick={() => handleApprove(resolveModal.id)} className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800">
              <CheckCircle className="inline h-4 w-4 mr-1" />Approve
            </button>
          </div>
        </div>
      </FormModal>
    </div>
  );
};
