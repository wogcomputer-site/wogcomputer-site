# Histórico de migrations D1 — WOG COMPUTER

**Regra permanente:** migrations existentes são históricas e append-only. Nunca renumerar, renomear, reordenar, excluir, recriar ou editar migrations já aplicadas para corrigir prefixos repetidos. Não pedir novamente ao responsável que confirme esta regra.

## Histórico remoto de homologação confirmado

Banco: `wogcomputer-v5-homologacao`  
Database ID: `363c0948-8132-4b75-922c-ae8cd9980610`

A consulta no D1 Studio confirmou dez registros. O campo `id` é a sequência interna de aplicação do Wrangler; o prefixo no nome do arquivo é parte do nome do arquivo. São identificadores diferentes.

| ID interno D1 | Nome exato registrado | Observação |
|---:|---|---|
| 1 | `0001_v5_core.sql` | Estrutura principal |
| 2 | `0002_stock_availability.sql` | Disponibilidade de estoque |
| 3 | `0003_payment_method_boleto.sql` | Boleto |
| 4 | `0004_payment_settings_debit_card.sql` | Configuração de débito |
| 5 | `0005_fix_payment_methods.sql` | Registro legado; arquivo não está na pasta ativa |
| 6 | `0006_shipping_label_workflow.sql` | Fluxo de etiquetas |
| 7 | `0005_melhor_envio_oauth_shipments.sql` | OAuth e remessas Melhor Envio |
| 8 | `0007_repair_shipment_label_fields.sql` | Reparo legado de campos de remessa |
| 9 | `0008_business_management_v5_2.sql` | Gestão empresarial V5.2 |
| 10 | `0009_recipient_fiscal_data.sql` | Dados fiscais criptografados do destinatário |

### Dois arquivos iniciados por 0005 — não corrigir nem renumerar

O histórico contém dois nomes diferentes iniciados por `0005_`, nos IDs internos 5 e 7. São migrations distintas, aplicadas em momentos distintos. Não representam duplicação do mesmo arquivo.

- `0005_fix_payment_methods.sql`: registro legado, sem arquivo ativo correspondente.
- `0005_melhor_envio_oauth_shipments.sql`: arquivo ativo da integração Melhor Envio.

O registro `0007_repair_shipment_label_fields.sql` também é legado e não deve ser recriado com SQL presumido.

**Não renomear, apagar, reordenar, editar ou tentar igualar os IDs internos aos prefixos.** Não criar migration vazia para imitar arquivos legados. Não reaplicar migrations já registradas.

## Migration 0009

Arquivo: `database/migrations-v5/0009_recipient_fiscal_data.sql`.

A migration adiciona `orders.recipient_document_enc` e `orders.recipient_document_type`. O histórico remoto confirmou o registro no ID interno 10. A migration 0009 está registrada na homologação e **não deve ser reaplicada nesse banco**.

Os dados de CPF/CNPJ devem permanecer criptografados no backend. Não persistir o documento em texto puro nem incluí-lo em logs.

## Migration 0010 — regras flexíveis de frete local

Arquivo: `database/migrations-v5/0010_flexible_freight_rules.sql`.

Esta migration é nova e aditiva. Ela acrescenta método de cálculo, preço fixo, distância configurada, vínculo com transportadora, rótulo de serviço, habilitação explícita no checkout, vínculo da cotação ao pedido e expiração da cotação.

- Foi adicionada à branch de implantação `wog-erp-producao-v523`.
- Não foi aplicada ao D1 remoto de homologação nem ao D1 de produção.
- Todas as regras existentes recebem `checkout_enabled=0`; precisam ser revisadas e habilitadas pelo administrador.
- A distância é definida no painel, nunca aceita do navegador como dado confiável.
- A cotação expira em 15 minutos e é recalculada no servidor durante o checkout.
- Só transportadoras cadastradas e ativas podem ser vinculadas a uma regra de modalidade `carrier`.

## Produção

Banco: `wogcomputer-loja-v4`  
Database ID: `291d2142-d900-4b3c-bae3-d7efa25167db`

A auditoria anterior não encontrou a tabela `d1_migrations` em produção. Isso não autoriza criar ou reconstruir o histórico às cegas. Antes de qualquer migration de produção:

1. Fazer backup/exportação verificável do D1.
2. Conferir schema real e dados existentes.
3. Comparar cada coluna/tabela com as migrations que serão aplicadas.
4. Preparar uma sequência de implantação compatível, sem reaplicar alterações já existentes.
5. Não copiar dados fictícios de homologação para produção.

## Escopo da primeira publicação

- Manter as funcionalidades ERP homologadas.
- Desativar no checkout e no painel as operações Melhor Envio e Mercado Envios relacionadas a cotação, compra, geração e impressão de etiquetas.
- Manter as regras locais de frete e transportadoras cadastradas.
- Preservar os arquivos e o histórico das integrações externas para a próxima implantação.
- Não alterar a branch `main` até a candidata ser validada e aprovada.

