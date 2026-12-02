import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Target, MessageSquare, FileSpreadsheet, ShoppingCart } from 'lucide-react';

const LINKS = [
  { to: '/leads', label: 'Leads', desc: 'Prospect pipeline and follow-ups', icon: Target },
  { to: '/enquiries', label: 'Enquiries', desc: 'Convert customer interest to quotations', icon: MessageSquare },
  { to: '/quotations', label: 'Quotations', desc: 'GST quotes and convert to orders', icon: FileSpreadsheet },
  { to: '/sales-orders', label: 'Sales Orders', desc: 'Confirmed orders, invoices, installs', icon: ShoppingCart },
];

export const Sales = () => {
  const navigate = useNavigate();
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Sales Hub</h2>
        <p className="text-sm text-slate-500">Lead to enquiry, quotation, and sales order workspace.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {LINKS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.to}
              type="button"
              onClick={() => navigate(item.to)}
              className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm hover:border-teal-400 hover:shadow"
            >
              <span className="rounded-lg bg-blue-50 p-2 text-blue-900">
                <Icon className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-slate-900">{item.label}</span>
                <span className="mt-0.5 block text-xs text-slate-500">{item.desc}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
