-- WOG COMPUTER | Auditoria somente leitura do D1 de PRODUCAO
-- Alvo esperado: wogcomputer-loja-v4
-- Este arquivo consulta apenas metadados; nao cria, altera ou remove objetos/dados.

-- 1) Inventario de tabelas, indices, views e triggers.
SELECT type, name, tbl_name, sql
FROM sqlite_schema
WHERE name NOT LIKE 'sqlite_%'
ORDER BY type, name;

-- 2) Colunas de todas as tabelas (estrutura, sem registros).
SELECT m.name AS table_name,
       p.cid AS column_position,
       p.name AS column_name,
       p.type AS declared_type,
       p."notnull" AS is_not_null,
       p.dflt_value AS default_value,
       p.pk AS primary_key_position
FROM sqlite_schema AS m
JOIN pragma_table_info(m.name) AS p
WHERE m.type = 'table'
  AND m.name NOT LIKE 'sqlite_%'
ORDER BY m.name, p.cid;

-- 3) Verificar se o controle de migrations do Wrangler existe.
SELECT name AS migration_tracking_table
FROM sqlite_schema
WHERE type = 'table' AND name = 'd1_migrations';

-- 4) Historico aplicado. Executar SOMENTE se a consulta 3 retornar d1_migrations:
-- SELECT id, applied_at FROM d1_migrations ORDER BY id;

-- 5) Contagens de registros, sem expor dados pessoais ou comerciais.
-- Executar cada SELECT somente depois de confirmar que a tabela existe:
-- SELECT 'orders' AS table_name, COUNT(*) AS row_count FROM orders;
-- SELECT 'payments' AS table_name, COUNT(*) AS row_count FROM payments;
-- SELECT 'products' AS table_name, COUNT(*) AS row_count FROM products;
-- SELECT 'product_variants' AS table_name, COUNT(*) AS row_count FROM product_variants;
-- SELECT 'customers' AS table_name, COUNT(*) AS row_count FROM customers;
-- SELECT 'shipments' AS table_name, COUNT(*) AS row_count FROM shipments;
