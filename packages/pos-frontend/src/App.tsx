import React, { useEffect, useState } from 'react';
import { posClient, SyncStatus } from './api/posClient';
import { CloudBackOfficeDashboard } from './dashboard/CloudBackOfficeDashboard';
import { PosCheckoutScreen } from './pos/PosCheckoutScreen';
import { CatalogItem } from './pos/posTypes';

const CLOUD_URL = import.meta.env.VITE_CLOUD_API_URL || 'http://localhost:4000';
const STORE_ID = import.meta.env.VITE_STORE_ID || '11111111-2222-3333-4444-555566667777';

export function App() {
  const [activeTab, setActiveTab] = useState<'CHECKOUT' | 'BACK_OFFICE'>('CHECKOUT');
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    mode: 'CLOUD_WEB',
    isOnline: false,
    pendingCount: 0,
    lastSyncedAt: null,
  });

  useEffect(() => {
    void posClient.fetchCatalog().then(setCatalog);
    return posClient.subscribeSyncStatus(setSyncStatus);
  }, []);

  return (
    <div className="flex h-screen flex-col bg-slate-950">
      <nav className="flex h-10 items-center justify-between border-b border-slate-800 px-4">
        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab('CHECKOUT')}
            className={`rounded px-3 py-1 text-xs font-bold ${
              activeTab === 'CHECKOUT' ? 'bg-indigo-600 text-white' : 'text-slate-400'
            }`}
          >
            POS Checkout Counter
          </button>
          <button
            onClick={() => setActiveTab('BACK_OFFICE')}
            className={`rounded px-3 py-1 text-xs font-bold ${
              activeTab === 'BACK_OFFICE' ? 'bg-indigo-600 text-white' : 'text-slate-400'
            }`}
          >
            Cloud Back-Office
          </button>
        </div>
      </nav>

      {activeTab === 'CHECKOUT' ? (
        <div className="flex-1 overflow-hidden">
          <PosCheckoutScreen
            catalog={catalog}
            terminalCode="POS-01"
            cashierName="Counter Staff"
            isOnline={syncStatus.isOnline}
            pendingSyncCount={syncStatus.pendingCount}
            onCommitOrder={async (payload) => {
              await posClient.submitOrder(payload);
            }}
          />
        </div>
      ) : (
        <CloudBackOfficeDashboard cloudApiUrl={CLOUD_URL} storeId={STORE_ID} />
      )}
    </div>
  );
}

export default App;
