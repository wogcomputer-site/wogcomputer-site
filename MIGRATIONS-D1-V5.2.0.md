# Reconciliação do histórico D1 — WOG COMPUTER V5.2.0

Banco de homologação: `wogcomputer-v5-homologacao`  
Database ID: `363c0948-8132-4b75-922c-ae8cd9980610`  
Branch de trabalho: `wog-5.2.0-homologacao`

## Histórico remoto anterior à migration empresarial

A consulta anterior à aplicação mostrou oito registros históricos no D1:

| ID remoto | Nome exato registrado | Situação no repositório |
|---:|---|---|
| 1 | `0001_v5_core.sql` | Presente |
| 2 | `0002_stock_availability.sql` | Presente |
| 3 | `0003_payment_method_boleto.sql` | Presente |
| 4 | `0004_payment_settings_debit_card.sql` | Presente |
| 5 | `0005_fix_payment_methods.sql` | Registro remoto legado; arquivo não está no branch atual |
| 6 | `0006_shipping_label_workflow.sql` | Presente |
| 7 | `0005_melhor_envio_oauth_shipments.sql` | Presente |
| 8 | `0007_repair_shipment_label_fields.sql` | Registro remoto legado; arquivo não está no branch atual |

Os nomes exatos dos registros históricos já aplicados são imutáveis. Os arquivos legados ausentes não foram recriados nem substituídos por migrations vazias.

## Migration empresarial V5.2.0

- Arquivo: `database/migrations-v5/0008_business_management_v5_2.sql`.
- Aplicação: 06/12/2026, no banco remoto `wogcomputer-v5-homologacao`.
- Resultado apresentado pelo Wrangler: 1 migration aplicada.
- Execução: 45 comandos em 16,18 segundos.
- Verificação posterior: `No migrations to apply!`.
- O banco remoto está atualizado em relação aos arquivos ativos de migrations apresentados ao Wrangler nesta execução.
- Não reaplicar a migration 0008, não alterar seu nome e não editar manualmente `d1_migrations`.

## Decisão de reconciliação

1. Os nomes exatos dos registros já aplicados no D1 são imutáveis. Renomear um arquivo já aplicado faz o Wrangler interpretar o novo nome como migration pendente.
2. Os prefixos históricos repetidos pertencem a nomes remotos distintos e não devem ser "corrigidos" retroativamente.
3. Os dois arquivos remotos legados ausentes não foram encontrados no histórico acessível do GitHub. Seu SQL original não será inventado.
4. A migration empresarial foi numerada como `0008_business_management_v5_2.sql` para não reutilizar os nomes remotos legados.
5. A partir desta entrega, qualquer nova migration deve receber prefixo único superior ao maior prefixo novo adotado e ser revisada contra o histórico remoto antes da aplicação.

## Comando de conferência (somente leitura)

```bash
npx wrangler d1 migrations list wogcomputer-v5-homologacao --remote --config wrangler.toml
```

O resultado após a aplicação foi `No migrations to apply!`. Usar esse comando para conferência; não usar `migrations apply` novamente sem uma nova migration revisada e aprovada.

## Limites de segurança

- A execução registrada foi direcionada ao D1 `wogcomputer-v5-homologacao`.
- Não executar migrations em Production.
- Não alterar manualmente a tabela `d1_migrations`.
- A aplicação bem-sucedida confirma a execução SQL, não a homologação funcional de cada rota ou tela.
