export type OrderType = 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY' | 'RETAIL';

export interface CatalogItem {
  variant_id: string;
  product_name: string;
  variant_name: string;
  sku: string;
  barcode?: string | null;
  unit_price: number;
  tax_rate_bps: number;
  is_tax_inclusive: boolean;
  category_name: string;
}

export interface CartLine {
  variant_id: string;
  display_name: string;
  quantity: number;
  unit_price: number;
  discount_amount: number;
  tax_rate_bps: number;
}

export function formatMoney(minorUnits: number): string {
  return `₹${(minorUnits / 100).toFixed(2)}`;
}
