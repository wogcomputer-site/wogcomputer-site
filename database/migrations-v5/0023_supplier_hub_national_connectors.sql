-- WOG COMPUTER V5.3.0 — Supplier Hub nacional
-- Amplia o cadastro de conectores sem alterar credenciais nem ativar integrações automaticamente.
PRAGMA foreign_keys = ON;

ALTER TABLE supplier_integrations ADD COLUMN connector_key TEXT NOT NULL DEFAULT 'custom'
  CHECK(connector_key IN ('cj_dropshipping','dropify','dslite','agis','mirao','oderco','all_nations','custom'));
ALTER TABLE supplier_integrations ADD COLUMN commercial_status TEXT NOT NULL DEFAULT 'not_requested'
  CHECK(commercial_status IN ('not_requested','requested','under_review','approved','rejected'));
ALTER TABLE supplier_integrations ADD COLUMN catalog_access TEXT NOT NULL DEFAULT 'pending'
  CHECK(catalog_access IN ('pending','granted','unavailable'));
ALTER TABLE supplier_integrations ADD COLUMN order_submission_mode TEXT NOT NULL DEFAULT 'manual'
  CHECK(order_submission_mode IN ('manual','portal','api'));
ALTER TABLE supplier_integrations ADD COLUMN fulfillment_mode TEXT NOT NULL DEFAULT 'manual'
  CHECK(fulfillment_mode IN ('manual','dropshipping','crossdocking','direct'));
ALTER TABLE supplier_integrations ADD COLUMN contract_reference TEXT;
ALTER TABLE supplier_integrations ADD COLUMN last_catalog_sync_at TEXT;

UPDATE supplier_integrations
SET connector_key=provider_code,
    fulfillment_mode=CASE WHEN provider_code='cj_dropshipping' THEN 'dropshipping' ELSE 'manual' END
WHERE connector_key='custom' AND provider_code IN ('cj_dropshipping','dropify');

CREATE INDEX IF NOT EXISTS idx_supplier_integrations_connector
  ON supplier_integrations(connector_key,commercial_status,catalog_access);

CREATE TABLE IF NOT EXISTS supplier_hub_onboarding_events (
  id TEXT PRIMARY KEY,
  integration_id TEXT NOT NULL REFERENCES supplier_integrations(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK(event_type IN ('application_started','documents_sent','commercial_approved','contract_signed','catalog_enabled','api_credentials_received','test_passed','paused','rejected','note')),
  details_json TEXT NOT NULL DEFAULT '{}',
  actor_user_id TEXT REFERENCES admin_users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_supplier_hub_onboarding_events
  ON supplier_hub_onboarding_events(integration_id,created_at DESC);

-- Nenhuma credencial é armazenada no D1. Os nomes abaixo são apenas bindings esperados.
