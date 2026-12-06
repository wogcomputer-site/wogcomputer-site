# Reconciliação do histórico D1 — WOG COMPUTER V5.2.0

Banco de homologação: `wogcomputer-v5-homologacao`  
Database ID: `363c0948-8132-4b75-922c-ae8cd9980610`  
Branch de trabalho: `wog-5.2.0-homologacao`

## Evidência do histórico remoto

Consulta executada no D1 Studio em 05/12/2026:

| ID remoto | Nome exato registrado | Situação no repositório atual |
|---:|---|---|
| 1 | `0001_v5_core.sql` | Presente |
| 2 | `0002_stock_availability.sql` | Presente |
| 3 | `0003_payment_method_boleto.sql` | Presente |
| 4 | `0004_payment_settings_debit_card.sql` | Presente |
| 5 | `0005_fix_payment_methods.sql` | Registro remoto legado; arquivo não está no branch atual |
| 6 | `0006_shipping_label_workflow.sql` | Presente |
| 7 | `0005_melhor_envio_oauth_shipments.sql` | Presente |
| 8 | `0007_repair_shipment_label_fields.sql` | Registro remoto legado; arquivo não está no branch atual |

## Decisão de reconciliação

1. Os nomes exatos dos registros já aplicados no D1 são imutáveis nesta manutenção. Renomear um arquivo já aplicado para outro nome faz o Wrangler interpretar o novo nome como migration pendente, com risco de repetir `ALTER TABLE` e falhar ou modificar o schema indevidamente.
2. Os dois prefixos `0005` e os dois prefixos históricos `0007` são registros remotos distintos, aplicados em momentos diferentes. Não são arquivos duplicados com o mesmo nome: são identificadores históricos diferentes.
3. Os dois arquivos remotos ausentes não foram encontrados no histórico de arquivos/branches acessível do GitHub. Seu SQL original não será inventado nem substituído por migrations vazias.
4. A migration empresarial V5.2.0, que ainda não consta no histórico remoto, foi renumerada de `0007_business_management_v5_2.sql` para `0008_business_management_v5_2.sql`.
5. A partir desta entrega, a próxima migration nova usa o prefixo `0008`; não criar novos arquivos com prefixos `0005`, `0006` ou `0007`.

## Situação após a correção

- Histórico remoto observado: 8 registros.
- Migration empresarial V5.2.0: `0008_business_management_v5_2.sql`, ainda pendente de aplicação.
- Nenhuma migration foi aplicada por esta correção.
- Nenhum SQL foi executado no D1 nesta etapa.
- Nenhuma linha de `d1_migrations` foi inserida, removida ou alterada.
- O banco de homologação, o catálogo, os pedidos e os pagamentos foram preservados.

## Procedimento autorizado para a próxima etapa

Antes de aplicar a migration 0008, confirmar que o Preview da branch está publicado e que a branch ativa continua sendo `wog-5.2.0-homologacao`. Aplicar exclusivamente a migration 0008 no banco de homologação, sem executar migrations antigas e sem usar `--local` como substituto da homologação remota.

Comando previsto, a ser executado somente após autorização e validação final:

```bash
npx wrangler d1 migrations apply wogcomputer-v5-homologacao --remote --config wrangler.toml
```

Não aplicar no banco de produção. Não alterar manualmente a tabela `d1_migrations`.
