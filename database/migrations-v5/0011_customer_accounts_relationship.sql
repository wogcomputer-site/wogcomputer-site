-- WOG COMPUTER V5.2.5 — contas e relacionamento de clientes
-- Migration aditiva. Aplicar somente no D1 de homologação após conferir o histórico.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS customer_accounts (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL UNIQUE REFERENCES customers(id) ON DELETE CASCADE,
  email_normalized TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','blocked','pending_verification')),
  birth_date TEXT,
  email_marketing_consent INTEGER NOT NULL DEFAULT 0 CHECK(email_marketing_consent IN (0,1)),
  whatsapp_marketing_consent INTEGER NOT NULL DEFAULT 0 CHECK(whatsapp_marketing_consent IN (0,1)),
  email_consent_at TEXT,
  whatsapp_consent_at TEXT,
  privacy_notice_version TEXT NOT NULL,
  terms_version TEXT NOT NULL,
  email_verified_at TEXT,
  last_login_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_customer_accounts_birthday
  ON customer_accounts(birth_date,status);
CREATE INDEX IF NOT EXISTS idx_customer_accounts_marketing
  ON customer_accounts(status,email_marketing_consent,whatsapp_marketing_consent);

CREATE TABLE IF NOT EXISTS customer_sessions (
  id TEXT PRIMARY KEY,
  customer_account_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_customer_sessions_account
  ON customer_sessions(customer_account_id,expires_at);

CREATE TABLE IF NOT EXISTS customer_auth_attempts (
  ip_hash TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  window_started INTEGER NOT NULL,
  blocked_until INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS customer_consent_events (
  id TEXT PRIMARY KEY,
  customer_account_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK(channel IN ('email','whatsapp')),
  consent_given INTEGER NOT NULL CHECK(consent_given IN (0,1)),
  source TEXT NOT NULL,
  notice_version TEXT NOT NULL,
  ip_hash TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_customer_consent_events_account
  ON customer_consent_events(customer_account_id,channel,created_at);

CREATE TABLE IF NOT EXISTS customer_password_resets (
  id TEXT PRIMARY KEY,
  customer_account_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_customer_password_resets_expiry
  ON customer_password_resets(customer_account_id,expires_at,used_at);
