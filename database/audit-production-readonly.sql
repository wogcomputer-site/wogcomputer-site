-- WOG COMPUTER — auditoria somente leitura do D1 de produção
-- Executar no Cloudflare D1 Studio selecionando wogcomputer-loja-v4.
-- Não altera dados, schema, migrations, pedidos ou credenciais.

SELECT
  name AS objeto,
  type AS tipo,
  sql AS definicao
FROM sqlite_master
WHERE type IN ('table','index','trigger')
  AND name NOT LIKE 'sqlite_%'
  AND (
    name IN (
      'admin_users','admin_user_permissions','admin_login_attempts',
      'admin_sessions','roles','permissions','user_roles','role_permissions',
      'audit_logs','categories','products','product_variants','product_images',
      'inventory_movements','customers','customer_addresses','carts','cart_items',
      'orders','order_items','payments','payment_events','shipments',
      'tracking_events','store_settings','d1_migrations'
    )
    OR name LIKE 'idx_%'
    OR name LIKE 'trg_%'
  )
ORDER BY type, name;

-- Conferência resumida de volume: somente leitura.
SELECT 'admin_users' AS tabela, COUNT(*) AS registros FROM admin_users
UNION ALL SELECT 'categories', COUNT(*) FROM categories
UNION ALL SELECT 'products', COUNT(*) FROM products
UNION ALL SELECT 'product_variants', COUNT(*) FROM product_variants
UNION ALL SELECT 'orders', COUNT(*) FROM orders
UNION ALL SELECT 'payments', COUNT(*) FROM payments;
