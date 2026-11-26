import React, { useEffect, useState } from 'react';
import { Plus, MapPin, Pencil, Eye } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';
import { DetailDrawer } from '../components/ui/DetailDrawer';

const EMPTY_CUST = {
  name: '', contact_person: '', phone: '', alt_phone: '', email: '',
  category: 'individual', source: 'Direct', status: 'active', gstin: '',
  door_no: '', street: '', area: '', city: '', state: '', pincode: '', notes: ''
};

export const Customers = () => {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_CUST);

  const [siteModalOpen, setSiteModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [siteForm, setSiteForm] = useState({
    site_name: '', contact_person: '', contact_number: '', address: '',
    city: '', state: '', pincode: '', water_source: 'corporation', is_primary: false, notes: ''
  });

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [historyData, setHistoryData] = useState(null);
  const [error, setError] = useState('');

  const fetchCustomers = () => {
    setLoading(true);
    apiClient.get('/customers/')
      .then((res) => setCustomers(Array.isArray(res.data) ? res.data : res.data.results || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchCustomers(); }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_CUST);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditingId(row.id);
    setForm({
      name: row.name || '',
      contact_person: row.contact_person || '',
      phone: row.phone || '',
      alt_phone: row.alt_phone || '',
      email: row.email || '',
      category: row.category || 'individual',
      source: row.source || 'Direct',
      status: row.status || 'active',
      gstin: row.gstin || '',
      door_no: row.door_no || '',
      street: row.street || '',
      area: row.area || '',
      city: row.city || '',
      state: row.state || '',
      pincode: row.pincode || '',
      notes: row.notes || '',
    });
    setError('');
    setModalOpen(true);
  };

  const openProfile = async (row) => {
    setDrawerOpen(true);
    setHistoryData(null);
    try {
      const res = await apiClient.get(`/customers/${row.id}/history/`);
      setHistoryData(res.data);
    } catch {
      setHistoryData(row);
    }
  };

  const handleSaveCustomer = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) {
        await apiClient.patch(`/customers/${editingId}/`, form);
      } else {
        await apiClient.post('/customers/', form);
      }
      setModalOpen(false);
      fetchCustomers();
    } catch (err) {
      setError('Failed to save customer. Please check required fields.');
    }
  };

  const handleCreateSite = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/customers/${selectedCustomer.id}/sites/`, siteForm);
      setSiteModalOpen(false);
      setSiteForm({ site_name: '', contact_person: '', contact_number: '', address: '', city: '', state: '', pincode: '', water_source: 'corporation', is_primary: false, notes: '' });
      fetchCustomers();
    } catch (err) {
      setError('Failed to add installation site.');
    }
  };

  const columns = [
    { header: 'Code', accessor: 'code', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.code || `#${r.id}`}</span> },
    { header: 'Customer Name', accessor: 'name', render: (r) => <span className="font-medium text-slate-900">{r.name}</span> },
    { header: 'Category', accessor: 'category_display', render: (r) => <span className="text-xs capitalize">{r.category_display || r.category}</span> },
    { header: 'Phone', accessor: 'phone' },
    { header: 'City', accessor: 'city' },
    { header: 'Sites', accessor: 'sites_count', render: (r) => <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium">{r.sites_count || 0}</span> },
    { header: 'Outstanding', accessor: 'outstanding' },
    { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status || 'active'} /> },
    {
      header: 'Actions',
      accessor: 'id',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button onClick={() => openProfile(r)} title="360° Profile" className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100">
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => openEdit(r)} title="Edit Customer" className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-800 hover:bg-blue-100">
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => { setSelectedCustomer(r); setSiteModalOpen(true); }} className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2 py-1 text-xs font-medium text-teal-800 hover:bg-teal-100">
            <MapPin className="h-3.5 w-3.5" /> Site
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Customers & Installation Sites</h2>
          <p className="text-sm text-slate-500">Manage residential, commercial, hospital, and industrial purifier clients.</p>
        </div>
        <button onClick={openCreate} className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-800">
          <Plus className="h-4 w-4" /> New Customer
        </button>
      </div>

      <DataTable
        columns={columns}
        data={customers.filter((c) => (!categoryFilter || c.category === categoryFilter) && (!statusFilter || c.status === statusFilter))}
        loading={loading}
        searchPlaceholder="Search by name, phone, code..."
        filters={[
          {
            label: 'All Categories',
            value: categoryFilter,
            onChange: setCategoryFilter,
            options: [
              { value: 'individual', label: 'Individual / Residential' },
              { value: 'commercial', label: 'Commercial' },
              { value: 'office', label: 'Office / Corporate' },
              { value: 'hospital', label: 'Hospital' },
              { value: 'school', label: 'School' },
              { value: 'industrial', label: 'Industrial' },
            ],
          },
          {
            label: 'All Statuses',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
              { value: 'lead', label: 'Lead' },
            ],
          },
        ]}
      />

      {/* Create / Edit Customer Modal */}
      <FormModal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Customer' : 'Add Water Purifier Customer'} maxWidth="max-w-2xl">
        {error && <p className="mb-3 rounded bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
        <form onSubmit={handleSaveCustomer} className="space-y-5">
          <div>
            <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-blue-900">Basic & Contact Information</h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-600">Customer / Organization Name *</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Contact Person</label>
                <input value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Category</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  <option value="individual">Individual / Residential</option>
                  <option value="commercial">Commercial</option>
                  <option value="office">Office / Corporate</option>
                  <option value="hospital">Hospital / Healthcare</option>
                  <option value="school">School / Education</option>
                  <option value="industrial">Industrial</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Primary Phone *</label>
                <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Alternate Phone</label>
                <input value={form.alt_phone} onChange={(e) => setForm({ ...form, alt_phone: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">GSTIN</label>
                <input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} placeholder="e.g. 29ABCDE1234F1Z5" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Customer Source</label>
                <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  <option value="Direct">Direct Walk-in</option>
                  <option value="Website">Website</option>
                  <option value="Referral">Referral</option>
                  <option value="Cold Call">Cold Call</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="lead">Lead</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-blue-900">Billing Address</h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Door / Building No</label>
                <input value={form.door_no} onChange={(e) => setForm({ ...form, door_no: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-600">Street / Area</label>
                <input value={form.street} onChange={(e) => setForm({ ...form, street: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">City</label>
                <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">State</label>
                <input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Pincode</label>
                <input value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-5 py-2 text-sm font-semibold text-white">
              {editingId ? 'Update Customer' : 'Save Customer'}
            </button>
          </div>
        </form>
      </FormModal>

      {/* Add Site Modal */}
      <FormModal isOpen={siteModalOpen} onClose={() => setSiteModalOpen(false)} title={`Add Installation Site — ${selectedCustomer?.name || ''}`}>
        <form onSubmit={handleCreateSite} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">Site Name *</label>
              <input required placeholder="e.g. Dialysis Ward, Main Kitchen" value={siteForm.site_name} onChange={(e) => setSiteForm({ ...siteForm, site_name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Site Contact Person</label>
              <input value={siteForm.contact_person} onChange={(e) => setSiteForm({ ...siteForm, contact_person: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Contact Number</label>
              <input value={siteForm.contact_number} onChange={(e) => setSiteForm({ ...siteForm, contact_number: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Water Source</label>
              <select value={siteForm.water_source} onChange={(e) => setSiteForm({ ...siteForm, water_source: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="corporation">Corporation Water</option>
                <option value="borewell">Borewell</option>
                <option value="tanker">Tanker Water</option>
                <option value="open_well">Open Well</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">City</label>
              <input value={siteForm.city} onChange={(e) => setSiteForm({ ...siteForm, city: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Full Site Address</label>
            <textarea rows={2} value={siteForm.address} onChange={(e) => setSiteForm({ ...siteForm, address: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input type="checkbox" checked={siteForm.is_primary} onChange={(e) => setSiteForm({ ...siteForm, is_primary: e.target.checked })} />
            Set as Primary Installation Site
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSiteModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white">Save Site</button>
          </div>
        </form>
      </FormModal>

      {/* 360-Degree Customer Profile Drawer */}
      <DetailDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={historyData?.name || 'Customer 360° Profile'}
        subtitle={`${historyData?.code || ''} · ${historyData?.category_display || ''} · ${historyData?.phone || ''}`}
      >
        {!historyData ? (
          <div className="text-sm text-slate-500">Loading customer profile...</div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 p-3 text-center">
                <p className="text-xs text-slate-500">Quotations</p>
                <p className="text-lg font-bold text-blue-900">{historyData.quotations_count ?? 0}</p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 text-center">
                <p className="text-xs text-slate-500">Orders</p>
                <p className="text-lg font-bold text-blue-900">{historyData.sales_orders_count ?? 0}</p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 text-center">
                <p className="text-xs text-slate-500">Equipment</p>
                <p className="text-lg font-bold text-teal-700">{historyData.equipment_count ?? 0}</p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 text-center">
                <p className="text-xs text-slate-500">Service Calls</p>
                <p className="text-lg font-bold text-amber-700">{historyData.service_calls_count ?? 0}</p>
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Registered Installation Sites ({historyData.sites?.length || 0})</h4>
              <div className="space-y-2">
                {(historyData.sites || []).map((s) => (
                  <div key={s.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
                    <div className="flex items-center justify-between font-semibold text-slate-900">
                      <span>{s.site_name}</span>
                      <span className="rounded bg-teal-50 px-2 py-0.5 text-xs text-teal-800">{s.water_source_display}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{s.address || s.city} · Contact: {s.contact_person || '-'} ({s.contact_number || '-'})</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Water Quality Test History ({historyData.water_tests?.length || 0})</h4>
              <div className="space-y-2">
                {(historyData.water_tests || []).map((wt) => (
                  <div key={wt.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-blue-900">{wt.test_code}</span>
                      <span className="text-xs text-slate-500">{wt.test_date}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-700">Input TDS: <strong>{wt.input_tds} ppm</strong> · pH: {wt.ph_value || '-'} · Recommended: <strong>{wt.recommended_technology_display}</strong></p>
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
