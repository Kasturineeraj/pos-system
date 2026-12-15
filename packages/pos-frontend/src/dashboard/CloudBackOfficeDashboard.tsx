import React, { useEffect, useState } from 'react';
import { formatMoney } from '../pos/posTypes';

export const CloudBackOfficeDashboard: React.FC<{ cloudApiUrl: string; storeId: string }> = ({
  cloudApiUrl,
  storeId,
}) => {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const date = new Date().toISOString().slice(0, 10);
        const res = await fetch(`${cloudApiUrl}/api/v1/cloud/dashboard?store_id=${storeId}&date=${date}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setData(await res.json());
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Cloud server offline');
      }
    };
    void load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, [cloudApiUrl, storeId]);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-950 p-6 text-slate-100">
      <h1 className="mb-4 text-xl font-extrabold">Cloud Back-Office (PostgreSQL)</h1>
      {error && (
        <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
          Cloud API not reachable ({error}). Start cloud-server to see live synced data.
        </div>
      )}
      {data && (
        <div className="grid grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <div className="text-xs text-slate-400">Net Revenue</div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-400">
              {formatMoney(data.kpis?.net_revenue_minor ?? 0)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <div className="text-xs text-slate-400">Completed Bills</div>
            <div className="mt-1 text-2xl font-extrabold">{data.kpis?.completed_orders ?? 0}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <div className="text-xs text-slate-400">Total GST</div>
            <div className="mt-1 text-2xl font-extrabold text-indigo-400">
              {formatMoney(data.kpis?.tax_minor ?? 0)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
