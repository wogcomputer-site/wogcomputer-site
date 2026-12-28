-- WOG COMPUTER V5.2.5 — CRM Omnichannel: contatos, conversas, mensagens e funil
-- Migration aditiva. Aplicar primeiro em Preview após conferir d1_migrations e backup.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS crm_contacts (
  id TEXT PRIMARY KEY,
  customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
  phone_e164 TEXT NOT NULL UNIQUE,
  wa_id TEXT,
  display_name TEXT NOT NULL DEFAULT '',
  profile_name TEXT,
  last_inbound_at TEXT,
  last_outbound_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_crm_contacts_customer ON crm_contacts(customer_id);
CREATE INDEX IF NOT EXISTS idx_crm_contacts_name ON crm_contacts(display_name);

CREATE TABLE IF NOT EXISTS crm_conversations (
  id TEXT PRIMARY KEY,
  contact_id TEXT NOT NULL REFERENCES crm_contacts(id) ON DELETE CASCADE,
  channel TEXT NOT NULL DEFAULT 'whatsapp' CHECK(channel IN ('whatsapp','email')),
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','pending','closed')),
  assigned_user_id TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  last_message_at TEXT,
  last_inbound_at TEXT,
  window_expires_at TEXT,
  unread_count INTEGER NOT NULL DEFAULT 0 CHECK(unread_count >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_crm_conversations_status ON crm_conversations(status,last_message_at);
CREATE INDEX IF NOT EXISTS idx_crm_conversations_contact ON crm_conversations(contact_id,updated_at);

CREATE TABLE IF NOT EXISTS crm_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES crm_conversations(id) ON DELETE CASCADE,
  provider_message_id TEXT UNIQUE,
  direction TEXT NOT NULL CHECK(direction IN ('inbound','outbound')),
  message_type TEXT NOT NULL DEFAULT 'text',
  body TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'received',
  error_code TEXT,
  payload_json TEXT,
  provider_timestamp TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sent_at TEXT,
  delivered_at TEXT,
  read_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_crm_messages_conversation ON crm_messages(conversation_id,created_at);
CREATE INDEX IF NOT EXISTS idx_crm_messages_status ON crm_messages(status,created_at);

CREATE TABLE IF NOT EXISTS crm_pipeline_stages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  color TEXT NOT NULL DEFAULT '#64748b',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO crm_pipeline_stages(id,name,sort_order,color) VALUES
 ('new','Novo',10,'#64748b'),
 ('qualified','Qualificado',20,'#2563eb'),
 ('proposal','Proposta',30,'#7c3aed'),
 ('negotiation','Negociação',40,'#d97706'),
 ('won','Ganho',50,'#16a34a'),
 ('lost','Perdido',60,'#dc2626');

CREATE TABLE IF NOT EXISTS crm_leads (
  id TEXT PRIMARY KEY,
  contact_id TEXT NOT NULL REFERENCES crm_contacts(id) ON DELETE CASCADE,
  conversation_id TEXT REFERENCES crm_conversations(id) ON DELETE SET NULL,
  stage_id TEXT NOT NULL REFERENCES crm_pipeline_stages(id),
  title TEXT NOT NULL,
  value_cents INTEGER NOT NULL DEFAULT 0 CHECK(value_cents >= 0),
  source TEXT NOT NULL DEFAULT 'whatsapp',
  assigned_user_id TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','won','lost')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_crm_leads_stage ON crm_leads(stage_id,status,updated_at);
CREATE INDEX IF NOT EXISTS idx_crm_leads_contact ON crm_leads(contact_id);
