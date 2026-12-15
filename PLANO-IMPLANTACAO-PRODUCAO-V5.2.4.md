# Plano de implantação — WOG COMPUTER ERP V5.2.4

## Decisão de implantação

Promover para `main` o ERP desenvolvido e homologado na linha V5.2.3, sem habilitar Melhor Envio ou Mercado Envios nesta primeira publicação. As integrações externas de etiquetas permanecem preservadas na branch `wog-transportadoras-futuro` para homologação posterior.

A `main` de origem contém somente o site institucional 2.3.5. O ERP foi desenvolvido fora dela.

## Referências

- Branch de homologação original: `wog-5.2.3-homologacao`
- Branch preservada de integrações: `wog-transportadoras-futuro`
- Branch candidata: `wog-erp-producao-v523`
- Pull request de preparação: #6 — rascunho, não mesclar antes dos gates abaixo.
- Banco de produção: `wogcomputer-loja-v4`
- Database ID de produção: `291d2142-d900-4b3c-bae3-d7efa25167db`
- Banco de homologação: `wogcomputer-v5-homologacao`
- Database ID de homologação: `363c0948-8132-4b75-922c-ae8cd9980610`

## Escopo incluído na candidata

- Site institucional integrado ao ERP.
- Loja virtual, marketplace, carrinho e checkout.
- Painel administrativo, usuários e permissões.
- Produtos, categorias, estoque e movimentações.
- Clientes e CRM.
- Pedidos, pagamentos e gestão financeira.
- Cadastro de transportadoras e regras de frete local.
- Retirada na loja.
- Cotação local no servidor, com regras habilitadas pelo administrador, distância configurada no D1, peso, valor fixo/mínimo e prefixo de CEP.
- Registro de entrega local e associação a transportadora ativa.

## Integrações fora da primeira publicação

- Melhor Envio: OAuth, cotação externa, compra, geração, impressão, DACE, webhook e rastreamento por integração.
- Mercado Envios: nenhuma integração foi localizada no código da linha V5.2.3 consultada; não adicionar ou habilitar nesta publicação.

As rotas externas de frete/etiqueta são bloqueadas na candidata. Os arquivos de migration e o código de integração são preservados para a linha futura; não apagar histórico.

## Política permanente de migrations

1. Não renumerar, renomear, reordenar, excluir, recriar ou editar migrations históricas.
2. Os dois nomes `0005_fix_payment_methods.sql` e `0005_melhor_envio_oauth_shipments.sql` são registros diferentes no histórico de homologação, com IDs internos D1 diferentes. Não são uma migration duplicada.
3. O ID interno do Wrangler não é o prefixo numérico do arquivo.
4. `0009_recipient_fiscal_data.sql` já está registrado no histórico remoto de homologação. Não reaplicar nessa base.
5. `0010_flexible_freight_rules.sql` é aditiva, está no repositório da candidata e ainda não foi aplicada em nenhum D1 remoto.
6. A migration 0010 deixa as tarifas existentes com `checkout_enabled=0`; o administrador precisa revisar e habilitar regras explicitamente.
7. Não criar `d1_migrations` manualmente nem reconstruir o histórico por suposição.

A reconciliação completa está em `MIGRATIONS-D1-V5.2.0.md`.

## Gates obrigatórios antes do merge

- [ ] Executar `bash scripts/validate-v5.sh` e corrigir qualquer falha.
- [ ] Homologar no D1 de homologação a migration 0010 após backup e conferir as colunas novas.
- [ ] Cadastrar e ativar tarifas locais de teste; verificar que regras antigas não ficam disponíveis automaticamente.
- [ ] Testar retirada, cotação local, expiração da cotação, alteração de tarifa, checkout, pagamento aprovado, reserva/baixa de estoque e criação do registro de entrega.
- [ ] Confirmar que chamadas às rotas Melhor Envio/Mercado Envios são bloqueadas e que não há controles de etiqueta no checkout/painel.
- [ ] Conferir pedidos, pagamentos, CRM, financeiro, estoque e permissões.
- [ ] Fazer backup verificável do D1 de produção.
- [ ] Auditar schema e dados reais do D1 de produção. A auditoria anterior não encontrou `d1_migrations`; não presumir que produção esteja no mesmo nível da homologação.
- [ ] Preparar plano de migrations de produção compatível com o schema real, sem reaplicar alterações já existentes.
- [ ] Alterar a configuração de D1 para produção somente na etapa de publicação aprovada. Atualmente `wrangler.toml` continua apontando para homologação.
- [ ] Confirmar binding D1 do Cloudflare Pages para Production e Preview separadamente.
- [ ] Só então retirar o rascunho da PR, revisar o diff final e mesclar em `main`.

## Proibições durante a preparação

- Não executar migrations no banco de produção.
- Não publicar a candidata enquanto `wrangler.toml` apontar para homologação.
- Não alterar a `main` diretamente.
- Não excluir a branch de preservação das transportadoras.
- Não copiar pedidos, clientes, pagamentos ou produtos fictícios de homologação para produção.
- Não aplicar duas vezes migrations já registradas.
