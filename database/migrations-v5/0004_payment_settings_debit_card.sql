-- WOG COMPUTER V5.0.0 — configurações de meios de pagamento e cartão de débito.
-- Aplicar somente após conferir o histórico de migrations do D1 de homologação.
PRAGMA foreign_keys = ON;
CREATE TABLE payments_new (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  provider TEXT NOT NULL,
  provider_payment_id TEXT,
  method TEXT NOT NULL CHECK(method IN ('pix','credit_card','debit_card','boleto')),
  status TEXT NOT NULL DEFAULT 'pending',
  amount_cents INTEGER NOT NULL,
  raw_reference TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO payments_new (id,order_id,provider,provider_payment_id,method,status,amount_cents,raw_reference,created_at,updated_at)
SELECT id,order_id,provider,provider_payment_id,method,status,amount_cents,raw_reference,created_at,updated_at FROM payments;
CREATE TABLE payment_events_new (
  id TEXT PRIMARY KEY,
  payment_id TEXT NOT NULL REFERENCES payments_new(id),
  provider_event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  payload_json TEXT,
  processed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO payment_events_new (id,payment_id,provider_event_id,event_type,payload_json,processed_at,created_at)
SELECT id,payment_id,provider_event_id,event_type,payload_json,processed_at,created_at FROM payment_events;
DROP TABLE payment_events;
DROP TABLE payments;
ALTER TABLE payments_new RENAME TO payments;
ALTER TABLE payment_events_new RENAME TO payment_events;
INSERT OR IGNORE INTO store_settings(key,value_json) VALUES('payment_methods','{"pix":true,"credit_card":true,"debit_card":true,"boleto":true}');

-- Campo textual de fabricante recebe a identificação institucional quando ausente/indefinido.
UPDATE products SET manufacturer='WOG COMPUTER' WHERE manufacturer IS NULL OR TRIM(manufacturer)='' OR manufacturer='A definir';
