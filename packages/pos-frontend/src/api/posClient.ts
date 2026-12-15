import { CartLine, CatalogItem, OrderType } from '../pos/posTypes';

export interface SyncStatus {
  mode: 'ELECTRON_OFFLINE_FIRST' | 'CLOUD_WEB';
  isOnline: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
}

const CLOUD_URL = import.meta.env.VITE_CLOUD_API_URL || 'http://localhost:4000';
const STORE_ID = import.meta.env.VITE_STORE_ID || '11111111-2222-3333-4444-555566667777';

const DEFAULT_OFFLINE_CATALOG: CatalogItem[] = [
  { variant_id: 'var-0000-0000-0000-000000000001', product_name: 'Masala Dosa', variant_name: 'Regular', sku: 'DOSA-01', barcode: '8901001', unit_price: 12000, tax_rate_bps: 500, is_tax_inclusive: false, category_name: 'South Indian' },
  { variant_id: 'var-0000-0000-0000-000000000002', product_name: 'Filter Coffee', variant_name: 'Regular', sku: 'COF-01', barcode: '8901002', unit_price: 4500, tax_rate_bps: 500, is_tax_inclusive: false, category_name: 'Beverages' },
  { variant_id: 'var-0000-0000-0000-000000000003', product_name: 'Paneer Tikka Roll', variant_name: 'Regular', sku: 'ROLL-01', barcode: '8901003', unit_price: 18000, tax_rate_bps: 500, is_tax_inclusive: false, category_name: 'Quick Bites' },
];

export const posClient = {
  async fetchCatalog(): Promise<CatalogItem[]> {
    try {
      const res = await fetch(`${CLOUD_URL}/api/v1/sync/pull?store_id=${STORE_ID}&since=1970-01-01T00:00:00.000Z`);
      if (!res.ok) throw new Error('Offline');
      const data = await res.json();
      if (Array.isArray(data.variants) && data.variants.length > 0) {
        return data.variants.map((v: Record<string, unknown>) => ({
          ...v,
          is_tax_inclusive: v.is_tax_inclusive === 1,
        }));
      }
      return DEFAULT_OFFLINE_CATALOG;
    } catch {
      return DEFAULT_OFFLINE_CATALOG;
    }
  },

  async submitOrder(payload: {
    order_type: OrderType;
    table_label: string;
    lines: CartLine[];
    payments: Array<{ method: 'CASH' | 'CARD' | 'UPI'; amount: number; tendered_amount?: number }>;
  }): Promise<void> {
    const orderId = crypto.randomUUID();
    const now = new Date().toISOString();
    const subtotal = payload.lines.reduce((s, l) => s + Math.round(l.unit_price * l.quantity), 0);
    const taxTotal = payload.lines.reduce((s, l) => s + Math.round((l.unit_price * l.quantity * l.tax_rate_bps) / 10000), 0);
    const grandTotal = subtotal + taxTotal;

    const batchItem = {
      outbox_id: orderId,
      entity_table: 'orders',
      entity_id: orderId,
      payload: {
        order: {
          id: orderId,
          shift_id: '99998888-7777-6666-5555-444433332222',
          cashier_id: '77776666-5555-4444-3333-222211110000',
          offline_receipt_no: `POS-${orderId.slice(0, 6).toUpperCase()}`,
          order_type: payload.order_type,
          table_label: payload.table_label || null,
          status: 'COMPLETED',
          subtotal_amount: subtotal,
          discount_amount: 0,
          tax_amount: taxTotal,
          total_amount: grandTotal,
          idempotency_key: orderId,
          created_at: now,
          completed_at: now,
        },
        items: payload.lines.map((l) => {
          const lineGross = Math.round(l.unit_price * l.quantity);
          const lineTax = Math.round((lineGross * l.tax_rate_bps) / 10000);
          return {
            id: crypto.randomUUID(),
            variant_id: l.variant_id,
            item_name: l.display_name,
            quantity: l.quantity,
            unit_price: l.unit_price,
            discount_amount: l.discount_amount,
            tax_rate_bps: l.tax_rate_bps,
            tax_amount: lineTax,
            line_total: lineGross + lineTax,
          };
        }),
        payments: payload.payments.map((p) => ({
          id: crypto.randomUUID(),
          method: p.method,
          amount: p.amount,
          tendered_amount: p.tendered_amount ?? p.amount,
          change_given: 0,
        })),
      },
    };

    try {
      const res = await fetch(`${CLOUD_URL}/api/v1/sync/push`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          store_id: STORE_ID,
          terminal_id: 'aaaa1111-bbbb-2222-cccc-333344445555',
          batch: [batchItem],
        }),
      });
      if (!res.ok) throw new Error('Cloud push failed');
    } catch {
      const existing = JSON.parse(localStorage.getItem('pos_offline_queue') || '[]');
      existing.push(batchItem);
      localStorage.setItem('pos_offline_queue', JSON.stringify(existing));
    }
  },

  subscribeSyncStatus(onChange: (status: SyncStatus) => void): () => void {
    const syncAndCheck = async () => {
      const queue = JSON.parse(localStorage.getItem('pos_offline_queue') || '[]');
      try {
        if (queue.length > 0) {
          const pushRes = await fetch(`${CLOUD_URL}/api/v1/sync/push`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              store_id: STORE_ID,
              terminal_id: 'aaaa1111-bbbb-2222-cccc-333344445555',
              batch: queue,
            }),
          });
          if (pushRes.ok) {
            localStorage.setItem('pos_offline_queue', '[]');
          }
        }
        const health = await fetch(`${CLOUD_URL}/api/v1/health`);
        const updatedQueue = JSON.parse(localStorage.getItem('pos_offline_queue') || '[]');
        onChange({
          mode: 'CLOUD_WEB',
          isOnline: health.ok,
          pendingCount: updatedQueue.length,
          lastSyncedAt: health.ok ? new Date().toISOString() : null,
        });
      } catch {
        onChange({
          mode: 'CLOUD_WEB',
          isOnline: false,
          pendingCount: queue.length,
          lastSyncedAt: null,
        });
      }
    };

    void syncAndCheck();
    const timer = setInterval(syncAndCheck, 5000);
    return () => clearInterval(timer);
  },
};
