-- WOG COMPUTER V5.3.0 — Serviços, propostas, contratos e ordens de serviço.
-- Migration 0019: camada comercial integrada a customers, CRM e financeiro existentes.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS wog_services (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  short_description TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  delivery_mode TEXT NOT NULL DEFAULT 'remote' CHECK(delivery_mode IN ('remote','onsite','hybrid')),
  pricing_type TEXT NOT NULL DEFAULT 'quote' CHECK(pricing_type IN ('fixed','quote','both')),
  price_cents INTEGER CHECK(price_cents IS NULL OR price_cents >= 0),
  estimated_days INTEGER NOT NULL DEFAULT 0 CHECK(estimated_days >= 0),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_wog_services_active_category ON wog_services(active,category,sort_order);

CREATE TABLE IF NOT EXISTS service_quote_requests (
  id TEXT PRIMARY KEY,
  service_id TEXT REFERENCES wog_services(id) ON DELETE SET NULL,
  customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL DEFAULT '',
  company_name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  preferred_contact TEXT NOT NULL DEFAULT 'whatsapp' CHECK(preferred_contact IN ('whatsapp','email','phone')),
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','in_review','proposal_sent','approved','rejected','closed')),
  source TEXT NOT NULL DEFAULT 'admin' CHECK(source IN ('store','admin','crm','phone','whatsapp')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_service_quote_requests_status ON service_quote_requests(status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_service_quote_requests_customer ON service_quote_requests(customer_id,created_at DESC);

CREATE TABLE IF NOT EXISTS service_proposals (
  id TEXT PRIMARY KEY,
  quote_request_id TEXT REFERENCES service_quote_requests(id) ON DELETE SET NULL,
  customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
  proposal_number TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  total_cents INTEGER NOT NULL DEFAULT 0 CHECK(total_cents >= 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','sent','approved','rejected','expired','cancelled')),
  valid_until TEXT,
  approved_at TEXT,
  created_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_service_proposals_customer ON service_proposals(customer_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_service_proposals_status ON service_proposals(status,created_at DESC);

CREATE TABLE IF NOT EXISTS service_contracts (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  proposal_id TEXT REFERENCES service_proposals(id) ON DELETE SET NULL,
  contract_number TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  scope_description TEXT NOT NULL DEFAULT '',
  billing_cycle TEXT NOT NULL CHECK(billing_cycle IN ('monthly','yearly','one_time')),
  amount_cents INTEGER NOT NULL CHECK(amount_cents >= 0),
  start_date TEXT NOT NULL,
  end_date TEXT,
  next_due_date TEXT,
  renewal_type TEXT NOT NULL DEFAULT 'manual' CHECK(renewal_type IN ('manual','automatic')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','suspended','expired','cancelled')),
  sla_json TEXT NOT NULL DEFAULT '{}',
  notes TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_service_contracts_customer ON service_contracts(customer_id,status);
CREATE INDEX IF NOT EXISTS idx_service_contracts_due ON service_contracts(status,next_due_date);

CREATE TABLE IF NOT EXISTS service_orders (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  service_id TEXT REFERENCES wog_services(id) ON DELETE SET NULL,
  contract_id TEXT REFERENCES service_contracts(id) ON DELETE SET NULL,
  proposal_id TEXT REFERENCES service_proposals(id) ON DELETE SET NULL,
  order_number TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','diagnosis','awaiting_approval','scheduled','in_progress','completed','cancelled')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','urgent')),
  delivery_mode TEXT NOT NULL DEFAULT 'remote' CHECK(delivery_mode IN ('remote','onsite','hybrid')),
  scheduled_at TEXT,
  assigned_to TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  completion_notes TEXT NOT NULL DEFAULT '',
  completed_at TEXT,
  created_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_service_orders_customer ON service_orders(customer_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_service_orders_status ON service_orders(status,priority,created_at DESC);

INSERT OR IGNORE INTO permissions(id,module,action,description) VALUES
('v530-services-view','services','view','Consultar catálogo de Serviços WOG'),
('v530-services-manage','services','manage','Cadastrar e administrar Serviços WOG'),
('v530-quotes-view','service_quotes','view','Consultar solicitações de orçamento'),
('v530-quotes-manage','service_quotes','manage','Administrar solicitações e propostas comerciais'),
('v530-contracts-view','service_contracts','view','Consultar contratos de serviços'),
('v530-contracts-manage','service_contracts','manage','Administrar contratos de serviços'),
('v530-service-orders-view','service_orders','view','Consultar ordens de serviço'),
('v530-service-orders-manage','service_orders','manage','Administrar ordens de serviço');

INSERT OR IGNORE INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r CROSS JOIN permissions p
WHERE lower(r.name)='superadministrador'
AND p.module IN ('services','service_quotes','service_contracts','service_orders');
