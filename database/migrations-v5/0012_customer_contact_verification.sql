-- WOG COMPUTER V5.2.5 — verificação de contatos
-- Migration aditiva: executar somente após auditoria e backup do D1 de homologação.
ALTER TABLE customer_accounts ADD COLUMN phone_verified_at TEXT;

CREATE TABLE IF NOT EXISTS customer_email_verifications (
  id TEXT PRIMARY KEY,
  customer_account_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_customer_email_verifications_account
  ON customer_email_verifications(customer_account_id,expires_at,used_at);

CREATE TABLE IF NOT EXISTS customer_phone_verifications (
  id TEXT PRIMARY KEY,
  customer_account_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  phone_e164 TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  verified_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_customer_phone_verifications_account
  ON customer_phone_verifications(customer_account_id,expires_at,verified_at);
