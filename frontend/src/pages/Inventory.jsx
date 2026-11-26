import React, { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';

export const Inventory = () => {
  const { isTechnician } = useAuth();
  const [tab, setTab] = useState(isTechnician ? 'technician' : 'warehouse');
  const [stocks, setStocks] = useState([]);
  const [techStocks, setTechStocks] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      !isTechnician ? apiClient.get('/inventory/stock/').catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      apiClient.get('/technician-stock/').catch(() => ({ data: [] })),
      !isTechnician ? apiClient.get('/inventory/movements/').catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
    ])
      .then(([sRes, tRes, mRes]) => {
        setStocks(Array.isArray(sRes.data) ? sRes.data : sRes.data.results || []);
        setTechStocks(Array.isArray(tRes.data) ? tRes.data : tRes.data.results || []);
        setMovements(Array.isArray(mRes.data) ? mRes.data : mRes.data.results || []);
      })
      .finally(() => setLoading(false));
  }, [isTechnician]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Inventory & Technician Stock</h2>
          <p className="text-sm text-slate-500">Track warehouse stock, low-stock alerts, technician van stock, and stock movements.</p>
        </div>
        {!isTechnician && (
          <div className="flex rounded-lg border border-slate-200 bg-white p-1">
            {['warehouse', 'technician', 'movements'].map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${tab === t ? 'bg-blue-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {t}
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === 'warehouse' && !isTechnician && (
        <DataTable
          loading={loading}
          data={stocks}
          columns={[
            { header: 'Warehouse', accessor: 'warehouse_name' },
            { header: 'SKU', accessor: 'product_code', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.product_code}</span> },
            { header: 'Product', accessor: 'product_name' },
            { header: 'On Hand', accessor: 'quantity', render: (r) => <span className="font-semibold">{r.quantity}</span> },
            { header: 'Reserved', accessor: 'reserved_quantity' },
            { header: 'Available', accessor: 'available_quantity', render: (r) => <span className="font-bold text-teal-700">{r.available_quantity}</span> },
            {
              header: 'Alert',
              accessor: 'is_low_stock',
              render: (r) => r.is_low_stock ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 border border-red-200">
                  <AlertTriangle className="h-3 w-3" /> Low Stock
                </span>
              ) : <StatusBadge status="ACTIVE" />
            },
          ]}
        />
      )}

      {tab === 'technician' && (
        <DataTable
          loading={loading}
          data={techStocks}
          columns={[
            { header: 'Technician', accessor: 'technician_name', render: (r) => <span className="font-medium text-slate-900">{r.technician_name}</span> },
            { header: 'SKU', accessor: 'product_code', render: (r) => <span className="font-mono text-xs font-semibold text-blue-900">{r.product_code}</span> },
            { header: 'Spare Part / Filter', accessor: 'product_name' },
            { header: 'Allocated Qty', accessor: 'quantity', render: (r) => <span className="font-bold text-teal-700">{r.quantity}</span> },
          ]}
        />
      )}

      {tab === 'movements' && !isTechnician && (
        <DataTable
          loading={loading}
          data={movements}
          columns={[
            { header: 'Type', accessor: 'movement_type', render: (r) => <StatusBadge status={r.movement_type} /> },
            { header: 'SKU', accessor: 'product_code' },
            { header: 'Qty', accessor: 'quantity', render: (r) => <span className="font-semibold">{r.quantity}</span> },
            { header: 'Warehouse', accessor: 'warehouse_name', render: (r) => r.warehouse_name || '-' },
            { header: 'Technician', accessor: 'technician_name', render: (r) => r.technician_name || '-' },
            { header: 'Reference', accessor: 'reference_id', render: (r) => r.reference_id || '-' },
            { header: 'Notes', accessor: 'notes' },
          ]}
        />
      )}
    </div>
  );
};
