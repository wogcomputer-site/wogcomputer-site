-- WOG COMPUTER V5.3.0 — marketplace híbrido e fulfillment por fornecedores
-- Migration 0018: aditiva. Reutiliza suppliers e supplier_products da V5.2.0.
-- Não contém credenciais. Segredos de API devem permanecer em Cloudflare Secrets.
-- Aplicar somente após auditoria do histórico D1 e backup verificável do Preview.

PRAGMA foreign_keys = ON;

ALTER TABLE suppliers ADD COLUMN supplier_kind TEXT NOT NULL DEFAULT 'traditional'
  CHECK(supplier_kind IN ('traditional','dropshipping','hybrid'));
ALTER TABLE suppliers ADD COLUMN country_code TEXT NOT NULL DEFAULT 'BR';
ALTER TABLE suppliers ADD COLUMN default_currency TEXT NOT NULL DEFAULT 'BRL'
  CHECK(length(default_currency)=3);
ALTER TABLE suppliers ADD COLUMN fulfillment_mode TEXT NOT NULL DEFAULT 'manual'
  CHECK(fulfillment_mode IN ('manual','api'));

ALTER TABLE supplier_products ADD COLUMN external_product_id TEXT;
ALTER TABLE supplier_products ADD COLUMN external_variant_id TEXT;
ALTER TABLE supplier_products ADD COLUMN external_sku TEXT;
ALTER TABLE supplier_products ADD COLUMN external_product_url TEXT;
ALTER TABLE supplier_products ADD COLUMN currency TEXT NOT NULL DEFAULT 'BRL'
  CHECK(length(currency)=3);
ALTER TABLE supplier_products ADD COLUMN supplier_stock_quantity INTEGER
  CHECK(supplier_stock_quantity IS NULL OR supplier_stock_quantity >= 0);
ALTER TABLE supplier_products ADD COLUMN supplier_stock_status TEXT NOT NULL DEFAULT 'unknown'
  CHECK(supplier_stock_status IN ('unknown','in_stock','out_of_stock','backorder','discontinued'));
ALTER TABLE supplier_products ADD COLUMN dropship_enabled INTEGER NOT NULL DEFAULT 0
  CHECK(dropship_enabled IN (0,1));
ALTER TABLE supplier_products ADD COLUMN min_stock_buffer INTEGER NOT NULL DEFAULT 0
  CHECK(min_stock_buffer >= 0);
ALTER TABLE supplier_products ADD COLUMN last_stock_sync_at TEXT;
ALTER TABLE supplier_products ADD COLUMN last_product_sync_at TEXT;
ALTER TABLE supplier_products ADD COLUMN sync_status TEXT NOT NULL DEFAULT 'not_configured'
  CHECK(sync_status IN ('not_configured','pending','ok','stale','error'));

CREATE INDEX IF NOT EXISTS idx_supplier_products_external
  ON supplier_products(supplier_id,external_product_id,external_variant_id);
CREATE INDEX IF NOT EXISTS idx_supplier_products_dropship
  ON supplier_products(dropship_enabled,status,supplier_stock_status);

CREATE TABLE IF NOT EXISTS supplier_integrations (
  id TEXT PRIMARY KEY,
  supplier_id TEXT NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
  provider_code TEXT NOT NULL CHECK(provider_code IN ('cj_dropshipping','dropify','custom')),
  environment TEXT NOT NULL DEFAULT 'sandbox' CHECK(environment IN ('sandbox','production')),
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK(status IN ('draft','awaiting_access','awaiting_credentials','connected','paused','error')),
  external_account_id TEXT,
  credential_binding_name TEXT,
  webhook_secret_binding_name TEXT,
  last_success_at TEXT,
  last_error_code TEXT,
  last_error_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(supplier_id,provider_code)
);
CREATE INDEX IF NOT EXISTS idx_supplier_integrations_status
  ON supplier_integrations(status,provider_code);

