-- WOG COMPUTER V5.1.0 — OAuth Melhor Envio e metadados de etiquetas.
-- Não altera pedidos, pagamentos, catálogo ou dados existentes.
CREATE TABLE IF NOT EXISTS integration_credentials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider TEXT NOT NULL,
  environment TEXT NOT NULL,
  access_token_enc TEXT NOT NULL,
  refresh_token_enc TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(provider, environment)
);
CREATE TABLE IF NOT EXISTS oauth_states (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  state_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_oauth_states_expiry ON oauth_states(provider, expires_at, used_at);

ALTER TABLE shipments ADD COLUMN provider_order_id TEXT;
ALTER TABLE shipments ADD COLUMN provider_order_status TEXT;
ALTER TABLE shipments ADD COLUMN service_id INTEGER;
ALTER TABLE shipments ADD COLUMN tracking_url TEXT;
ALTER TABLE shipments ADD COLUMN label_purchased_at TEXT;
ALTER TABLE shipments ADD COLUMN label_generated_at TEXT;
ALTER TABLE shipments ADD COLUMN label_printed_at TEXT;
ALTER TABLE shipments ADD COLUMN updated_at TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX IF NOT EXISTS idx_shipments_provider_order ON shipments(provider_order_id) WHERE provider_order_id IS NOT NULL;
