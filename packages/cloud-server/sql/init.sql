CREATE TABLE IF NOT EXISTS stores (
    id UUID PRIMARY KEY,
    name TEXT NOT NULL,
    tax_registration_no TEXT,
    currency_code TEXT NOT NULL DEFAULT 'INR',
    timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS terminals (
    id UUID PRIMARY KEY,
    store_id UUID NOT NULL REFERENCES stores(id),
    terminal_code TEXT NOT NULL,
    last_sync_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY,
    store_id UUID NOT NULL REFERENCES stores(id),
    full_name TEXT NOT NULL,
    role TEXT NOT NULL,
    pin_hash TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tax_groups (
    id UUID PRIMARY KEY,
    store_id UUID NOT NULL REFERENCES stores(id),
    name TEXT NOT NULL,
    rate_bps INTEGER NOT NULL,
    is_inclusive INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
    id UUID PRIMARY KEY,
    store_id UUID NOT NULL REFERENCES stores(id),
    name TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY,
    store_id UUID NOT NULL REFERENCES stores(id),
    category_id UUID REFERENCES categories(id),
    tax_group_id UUID REFERENCES tax_groups(id),
    name TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_variants (
    id UUID PRIMARY KEY,
    product_id UUID NOT NULL REFERENCES products(id),
    sku TEXT NOT NULL,
    barcode TEXT,
    variant_name TEXT NOT NULL,
    unit_price BIGINT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shifts (
    id UUID PRIMARY KEY,
    store_id UUID NOT NULL REFERENCES stores(id),
    terminal_id UUID NOT NULL REFERENCES terminals(id),
    opened_by UUID NOT NULL REFERENCES users(id),
    opening_cash BIGINT NOT NULL DEFAULT 0,
    status TEXT NOT NULL,
    opened_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY,
    store_id UUID NOT NULL REFERENCES stores(id),
    terminal_id UUID NOT NULL REFERENCES terminals(id),
    shift_id UUID NOT NULL REFERENCES shifts(id),
    cashier_id UUID NOT NULL REFERENCES users(id),
    offline_receipt_no TEXT NOT NULL,
    order_type TEXT NOT NULL,
    table_label TEXT,
    status TEXT NOT NULL,
    subtotal_amount BIGINT NOT NULL,
    discount_amount BIGINT NOT NULL DEFAULT 0,
    tax_amount BIGINT NOT NULL DEFAULT 0,
    total_amount BIGINT NOT NULL,
    idempotency_key TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL,
    completed_at TIMESTAMPTZ,
    synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
    id UUID PRIMARY KEY,
    order_id UUID NOT NULL REFERENCES orders(id),
    variant_id UUID NOT NULL REFERENCES product_variants(id),
    item_name_snapshot TEXT NOT NULL,
    quantity NUMERIC(10, 3) NOT NULL,
    unit_price BIGINT NOT NULL,
    discount_amount BIGINT NOT NULL DEFAULT 0,
    tax_rate_bps INTEGER NOT NULL,
    tax_amount BIGINT NOT NULL,
    line_total BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY,
    order_id UUID NOT NULL REFERENCES orders(id),
    shift_id UUID NOT NULL REFERENCES shifts(id),
    method TEXT NOT NULL,
    amount BIGINT NOT NULL,
    tendered_amount BIGINT,
    change_given BIGINT DEFAULT 0,
    status TEXT NOT NULL,
    idempotency_key TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL
);

INSERT INTO stores (id, name, tax_registration_no) VALUES ('11111111-2222-3333-4444-555566667777', 'Deccan Spice Kitchen', '36AABCU9603R1ZM') ON CONFLICT DO NOTHING;
INSERT INTO terminals (id, store_id, terminal_code) VALUES ('aaaa1111-bbbb-2222-cccc-333344445555', '11111111-2222-3333-4444-555566667777', 'POS-01') ON CONFLICT DO NOTHING;
INSERT INTO users (id, store_id, full_name, role, pin_hash) VALUES ('77776666-5555-4444-3333-222211110000', '11111111-2222-3333-4444-555566667777', 'Counter Cashier', 'CASHIER', 'seed') ON CONFLICT DO NOTHING;
INSERT INTO shifts (id, store_id, terminal_id, opened_by, opening_cash, status, opened_at) VALUES ('99998888-7777-6666-5555-444433332222', '11111111-2222-3333-4444-555566667777', 'aaaa1111-bbbb-2222-cccc-333344445555', '77776666-5555-4444-3333-222211110000', 500000, 'OPEN', NOW()) ON CONFLICT DO NOTHING;
INSERT INTO tax_groups (id, store_id, name, rate_bps, is_inclusive) VALUES ('10000000-0000-0000-0000-000000000005', '11111111-2222-3333-4444-555566667777', 'GST 5%', 500, 0) ON CONFLICT DO NOTHING;
INSERT INTO categories (id, store_id, name) VALUES ('20000000-0000-0000-0000-000000000001', '11111111-2222-3333-4444-555566667777', 'South Indian'), ('20000000-0000-0000-0000-000000000002', '11111111-2222-3333-4444-555566667777', 'Beverages') ON CONFLICT DO NOTHING;
INSERT INTO products (id, store_id, category_id, tax_group_id, name) VALUES ('30000000-0000-0000-0000-000000000001', '11111111-2222-3333-4444-555566667777', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000005', 'Masala Dosa'), ('30000000-0000-0000-0000-000000000002', '11111111-2222-3333-4444-555566667777', '20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000005', 'Filter Coffee') ON CONFLICT DO NOTHING;
INSERT INTO product_variants (id, product_id, sku, barcode, variant_name, unit_price) VALUES ('var-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'DOSA-01', '8901001', 'Regular', 12000), ('var-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', 'COF-01', '8901002', 'Regular', 4500) ON CONFLICT DO NOTHING;
