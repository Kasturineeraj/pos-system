import express from 'express';
import cors from 'cors';
import { Pool } from 'pg';

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

const pgPool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://pos_admin:change_me_in_prod_2026@localhost:5432/pos_cloud',
});

app.get('/api/v1/health', (_req, res) => {
  res.status(200).json({ status: 'OK', server_time: new Date().toISOString() });
});

app.get('/api/v1/sync/pull', async (req, res) => {
  const storeId = String(req.query.store_id ?? '');
  const since = String(req.query.since ?? '1970-01-01T00:00:00.000Z');
  const { rows: variants } = await pgPool.query(
    `SELECT pv.id AS variant_id, p.name AS product_name, pv.variant_name, pv.sku, pv.barcode,
            pv.unit_price, COALESCE(tg.rate_bps, 0) AS tax_rate_bps,
            COALESCE(tg.is_inclusive, 0) AS is_tax_inclusive, COALESCE(c.name, 'General') AS category_name
     FROM product_variants pv
     JOIN products p ON p.id = pv.product_id
     LEFT JOIN tax_groups tg ON tg.id = p.tax_group_id
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.store_id = $1 AND pv.updated_at > $2`,
    [storeId, since]
  );
  res.status(200).json({ server_time: new Date().toISOString(), variants });
});

app.post('/api/v1/sync/push', async (req, res) => {
  const { store_id, terminal_id, batch } = req.body ?? {};
  if (!store_id || !terminal_id || !Array.isArray(batch)) {
    return res.status(400).json({ error: 'INVALID_BATCH' });
  }
  const acceptedIds: string[] = [];
  const client = await pgPool.connect();
  try {
    for (const entry of batch) {
      await client.query('BEGIN');
      try {
        if (entry.entity_table === 'orders') {
          const { order, items, payments } = entry.payload;
          const inserted = await client.query(
            `INSERT INTO orders (
               id, store_id, terminal_id, shift_id, cashier_id, offline_receipt_no,
               order_type, table_label, status, subtotal_amount, discount_amount,
               tax_amount, total_amount, idempotency_key, created_at, completed_at
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
             ON CONFLICT (idempotency_key) DO NOTHING RETURNING id`,
            [
              order.id, store_id, terminal_id, order.shift_id, order.cashier_id,
              order.offline_receipt_no, order.order_type, order.table_label, order.status,
              order.subtotal_amount, order.discount_amount, order.tax_amount,
              order.total_amount, order.idempotency_key, order.created_at, order.completed_at,
            ]
          );
          if (inserted.rowCount === 1) {
            for (const item of items) {
              await client.query(
                `INSERT INTO order_items (id, order_id, variant_id, item_name_snapshot, quantity, unit_price, discount_amount, tax_rate_bps, tax_amount, line_total)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (id) DO NOTHING`,
                [item.id, order.id, item.variant_id, item.item_name, item.quantity, item.unit_price, item.discount_amount, item.tax_rate_bps, item.tax_amount, item.line_total]
              );
            }
            for (const pay of payments) {
              await client.query(
                `INSERT INTO payments (id, order_id, shift_id, method, amount, tendered_amount, change_given, status, idempotency_key, created_at)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,'CAPTURED',$8,$9) ON CONFLICT (idempotency_key) DO NOTHING`,
                [pay.id, order.id, order.shift_id, pay.method, pay.amount, pay.tendered_amount, pay.change_given, `${order.idempotency_key}:pay:${pay.id}`, order.created_at]
              );
            }
          }
          await client.query(`UPDATE terminals SET last_sync_at = NOW() WHERE id = $1`, [terminal_id]);
        }
        await client.query('COMMIT');
        acceptedIds.push(entry.outbox_id);
      } catch (err) {
        await client.query('ROLLBACK');
        console.error(err);
      }
    }
    return res.status(200).json({ accepted_ids: acceptedIds });
  } finally {
    client.release();
  }
});

app.get('/api/v1/cloud/dashboard', async (req, res) => {
  const storeId = String(req.query.store_id ?? '');
  const dateFilter = String(req.query.date ?? new Date().toISOString().slice(0, 10));
  const { rows } = await pgPool.query(
    `SELECT
       COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END)::int AS completed_orders,
       COUNT(CASE WHEN status = 'VOIDED' THEN 1 END)::int AS voided_orders,
       COALESCE(SUM(CASE WHEN status = 'COMPLETED' THEN subtotal_amount ELSE 0 END), 0)::bigint AS gross_sales_minor,
       COALESCE(SUM(CASE WHEN status = 'COMPLETED' THEN discount_amount ELSE 0 END), 0)::bigint AS discount_minor,
       COALESCE(SUM(CASE WHEN status = 'COMPLETED' THEN tax_amount ELSE 0 END), 0)::bigint AS tax_minor,
       COALESCE(SUM(CASE WHEN status = 'COMPLETED' THEN total_amount ELSE 0 END), 0)::bigint AS net_revenue_minor
     FROM orders WHERE store_id = $1 AND DATE(created_at) = $2::date`,
    [storeId, dateFilter]
  );
  res.status(200).json({ date: dateFilter, kpis: rows[0] });
});

app.listen(Number(process.env.PORT || 4000), () => {
  console.log('Cloud POS API running on port 4000');
});
