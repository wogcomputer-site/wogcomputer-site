# Reconciliação do histórico D1 — WOG COMPUTER V5.2.3

**Ambiente:** homologação  
**Banco:** `wogcomputer-v5-homologacao`  
**Database ID:** `363c0948-8132-4b75-922c-ae8cd9980610`  
**Branch de manutenção:** `wog-5.2.3-homologacao`

## Histórico remoto confirmado em 13/12/2026

A consulta executada no Cloudflare D1 Studio retornou dez registros, conforme captura enviada em 14/12/2026. A coluna `id` é a sequência interna de aplicação do Wrangler; o prefixo numérico dentro de `name` é parte do nome do arquivo. São identificadores diferentes e não devem ser confundidos.

| ID remoto | Nome exato registrado | Interpretação |
|---:|---|---|
| 1 | `0001_v5_core.sql` | Estrutura principal |
| 2 | `0002_stock_availability.sql` | Disponibilidade de estoque |
| 3 | `0003_payment_method_boleto.sql` | Boleto |
| 4 | `0004_payment_settings_debit_card.sql` | Configuração de débito |
| 5 | `0005_fix_payment_methods.sql` | Registro legado |
| 6 | `0006_shipping_label_workflow.sql` | Fluxo de etiquetas |
| 7 | `0005_melhor_envio_oauth_shipments.sql` | OAuth e remessas Melhor Envio |
| 8 | `0007_repair_shipment_label_fields.sql` | Reparo legado de campos de remessa |
| 9 | `0008_business_management_v5_2.sql` | Gestão empresarial V5.2 |\n| 10 | `0009_recipient_fiscal_data.sql` | Dados fiscais criptografados do destinatário |

### Atenção aos prefixos repetidos

O histórico remoto contém **dois nomes diferentes iniciados por `0005_`**, registrados nos IDs internos 5 e 7. Isso não significa que o banco tenha aplicado a mesma migration duas vezes: são arquivos diferentes, com nomes diferentes e aplicações em momentos distintos. A sequência interna de IDs também não precisa coincidir com os prefixos dos arquivos.

O repositório mantém o arquivo ativo `0005_melhor_envio_oauth_shipments.sql`. O registro remoto `0005_fix_payment_methods.sql` é legado e seu arquivo original não está presente no diretório ativo desta branch. O registro remoto `0007_repair_shipment_label_fields.sql` também é legado e não deve ser recriado com SQL presumido.

**Não renomear, apagar, reordenar ou editar registros da tabela remota `d1_migrations`.** Não criar migration vazia para imitar os arquivos legados. Não reutilizar prefixos antigos para novas migrations.

## Migration 0008

Arquivo ativo: `database/migrations-v5/0008_business_management_v5_2.sql`.

O registro remoto confirmado é o ID 9, com o nome exato `0008_business_management_v5_2.sql`. Não reaplicar essa migration.

## Migration 0009 — dados fiscais do destinatário

Arquivo ativo na branch V5.2.3: `database/migrations-v5/0009_recipient_fiscal_data.sql`.

O arquivo adiciona à tabela `orders`:
- `recipient_document_enc TEXT`: documento do destinatário criptografado;
- `recipient_document_type TEXT`: tipo do documento (`cpf` ou `cnpj`).

O código usa esses campos no checkout, na ficha administrativa do pedido e na preparação da etiqueta. O valor em claro do CPF/CNPJ não deve ser persistido em D1 nem incluído em logs.

### Divergência encontrada durante a homologação

Em 13/12/2026, os dois campos foram adicionados manualmente pelo D1 Studio com dois comandos `ALTER TABLE`. A captura posterior confirmou que ambos aparecem em `PRAGMA table_info(orders)`. A captura posterior do histórico `d1_migrations` mostrou o registro 10 com o nome `0009_recipient_fiscal_data.sql`, aplicado em 13/12/2026. Portanto, **a migration 0009 está registrada e não deve ser reaplicada**.

