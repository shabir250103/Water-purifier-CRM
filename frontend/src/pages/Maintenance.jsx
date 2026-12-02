import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellRing, AlertTriangle, ShieldCheck } from 'lucide-react';
import apiClient from '../api/client';

export const Maintenance = () => {
  const navigate = useNavigate();
  const [reminders, setReminders] = useState([]);
  const [claims, setClaims] = useState([]);
  const [contracts, setContracts] = useState([]);

  useEffect(() => {
    Promise.all([
      apiClient.get('/service-reminders/').catch(() => ({ data: [] })),
      apiClient.get('/warranty-claims/').catch(() => ({ data: [] })),
      apiClient.get('/amc-contracts/').catch(() => ({ data: [] })),
    ]).then(([rRes, wRes, aRes]) => {
      setReminders(Array.isArray(rRes.data) ? rRes.data : rRes.data.results || []);
      setClaims(Array.isArray(wRes.data) ? wRes.data : wRes.data.results || []);
      setContracts(Array.isArray(aRes.data) ? aRes.data : aRes.data.results || []);
    });
  }, []);

  const pendingReminders = reminders.filter((r) => r.status === 'PENDING' || r.status === 'SENT').length;
  const pendingClaims = claims.filter((c) => c.status === 'PENDING').length;
  const activeAmc = contracts.filter((c) => c.contract_status === 'ACTIVE').length;

  const cards = [
    { title: 'Pending reminders', value: pendingReminders, to: '/service-reminders', icon: BellRing },
    { title: 'Open warranty claims', value: pendingClaims, to: '/warranty-claims', icon: AlertTriangle },
    { title: 'Active AMC contracts', value: activeAmc, to: '/amc-contracts', icon: ShieldCheck },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Maintenance Planner</h2>
        <p className="text-sm text-slate-500">Jump to reminders, warranty claims, and AMC contracts.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.to}
              type="button"
              onClick={() => navigate(card.to)}
              className="rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm hover:border-teal-400"
            >
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-blue-50 p-2.5 text-blue-800"><Icon className="h-5 w-5" /></div>
                <div>
                  <p className="text-xs text-slate-500">{card.title}</p>
                  <p className="text-2xl font-bold text-slate-900">{card.value}</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
