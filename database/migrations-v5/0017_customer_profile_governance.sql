-- WOG COMPUTER V5.2.5 — cadastro comercial, endereços e solicitações LGPD.
-- Migration aditiva: não altera nem exclui pedidos, pagamentos, clientes ou endereços existentes.

CREATE TABLE IF NOT EXISTS customer_profiles (
  customer_id TEXT PRIMARY KEY REFERENCES customers(id) ON DELETE CASCADE,
  person_type TEXT NOT NULL DEFAULT 'individual' CHECK(person_type IN ('individual','company')),
  document_type TEXT CHECK(document_type IN ('cpf','cnpj')),
  document_enc TEXT,
  document_hash TEXT,
  document_masked TEXT,
  legal_name TEXT,
  trade_name TEXT,
  state_registration TEXT,
  municipal_registration TEXT,
  taxpayer_indicator TEXT CHECK(taxpayer_indicator IS NULL OR taxpayer_indicator IN ('contributor','exempt','non_contributor')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_profiles_document_hash
  ON customer_profiles(document_hash) WHERE document_hash IS NOT NULL;

ALTER TABLE customer_addresses ADD COLUMN address_label TEXT;
ALTER TABLE customer_addresses ADD COLUMN address_type TEXT NOT NULL DEFAULT 'delivery'
  CHECK(address_type IN ('delivery','billing','both'));
ALTER TABLE customer_addresses ADD COLUMN created_at TEXT NOT NULL DEFAULT '1970-01-01 00:00:00';
ALTER TABLE customer_addresses ADD COLUMN updated_at TEXT NOT NULL DEFAULT '1970-01-01 00:00:00';
CREATE INDEX IF NOT EXISTS idx_customer_addresses_customer_default
  ON customer_addresses(customer_id,is_default);

CREATE TABLE IF NOT EXISTS customer_email_change_requests (
  id TEXT PRIMARY KEY,
  customer_account_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  new_email_normalized TEXT NOT NULL COLLATE NOCASE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_customer_email_change_pending
  ON customer_email_change_requests(customer_account_id,expires_at,used_at);

CREATE TABLE IF NOT EXISTS customer_account_requests (
  id TEXT PRIMARY KEY,
  customer_account_id TEXT NOT NULL REFERENCES customer_accounts(id),
  request_type TEXT NOT NULL CHECK(request_type IN ('account_closure','data_access','data_correction','data_deletion')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','completed')),
  previous_account_status TEXT,
  details_json TEXT,
  reviewed_by TEXT REFERENCES admin_users(id),
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_customer_account_requests_status
  ON customer_account_requests(request_type,status,created_at);

CREATE TABLE IF NOT EXISTS customer_profile_audit (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  actor_type TEXT NOT NULL CHECK(actor_type IN ('customer','admin','system')),
  actor_id TEXT,
  action TEXT NOT NULL,
  changed_fields_json TEXT NOT NULL DEFAULT '[]',
  ip_hash TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_customer_profile_audit_customer
  ON customer_profile_audit(customer_id,created_at DESC);

INSERT OR IGNORE INTO permissions(id,module,action,description) VALUES
('v525-customers-create','customers','create','Cadastrar clientes e perfis comerciais'),
('v525-customers-update','customers','update','Atualizar cadastros e endereços de clientes'),
('v525-customers-delete','customers','delete','Executar exclusão lógica e anonimização conforme política'),
('v525-customers-manage','customers','manage','Administrar solicitações LGPD e dados cadastrais');

-- Permissões de visualização base para que a gestão granular e o menu por módulo sejam consistentes.
INSERT INTO permissions(id,module,action,description)
SELECT 'v525-dashboard-view','dashboard','view','Consultar painel gerencial'
WHERE NOT EXISTS(SELECT 1 FROM permissions WHERE module='dashboard' AND action='view');
INSERT INTO permissions(id,module,action,description)
SELECT 'v525-products-view','products','view','Consultar produtos e estoque'
WHERE NOT EXISTS(SELECT 1 FROM permissions WHERE module='products' AND action='view');
INSERT INTO permissions(id,module,action,description)
SELECT 'v525-orders-view','orders','view','Consultar pedidos e vendas'
WHERE NOT EXISTS(SELECT 1 FROM permissions WHERE module='orders' AND action='view');
INSERT INTO permissions(id,module,action,description)
SELECT 'v525-shipments-view','shipments','view','Consultar transportadoras e envios'
WHERE NOT EXISTS(SELECT 1 FROM permissions WHERE module='shipments' AND action='view');
INSERT INTO permissions(id,module,action,description)
SELECT 'v525-finance-view','finance','view','Consultar financeiro'
WHERE NOT EXISTS(SELECT 1 FROM permissions WHERE module='finance' AND action='view');
INSERT INTO permissions(id,module,action,description)
SELECT 'v525-suppliers-view','suppliers','view','Consultar fornecedores e compras'
WHERE NOT EXISTS(SELECT 1 FROM permissions WHERE module='suppliers' AND action='view');
INSERT INTO permissions(id,module,action,description)
SELECT 'v525-users-view','users','view','Consultar usuários administrativos'
WHERE NOT EXISTS(SELECT 1 FROM permissions WHERE module='users' AND action='view');
INSERT INTO permissions(id,module,action,description)
SELECT 'v525-roles-view','roles','view','Consultar perfis e permissões'
WHERE NOT EXISTS(SELECT 1 FROM permissions WHERE module='roles' AND action='view');
INSERT INTO permissions(id,module,action,description)
SELECT 'v525-audit-view','audit','view','Consultar trilhas de auditoria'
WHERE NOT EXISTS(SELECT 1 FROM permissions WHERE module='audit' AND action='view');
INSERT INTO permissions(id,module,action,description)
SELECT 'v525-settings-view','settings','view','Consultar configurações administrativas'
WHERE NOT EXISTS(SELECT 1 FROM permissions WHERE module='settings' AND action='view');