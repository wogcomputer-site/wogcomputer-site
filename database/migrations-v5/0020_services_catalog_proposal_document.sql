-- WOG COMPUTER V5.3.0 — Catálogo comercial oficial e propostas detalhadas.
-- Migration 0020: preserva faixas de preço da tabela, itens de proposta e assinatura opcional.
ALTER TABLE wog_services ADD COLUMN service_code TEXT;
ALTER TABLE wog_services ADD COLUMN billing_unit TEXT NOT NULL DEFAULT 'serviço';
ALTER TABLE wog_services ADD COLUMN min_price_cents INTEGER;
ALTER TABLE wog_services ADD COLUMN recommended_price_cents INTEGER;
ALTER TABLE wog_services ADD COLUMN max_price_cents INTEGER;
ALTER TABLE wog_services ADD COLUMN recurrence TEXT NOT NULL DEFAULT 'Avulso';
ALTER TABLE wog_services ADD COLUMN commercial_notes TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX IF NOT EXISTS idx_wog_services_service_code ON wog_services(service_code) WHERE service_code IS NOT NULL;

ALTER TABLE service_proposals ADD COLUMN signature_image_url TEXT;

CREATE TABLE IF NOT EXISTS service_proposal_items (
  id TEXT PRIMARY KEY,
  proposal_id TEXT NOT NULL REFERENCES service_proposals(id) ON DELETE CASCADE,
  service_id TEXT REFERENCES wog_services(id) ON DELETE SET NULL,
  service_code TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  billing_unit TEXT NOT NULL DEFAULT 'serviço',
  quantity REAL NOT NULL DEFAULT 1 CHECK(quantity > 0),
  unit_price_cents INTEGER NOT NULL DEFAULT 0 CHECK(unit_price_cents >= 0),
  discount_cents INTEGER NOT NULL DEFAULT 0 CHECK(discount_cents >= 0),
  subtotal_cents INTEGER NOT NULL DEFAULT 0 CHECK(subtotal_cents >= 0),
  notes TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_service_proposal_items_proposal ON service_proposal_items(proposal_id,sort_order);
