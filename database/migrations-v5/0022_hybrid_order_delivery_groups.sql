-- WOG COMPUTER V5.3.0 — checkout híbrido com múltiplas entregas no mesmo pedido.
-- Migration 0022: registra grupos logísticos independentes sem duplicar pedido/pagamento.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS order_delivery_groups (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  group_key TEXT NOT NULL,
  fulfillment_type TEXT NOT NULL CHECK(fulfillment_type IN ('wog','supplier')),
  supplier_id TEXT REFERENCES suppliers(id),
  provider_code TEXT NOT NULL CHECK(provider_code IN ('wog','cj_dropshipping')),
  delivery_method TEXT NOT NULL CHECK(delivery_method IN ('pickup','melhor_envio','cj_dropshipping')),
  shipping_cents INTEGER NOT NULL DEFAULT 0 CHECK(shipping_cents >= 0),
  service_id TEXT,
  address_json TEXT NOT NULL DEFAULT '{}',
  quote_snapshot_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','ready','processing','shipped','delivered','cancelled','exception')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(order_id,group_key)
);
CREATE INDEX IF NOT EXISTS idx_order_delivery_groups_order
  ON order_delivery_groups(order_id,status);
CREATE INDEX IF NOT EXISTS idx_order_delivery_groups_supplier
  ON order_delivery_groups(supplier_id,status,created_at);

CREATE TABLE IF NOT EXISTS order_delivery_group_items (
  id TEXT PRIMARY KEY,
  delivery_group_id TEXT NOT NULL REFERENCES order_delivery_groups(id) ON DELETE CASCADE,
  order_item_id TEXT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(delivery_group_id,order_item_id)
);
CREATE INDEX IF NOT EXISTS idx_order_delivery_group_items_order_item
  ON order_delivery_group_items(order_item_id);

-- Idempotência e auditoria logística ficam no mesmo pedido comercial.
