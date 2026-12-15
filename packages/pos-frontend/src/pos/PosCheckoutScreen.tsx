import React, { useState } from 'react';
import { CartLine, CatalogItem, formatMoney, OrderType } from './posTypes';

interface Props {
  catalog: CatalogItem[];
  terminalCode: string;
  cashierName: string;
  isOnline: boolean;
  pendingSyncCount: number;
  onCommitOrder: (payload: {
    order_type: OrderType;
    table_label: string;
    lines: CartLine[];
    payments: Array<{ method: 'CASH' | 'CARD' | 'UPI'; amount: number; tendered_amount?: number }>;
  }) => Promise<void>;
}

export const PosCheckoutScreen: React.FC<Props> = ({
  catalog,
  terminalCode,
  isOnline,
  pendingSyncCount,
  onCommitOrder,
}) => {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [orderType, setOrderType] = useState<OrderType>('DINE_IN');
  const [tableLabel, setTableLabel] = useState('T-1');
  const [payMethod, setPayMethod] = useState<'CASH' | 'UPI' | 'CARD'>('UPI');
  const [busy, setBusy] = useState(false);

  const addItem = (item: CatalogItem) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.variant_id === item.variant_id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          variant_id: item.variant_id,
          display_name: item.product_name,
          quantity: 1,
          unit_price: item.unit_price,
          discount_amount: 0,
          tax_rate_bps: item.tax_rate_bps,
        },
      ];
    });
  };

  const subtotal = cart.reduce((s, l) => s + Math.round(l.unit_price * l.quantity), 0);
  const tax = cart.reduce((s, l) => s + Math.round((l.unit_price * l.quantity * l.tax_rate_bps) / 10000), 0);
  const total = subtotal + tax;

  const handleCheckout = async () => {
    if (cart.length === 0 || busy) return;
    setBusy(true);
    try {
      await onCommitOrder({
        order_type: orderType,
        table_label: orderType === 'DINE_IN' ? tableLabel : '',
        lines: cart,
        payments: [{ method: payMethod, amount: total, tendered_amount: total }],
      });
      setCart([]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full bg-slate-950 text-slate-100">
      <div className="flex-1 p-5 overflow-y-auto">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">{terminalCode} — Menu</h2>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              isOnline ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
            }`}
          >
            {isOnline ? 'Online' : 'Offline Mode'} • {pendingSyncCount} Pending
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {catalog.map((item) => (
            <button
              key={item.variant_id}
              onClick={() => addItem(item)}
              className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-left hover:border-indigo-500 transition"
            >
              <div className="text-xs text-slate-400">{item.category_name}</div>
              <div className="mt-1 font-bold text-white">{item.product_name}</div>
              <div className="mt-2 text-sm font-extrabold text-emerald-400">
                {formatMoney(item.unit_price)}
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="w-96 border-l border-slate-800 bg-slate-900 p-5 flex flex-col justify-between">
        <div>
          <div className="mb-3 flex gap-2">
            {(['DINE_IN', 'TAKEAWAY'] as OrderType[]).map((t) => (
              <button
                key={t}
                onClick={() => setOrderType(t)}
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${
                  orderType === t ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {orderType === 'DINE_IN' && (
            <input
              value={tableLabel}
              onChange={(e) => setTableLabel(e.target.value)}
              placeholder="Table #"
              className="mb-3 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs"
            />
          )}

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {cart.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500">Tap an item to start billing</p>
            ) : (
              cart.map((line) => (
                <div key={line.variant_id} className="flex justify-between rounded-lg bg-slate-950 p-2.5 text-xs">
                  <div>
                    <div className="font-bold">{line.display_name}</div>
                    <div className="text-slate-400">Qty: {line.quantity}</div>
                  </div>
                  <div className="font-bold text-emerald-400">
                    {formatMoney(line.unit_price * line.quantity)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="border-t border-slate-800 pt-4 space-y-3">
          <div className="flex justify-between text-xs text-slate-400">
            <span>Subtotal</span>
            <span>{formatMoney(subtotal)}</span>
          </div>
          <div className="flex justify-between text-xs text-slate-400">
            <span>GST</span>
            <span>{formatMoney(tax)}</span>
          </div>
          <div className="flex justify-between text-base font-extrabold text-white">
            <span>Total</span>
            <span>{formatMoney(total)}</span>
          </div>

          <div className="flex gap-2">
            {(['UPI', 'CASH', 'CARD'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setPayMethod(m)}
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${
                  payMethod === m ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <button
            disabled={cart.length === 0 || busy}
            onClick={() => void handleCheckout()}
            className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-extrabold text-white hover:bg-indigo-500 disabled:opacity-40"
          >
            {busy ? 'Processing...' : `Charge ${formatMoney(total)}`}
          </button>
        </div>
      </div>
    </div>
  );
};