CREATE TABLE IF NOT EXISTS supplier_sync_runs (
  id TEXT PRIMARY KEY,
  integration_id TEXT NOT NULL REFERENCES supplier_integrations(id) ON DELETE CASCADE,
  sync_type TEXT NOT NULL CHECK(sync_type IN ('catalog','prices','inventory','orders','tracking','full')),
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK(status IN ('queued','running','succeeded','partial','failed','cancelled')),
  cursor TEXT,
  items_seen INTEGER NOT NULL DEFAULT 0 CHECK(items_seen >= 0),
  items_updated INTEGER NOT NULL DEFAULT 0 CHECK(items_updated >= 0),
  error_code TEXT,
  started_at TEXT,
  finished_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_supplier_sync_runs_integration
  ON supplier_sync_runs(integration_id,created_at DESC);

CREATE TABLE IF NOT EXISTS supplier_inventory_snapshots (
  id TEXT PRIMARY KEY,
  supplier_product_id TEXT NOT NULL REFERENCES supplier_products(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK(quantity >= 0),
  availability TEXT NOT NULL CHECK(availability IN ('in_stock','out_of_stock','backorder','discontinued')),
  unit_cost_cents INTEGER CHECK(unit_cost_cents IS NULL OR unit_cost_cents >= 0),
  currency TEXT NOT NULL DEFAULT 'BRL' CHECK(length(currency)=3),
  source_updated_at TEXT,
  observed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_supplier_inventory_snapshots_product
  ON supplier_inventory_snapshots(supplier_product_id,observed_at DESC);

CREATE TABLE IF NOT EXISTS supplier_order_fulfillments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  supplier_id TEXT NOT NULL REFERENCES suppliers(id),
  integration_id TEXT REFERENCES supplier_integrations(id),
  fulfillment_number TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL UNIQUE,
  provider_order_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','queued','submitted','accepted','processing','shipped','delivered','failed','cancelled','manual_review')),
  currency TEXT NOT NULL DEFAULT 'BRL' CHECK(length(currency)=3),
  supplier_cost_cents INTEGER NOT NULL DEFAULT 0 CHECK(supplier_cost_cents >= 0),
  shipping_cost_cents INTEGER NOT NULL DEFAULT 0 CHECK(shipping_cost_cents >= 0),
  tracking_code TEXT,
  tracking_url TEXT,
  error_code TEXT,
  error_message TEXT,
  submitted_at TEXT,
  accepted_at TEXT,
  shipped_at TEXT,
  delivered_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(order_id,supplier_id)
);
CREATE INDEX IF NOT EXISTS idx_supplier_order_fulfillments_status
  ON supplier_order_fulfillments(status,created_at);
CREATE INDEX IF NOT EXISTS idx_supplier_order_fulfillments_provider
  ON supplier_order_fulfillments(integration_id,provider_order_id);

CREATE TABLE IF NOT EXISTS supplier_order_fulfillment_items (
  id TEXT PRIMARY KEY,
  fulfillment_id TEXT NOT NULL REFERENCES supplier_order_fulfillments(id) ON DELETE CASCADE,
  order_item_id TEXT NOT NULL REFERENCES order_items(id),
  supplier_product_id TEXT NOT NULL REFERENCES supplier_products(id),
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  unit_cost_cents INTEGER NOT NULL CHECK(unit_cost_cents >= 0),
  total_cost_cents INTEGER NOT NULL CHECK(total_cost_cents >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_supplier_order_fulfillment_items
  ON supplier_order_fulfillment_items(fulfillment_id);

CREATE TABLE IF NOT EXISTS supplier_webhook_events (
  id TEXT PRIMARY KEY,
  integration_id TEXT NOT NULL REFERENCES supplier_integrations(id) ON DELETE CASCADE,
  provider_event_id TEXT,
  event_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  signature_valid INTEGER NOT NULL DEFAULT 0 CHECK(signature_valid IN (0,1)),
  processing_status TEXT NOT NULL DEFAULT 'received'
    CHECK(processing_status IN ('received','processed','ignored','failed')),
  processing_error TEXT,
  received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  processed_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_supplier_webhook_provider_event
  ON supplier_webhook_events(integration_id,provider_event_id)
  WHERE provider_event_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_supplier_webhook_processing
  ON supplier_webhook_events(processing_status,received_at);

INSERT OR IGNORE INTO permissions(id,module,action,description) VALUES
('v530-supplier-integrations-view','supplier_integrations','view','Consultar integrações de fornecedores'),
('v530-supplier-integrations-manage','supplier_integrations','manage','Configurar e administrar integrações de fornecedores'),
('v530-supplier-fulfillment-view','supplier_fulfillment','view','Consultar subpedidos e entregas de fornecedores'),
('v530-supplier-fulfillment-manage','supplier_fulfillment','manage','Gerenciar processamento e reprocessamento de subpedidos');

INSERT OR IGNORE INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r CROSS JOIN permissions p
WHERE lower(r.name)='superadministrador'
  AND p.id IN (
    'v530-supplier-integrations-view',
    'v530-supplier-integrations-manage',
    'v530-supplier-fulfillment-view',
    'v530-supplier-fulfillment-manage'
  );
