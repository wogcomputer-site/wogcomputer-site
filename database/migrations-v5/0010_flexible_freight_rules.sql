-- WOG COMPUTER V5.2.4 — regras flexíveis de cálculo de frete local
-- Migration aditiva. Não altera pedidos, pagamentos, estoque ou tarifas existentes.
-- Aplicar primeiro em homologação após backup e conferência do histórico D1.

ALTER TABLE freight_rate_tables
  ADD COLUMN calculation_method TEXT NOT NULL DEFAULT 'base_distance_weight'
  CHECK(calculation_method IN (
    'fixed',
    'per_distance',
    'per_weight',
    'base_distance',
    'base_weight',
    'base_distance_weight',
    'zone'
  ));

ALTER TABLE freight_rate_tables
  ADD COLUMN fixed_price_cents INTEGER NOT NULL DEFAULT 0
  CHECK(fixed_price_cents >= 0);

-- Distância configurada pelo administrador para a faixa/região da regra.
-- Não aceitar distância informada pelo navegador como dado confiável.
ALTER TABLE freight_rate_tables
  ADD COLUMN configured_distance_km REAL
  CHECK(configured_distance_km IS NULL OR configured_distance_km >= 0);

ALTER TABLE freight_rate_tables
  ADD COLUMN carrier_id TEXT REFERENCES carriers(id);

ALTER TABLE freight_rate_tables
  ADD COLUMN service_label TEXT;

-- Regras antigas ficam fora do checkout até revisão e ativação explícita.
ALTER TABLE freight_rate_tables
  ADD COLUMN checkout_enabled INTEGER NOT NULL DEFAULT 0
  CHECK(checkout_enabled IN (0,1));

ALTER TABLE orders
  ADD COLUMN freight_quote_id TEXT REFERENCES freight_quotes(id);

ALTER TABLE freight_quotes
  ADD COLUMN expires_at TEXT;

CREATE INDEX IF NOT EXISTS idx_freight_rates_checkout
  ON freight_rate_tables(active,checkout_enabled,state,city,delivery_mode);

CREATE INDEX IF NOT EXISTS idx_freight_rates_carrier
  ON freight_rate_tables(carrier_id,active,checkout_enabled);
