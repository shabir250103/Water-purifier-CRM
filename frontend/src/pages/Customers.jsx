import React, { useEffect, useState } from 'react';
import { Plus, MapPin } from 'lucide-react';
import apiClient from '../api/client';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormModal } from '../components/ui/FormModal';

export const Customers = () => {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [siteModalOpen, setSiteModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '', email: '', category: 'individual', city: '', gstin: '' });
  const [siteForm, setSiteForm] = useState({ site_name: '', address: '', city: '', pincode: '', water_source: 'corporation', contact_person: '', contact_number: '' });
  const [error, setError] = useState('');

  const fetchCustomers = () => {
    setLoading(true);
    apiClient.get('/customers/')
      .then((res) => setCustomers(Array.isArray(res.data) ? res.data : res.data.results || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchCustomers(); }, []);

  const handleCreateCustomer = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiClient.post('/customers/', form);
      setModalOpen(false);
      setForm({ name: '', phone: '', email: '', category: 'individual', city: '', gstin: '' });
      fetchCustomers();
    } catch (err) {
      setError('Failed to create customer.');
    }
  };

  const handleCreateSite = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/customers/${selectedCustomer.id}/sites/`, siteForm);
      setSiteModalOpen(false);
      setSiteForm({ site_name: '', address: '', city: '', pincode: '', water_source: 'corporation', contact_person: '', contact_number: '' });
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
        <button
          onClick={() => { setSelectedCustomer(r); setSiteModalOpen(true); }}
          className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800 hover:bg-teal-100"
        >
          <MapPin className="h-3.5 w-3.5" /> Add Site
        </button>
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
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-800"
        >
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

      <FormModal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add Water Purifier Customer">
        {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
        <form onSubmit={handleCreateCustomer} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Customer Name *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="individual">Individual / Residential</option>
                <option value="commercial">Commercial</option>
                <option value="office">Office / Corporate</option>
                <option value="hospital">Hospital</option>
                <option value="school">School</option>
                <option value="industrial">Industrial</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Primary Phone *</label>
              <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">City</label>
              <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white">Save Customer</button>
          </div>
        </form>
      </FormModal>

      <FormModal isOpen={siteModalOpen} onClose={() => setSiteModalOpen(false)} title={`Add Site for ${selectedCustomer?.name || ''}`}>
        <form onSubmit={handleCreateSite} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Site Name *</label>
            <input required placeholder="e.g. Main Kitchen, 2nd Floor" value={siteForm.site_name} onChange={(e) => setSiteForm({ ...siteForm, site_name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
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
            <label className="mb-1 block text-xs font-semibold text-slate-600">Address</label>
            <textarea rows={2} value={siteForm.address} onChange={(e) => setSiteForm({ ...siteForm, address: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSiteModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white">Add Site</button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
