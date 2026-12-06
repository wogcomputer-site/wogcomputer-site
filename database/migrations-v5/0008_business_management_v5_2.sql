-- WOG COMPUTER V5.2.0 — Gestão empresarial integrada
-- Migration incremental: preservar todas as tabelas e dados V5.0/V5.1.
-- Aplicar SOMENTE após conferir migrations aplicadas no D1 wogcomputer-v5-homologacao.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS suppliers (
  id TEXT PRIMARY KEY,
  supplier_type TEXT NOT NULL CHECK(supplier_type IN ('individual','company')),
  name TEXT NOT NULL,
  legal_name TEXT,
  trade_name TEXT,
  tax_document_hash TEXT,
  tax_document_masked TEXT,
  contact_name TEXT,
  email TEXT,
  phone TEXT,
  postal_code TEXT,
  street TEXT,
  number TEXT,
  complement TEXT,
  district TEXT,
  city TEXT,
  state TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','inactive','blocked')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_suppliers_tax_document_hash
  ON suppliers(tax_document_hash) WHERE tax_document_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_suppliers_status_name ON suppliers(status,name);

CREATE TABLE IF NOT EXISTS partners (
  id TEXT PRIMARY KEY,
  partner_category TEXT NOT NULL CHECK(partner_category IN ('transport_company','motoboy','taxi','private_driver','supplier','service_provider')),
  person_type TEXT NOT NULL CHECK(person_type IN ('individual','company')),
  full_name TEXT NOT NULL,
  company_name TEXT,
  tax_document_hash TEXT,
  tax_document_masked TEXT,
  email TEXT NOT NULL COLLATE NOCASE,
  phone TEXT NOT NULL,
  postal_code TEXT,
  street TEXT,
  number TEXT,
  complement TEXT,
  district TEXT,
  city TEXT,
  state TEXT,
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK(status IN ('draft','pending_documents','pending_review','approved','rejected','suspended','blocked')),
  registration_source TEXT NOT NULL DEFAULT 'admin' CHECK(registration_source IN ('admin','public')),
  privacy_notice_version TEXT,
  terms_version TEXT,
  consent_at TEXT,
  approved_at TEXT,
  approved_by TEXT REFERENCES admin_users(id),
  rejected_at TEXT,
  rejected_by TEXT REFERENCES admin_users(id),
  rejection_reason TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_partners_tax_document_hash
  ON partners(tax_document_hash) WHERE tax_document_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_partners_status_category ON partners(status,partner_category);
CREATE INDEX IF NOT EXISTS idx_partners_email ON partners(email);

CREATE TABLE IF NOT EXISTS partner_applications (
  id TEXT PRIMARY KEY,
  partner_id TEXT REFERENCES partners(id),
  partner_category TEXT NOT NULL,
  applicant_data_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK(status IN ('pending_documents','pending_review','approved','rejected','withdrawn')),
  terms_version TEXT NOT NULL,
  privacy_notice_version TEXT NOT NULL,
  consent_at TEXT NOT NULL,
  submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT,
  reviewed_by TEXT REFERENCES admin_users(id),
  review_notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_partner_applications_status_date ON partner_applications(status,submitted_at);

CREATE TABLE IF NOT EXISTS partner_documents (
  id TEXT PRIMARY KEY,
  partner_id TEXT REFERENCES partners(id),
  application_id TEXT REFERENCES partner_applications(id),
  document_type TEXT NOT NULL,
  storage_provider TEXT NOT NULL DEFAULT 'private_object_storage',
  object_key TEXT NOT NULL,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK(size_bytes > 0),
  sha256 TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','expired')),
  expires_at TEXT,
  reviewed_at TEXT,
  reviewed_by TEXT REFERENCES admin_users(id),
  review_note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_partner_documents_partner ON partner_documents(partner_id,status);
CREATE INDEX IF NOT EXISTS idx_partner_documents_application ON partner_documents(application_id,status);

CREATE TABLE IF NOT EXISTS partner_credentials (
  id TEXT PRIMARY KEY,
  partner_id TEXT NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  credential_type TEXT NOT NULL,
  credential_number_hash TEXT,
  credential_number_masked TEXT,
  issuing_authority TEXT,
  professional_role TEXT,
  authorization_holder TEXT,
  issued_at TEXT,
  expires_at TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','valid','expired','rejected')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_partner_credentials_partner ON partner_credentials(partner_id,status);

CREATE TABLE IF NOT EXISTS partner_vehicles (
  id TEXT PRIMARY KEY,
  partner_id TEXT NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  vehicle_type TEXT NOT NULL CHECK(vehicle_type IN ('motorcycle','car','utility','van','truck','other')),
  make TEXT NOT NULL,
  model TEXT NOT NULL,
  model_year INTEGER,
  color TEXT,
  license_plate_hash TEXT,
  license_plate_masked TEXT,
  renavam_hash TEXT,
  document_object_key TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','inactive','blocked')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_partner_vehicles_partner ON partner_vehicles(partner_id,status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_partner_vehicles_plate_hash
  ON partner_vehicles(license_plate_hash) WHERE license_plate_hash IS NOT NULL;

CREATE TABLE IF NOT EXISTS carriers (
  id TEXT PRIMARY KEY,
  partner_id TEXT REFERENCES partners(id),
  supplier_id TEXT REFERENCES suppliers(id),
  name TEXT NOT NULL,
  tax_document_hash TEXT,
  contact_name TEXT,
  email TEXT,
  phone TEXT,
  service_regions_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','inactive','blocked')),
  contract_reference TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_carriers_status_name ON carriers(status,name);

CREATE TABLE IF NOT EXISTS freight_rate_tables (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  delivery_mode TEXT NOT NULL CHECK(delivery_mode IN ('taxi','motoboy','private_driver','carrier')),
  postal_prefix TEXT,
  base_price_cents INTEGER NOT NULL DEFAULT 0 CHECK(base_price_cents >= 0),
  per_km_cents INTEGER NOT NULL DEFAULT 0 CHECK(per_km_cents >= 0),
  minimum_price_cents INTEGER NOT NULL DEFAULT 2000 CHECK(minimum_price_cents >= 0),
  price_per_kg_cents INTEGER NOT NULL DEFAULT 0 CHECK(price_per_kg_cents >= 0),
  active INTEGER NOT NULL DEFAULT 1,
  valid_from TEXT,
  valid_until TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_freight_rates_region ON freight_rate_tables(state,city,delivery_mode,active);

CREATE TABLE IF NOT EXISTS freight_quotes (
  id TEXT PRIMARY KEY,
  order_id TEXT REFERENCES orders(id),
  rate_table_id TEXT REFERENCES freight_rate_tables(id),
  provider_type TEXT NOT NULL,
  origin_postal_code TEXT,
  destination_postal_code TEXT NOT NULL,
  origin_city TEXT,
  destination_city TEXT,
  distance_km REAL,
  weight_grams INTEGER,
  calculated_price_cents INTEGER NOT NULL,
  final_price_cents INTEGER NOT NULL,
  administrative_adjustment_cents INTEGER NOT NULL DEFAULT 0,
  adjustment_reason TEXT,
  adjusted_by TEXT REFERENCES admin_users(id),
  status TEXT NOT NULL DEFAULT 'quoted' CHECK(status IN ('quoted','selected','cancelled','expired')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_freight_quotes_order ON freight_quotes(order_id,created_at);

CREATE TABLE IF NOT EXISTS delivery_assignments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  partner_id TEXT REFERENCES partners(id),
  vehicle_id TEXT REFERENCES partner_vehicles(id),
  carrier_id TEXT REFERENCES carriers(id),
  freight_quote_id TEXT REFERENCES freight_quotes(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','offered','accepted','collected','in_transit','delivered','failed','cancelled')),
  assigned_at TEXT,
  accepted_at TEXT,
  collected_at TEXT,
  delivered_at TEXT,
  proof_object_key TEXT,
  delivery_notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_delivery_assignments_order ON delivery_assignments(order_id,status);
CREATE INDEX IF NOT EXISTS idx_delivery_assignments_partner ON delivery_assignments(partner_id,status);

CREATE TABLE IF NOT EXISTS dispatch_documents (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  delivery_assignment_id TEXT REFERENCES delivery_assignments(id),
  document_type TEXT NOT NULL CHECK(document_type IN ('nfe','cte','mdfe','dispatch_order','receipt','proof_of_delivery','other')),
  document_number TEXT,
  issuer_name TEXT,
  issued_at TEXT,
  access_key_hash TEXT,
  object_key TEXT,
  notes TEXT,
  fiscal_requirement_checked INTEGER NOT NULL DEFAULT 0,
  registered_by TEXT REFERENCES admin_users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_dispatch_documents_order ON dispatch_documents(order_id,created_at);

CREATE TABLE IF NOT EXISTS financial_accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  account_type TEXT NOT NULL CHECK(account_type IN ('cash','bank','payment_gateway','wallet','other')),
  opening_balance_cents INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS financial_transactions (
  id TEXT PRIMARY KEY,
  account_id TEXT REFERENCES financial_accounts(id),
  order_id TEXT REFERENCES orders(id),
  transaction_type TEXT NOT NULL CHECK(transaction_type IN ('receivable','payable','transfer')),
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK(amount_cents >= 0),
  due_date TEXT,
  paid_at TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid','overdue','cancelled')),
  external_reference TEXT,
  created_by TEXT REFERENCES admin_users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_financial_transactions_status_due ON financial_transactions(status,due_date);
CREATE INDEX IF NOT EXISTS idx_financial_transactions_order ON financial_transactions(order_id);

-- A interface traduz os rótulos; os identificadores internos permanecem estáveis.
INSERT OR IGNORE INTO permissions(id,module,action,description) VALUES
('v520-partners-view','partners','view','Consultar parceiros'),
('v520-partners-manage','partners','manage','Gerenciar parceiros'),
('v520-partners-review','partners','review','Analisar e aprovar parceiros'),
('v520-suppliers-view','suppliers','view','Consultar fornecedores'),
('v520-suppliers-manage','suppliers','manage','Gerenciar fornecedores'),
('v520-carriers-view','carriers','view','Consultar transportadoras'),
('v520-carriers-manage','carriers','manage','Gerenciar transportadoras'),
('v520-freight-view','freight','view','Consultar tabelas e cotações de frete'),
('v520-freight-manage','freight','manage','Gerenciar fretes e ajustes'),
('v520-dispatch-view','dispatch','view','Consultar documentos de despacho'),
('v520-dispatch-manage','dispatch','manage','Gerenciar documentos de despacho'),
('v520-finance-view','finance','view','Consultar financeiro'),
('v520-finance-manage','finance','manage','Gerenciar financeiro');

INSERT OR IGNORE INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r CROSS JOIN permissions p
WHERE lower(r.name)='superadministrador' AND p.id LIKE 'v520-%';

-- Regra comercial inicial aprovada: Vitória/ES, frete local mínimo de R$ 20,00.
INSERT OR IGNORE INTO freight_rate_tables
(id,name,city,state,delivery_mode,base_price_cents,per_km_cents,minimum_price_cents,active)
VALUES
('v520-vitoria-taxi','Táxi local — Vitória/ES','Vitória','ES','taxi',2000,0,2000,1),
('v520-vitoria-motoboy','Motoboy local — Vitória/ES','Vitória','ES','motoboy',2000,0,2000,1),
('v520-vitoria-driver','Motorista particular — Vitória/ES','Vitória','ES','private_driver',2000,0,2000,1);


-- V5.2.0 — compras, relacionamento fornecedor-produto e trilha de estoque.
CREATE TABLE IF NOT EXISTS supplier_products (
  id TEXT PRIMARY KEY,
  supplier_id TEXT NOT NULL REFERENCES suppliers(id),
  product_id TEXT NOT NULL REFERENCES products(id),
  variant_id TEXT REFERENCES product_variants(id),
  supplier_sku TEXT,
  unit_cost_cents INTEGER NOT NULL DEFAULT 0 CHECK(unit_cost_cents >= 0),
  lead_time_days INTEGER NOT NULL DEFAULT 0 CHECK(lead_time_days >= 0),
  is_preferred INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_supplier_products_unique
  ON supplier_products(supplier_id,product_id,COALESCE(variant_id,''));
CREATE INDEX IF NOT EXISTS idx_supplier_products_product ON supplier_products(product_id,status);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  supplier_id TEXT NOT NULL REFERENCES suppliers(id),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','ordered','partially_received','received','cancelled')),
  expected_date TEXT,
  subtotal_cents INTEGER NOT NULL DEFAULT 0 CHECK(subtotal_cents >= 0),
  notes TEXT,
  created_by TEXT REFERENCES admin_users(id),
  ordered_at TEXT,
  received_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_supplier_status ON purchase_orders(supplier_id,status,created_at);

CREATE TABLE IF NOT EXISTS purchase_order_items (
  id TEXT PRIMARY KEY,
  purchase_order_id TEXT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  variant_id TEXT NOT NULL REFERENCES product_variants(id),
  description_snapshot TEXT NOT NULL,
  sku_snapshot TEXT,
  quantity_ordered INTEGER NOT NULL CHECK(quantity_ordered > 0),
  quantity_received INTEGER NOT NULL DEFAULT 0 CHECK(quantity_received >= 0),
  unit_cost_cents INTEGER NOT NULL CHECK(unit_cost_cents >= 0),
  total_cents INTEGER NOT NULL CHECK(total_cents >= 0),
  CHECK(quantity_received <= quantity_ordered)
);
CREATE INDEX IF NOT EXISTS idx_purchase_order_items_order ON purchase_order_items(purchase_order_id);

CREATE INDEX IF NOT EXISTS idx_inventory_movements_reference ON inventory_movements(reference_id,created_at);