Não remover as colunas e não executar novamente a migration 0009. A estrutura e o histórico estão reconciliados conforme a captura.

### Reconciliação segura

1. Fazer uma consulta somente leitura para verificar se os campos manuais já contêm dados:

```sql
SELECT
  COUNT(*) AS total_orders,
  SUM(CASE WHEN recipient_document_enc IS NOT NULL AND recipient_document_enc <> '' THEN 1 ELSE 0 END) AS documents_filled,
  SUM(CASE WHEN recipient_document_type IS NOT NULL AND recipient_document_type <> '' THEN 1 ELSE 0 END) AS types_filled
FROM orders;
```

2. Se ambos os contadores `documents_filled` e `types_filled` forem zero, remover somente as duas colunas recém-criadas manualmente e sem dados:

```sql
ALTER TABLE orders DROP COLUMN recipient_document_enc;
ALTER TABLE orders DROP COLUMN recipient_document_type;
```

3. Conferir com `PRAGMA table_info(orders);` que as duas colunas não aparecem mais.

4. Aplicar a migration versionada 0009 **somente no D1 de homologação**, pelo Wrangler com a configuração desta branch:

```bash
npx wrangler d1 migrations apply wogcomputer-v5-homologacao --remote --config wrangler.toml
```

5. Conferir novamente `PRAGMA table_info(orders);` e `SELECT id, name, applied_at FROM d1_migrations ORDER BY id;`. O resultado esperado é que as duas colunas existam e que o novo registro `0009_recipient_fiscal_data.sql` apareça após o registro 0008.

**Se qualquer contador for maior que zero, NÃO remover as colunas.** Interromper a reconciliação e preservar os dados; será necessário um plano de migração que copie os valores antes de registrar a versão.

## Regra permanente para próximas versões

- O maior prefixo ativo desta linha é 0009; a próxima migration deve ser 0010 ou superior.
- Nunca escolher o próximo número com base apenas no maior `id` remoto.
- Antes de criar migration, comparar o diretório versionado com `d1_migrations` remoto e conferir o schema real.
- Não reutilizar nomes históricos ausentes do repositório.
- O validador local deve executar todas as migrations ativas em ordem e conferir as colunas exigidas pelo código.
- O histórico remoto é append-only: não editar manualmente `d1_migrations`.

## Proteção de ambientes

- Esta documentação e os procedimentos acima são exclusivos do D1 de homologação identificado neste arquivo.
- Não executar DROP, ALTER ou migrations em Production.
- Não alterar Secrets, bindings ou dados financeiros de Production.
- Não usar etiqueta Sandbox para postagem real.


## Migration 0010 — regras flexíveis de frete local (V5.2.4)

Arquivo: `database/migrations-v5/0010_flexible_freight_rules.sql`.

A migration é aditiva e foi criada na branch de homologação. Ela acrescenta à tabela `freight_rate_tables`:
- `calculation_method`: modelo de cálculo (fixo, por distância, por peso, base + distância, base + peso, base + distância + peso ou por região);
- `fixed_price_cents`: tarifa fixa em centavos;
- `configured_distance_km`: distância configurada pelo administrador para a região/faixa;
- `carrier_id`: vínculo opcional com uma transportadora cadastrada;
- `service_label`: nome exibido no checkout;
- `checkout_enabled`: ativação explícita no checkout, com padrão 0.

Também acrescenta `orders.freight_quote_id` para vincular a cotação escolhida ao pedido.

**Segurança:** as regras existentes permanecem desativadas para checkout até revisão e ativação explícita. A distância não deve ser aceita do navegador como dado confiável. O backend deverá buscar a regra no D1, validar região e calcular o valor novamente no checkout.

**Status:** arquivo criado e incluído no validador isolado; ainda não aplicado ao D1 remoto de homologação nem ao D1 de produção. A próxima etapa é implementar e testar as rotas de cotação local e a interface administrativa antes de aplicar a migration no Preview.
