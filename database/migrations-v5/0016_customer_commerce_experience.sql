-- WOG COMPUTER V5.2.5 — carrinho persistente, favoritos e índices de recuperação.
-- Aditiva: reutiliza carts/cart_items existentes e preserva todos os registros.
CREATE INDEX IF NOT EXISTS idx_carts_customer_status_updated
  ON carts(customer_id,status,updated_at);
CREATE INDEX IF NOT EXISTS idx_carts_session_status_updated
  ON carts(session_key_hash,status,updated_at);

CREATE TABLE IF NOT EXISTS customer_wishlist_items (
  id TEXT PRIMARY KEY,
  customer_account_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  variant_id TEXT NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(customer_account_id,variant_id)
);
CREATE INDEX IF NOT EXISTS idx_customer_wishlist_account
  ON customer_wishlist_items(customer_account_id,created_at DESC);
