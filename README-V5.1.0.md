# WOG COMPUTER V5.1.0 — Homologação

## Base e destino
- Base: `wog-v5.0.0-homologacao`
- Branch de trabalho: `wog-5.1.0-homologacao`
- Ambiente: Cloudflare Pages Preview
- D1: `wogcomputer-v5-homologacao` (preservar o banco existente)

## Objetivo
Evoluir a loja e o painel administrativo sem reconstruir funcionalidades existentes e sem alterar o site institucional ou o ambiente Production.

## Regras obrigatórias
1. Não excluir a branch V5.0.0; mantê-la como referência e recuperação.
2. Não criar, apagar ou substituir o banco D1 de homologação.
3. Não reaplicar migrations ou seeds já executados.
4. Não incluir `.env`, `.dev.vars`, tokens, senhas ou chaves no Git.
5. Estoque físico só é baixado após confirmação do pagamento pelo Mercado Pago.
6. Adicionar produto ao carrinho não altera `stock_quantity` nem cria reserva.
7. A reserva atual começa no checkout e expira em 30 minutos, processada quando checkout/webhook recebe requisição. O prazo comercial futuro de reserva em carrinho (24h ou 48h) precisa de decisão antes de implementação.
8. Toda mudança deve ser validada no Preview antes de produção.

## Arquivos importantes
- `RELATORIO-AUDITORIA-V5.1.0.md`
- `MATRIZ-VARIAVEIS-V5.1.0.md`
- `functions/api/[[path]].js`
- `admin/index.html`
- `loja/index.html`
- `loja/checkout/index.html`
- `database/migrations-v5/`
- `database/seeds/`
- `wrangler.toml`

## Validação local
Execute na raiz:
```bash
bash scripts/validate-v5.sh
```

A validação usa SQLite isolado e não altera o D1 remoto.

## Segurança
Preencher secrets diretamente no Cloudflare Preview. Nunca commitar valores reais. Não alterar Production.


## Regra comercial do carrinho (revisão V5.1.0)

- O carrinho do navegador permanece salvo por até 24 horas após a última alteração.
- Adicionar ou manter um item no carrinho não reserva, bloqueia nem baixa estoque.
- A disponibilidade e o preço são conferidos novamente no servidor ao iniciar a finalização.
- A reserva técnica de estoque ocorre somente na criação do pedido de checkout, para evitar duas finalizações concorrentes da última unidade.
- A baixa definitiva ocorre somente após confirmação de pagamento; se outro cliente concluir primeiro, o checkout posterior recebe conflito de estoque e não prossegue.
- Pedidos pendentes sem conclusão liberam a reserva técnica após 30 minutos. A rotina é acionada no checkout, no webhook e nas consultas públicas de catálogo/detalhe. Esse prazo não é o prazo de permanência do carrinho.


## Atualização Melhor Envio e painel de produtos

Consulte `IMPLEMENTACAO-MELHOR-ENVIO-V5.1.0.md` para a preparação OAuth2 Sandbox, Secrets, callback, migration 0005 e limites da homologação. A cotação existente foi preservada; compra e ciclo de etiquetas permanecem sujeitos aos testes e dados fiscais/logísticos descritos no runbook.


## Relatório da atualização incremental de 02/12/2026

Consulte `RELATORIO-ENTREGA-INCREMENTAL-V5.1.0-2026-12-02.md` para arquivos alterados, testes locais e pendências de homologação. Nenhuma implantação remota foi realizada por esta entrega.


## Melhor Envio — etiquetas e rastreamento
Consulte `MELHOR-ENVIO-ETIQUETAS-V5.1.0.md`. Aplicar a migration `0006_shipping_label_workflow.sql` somente no D1 de homologação.


### Pedido aprovado anterior à migration de etiquetas
O painel Envios possui recuperação controlada do serviço de frete para pedidos antigos com `shipping_service_id` nulo. A gravação ocorre somente quando uma única cotação Sandbox coincide exatamente com o valor de frete já pago; em qualquer ambiguidade, nada é alterado. Consulte `MELHOR-ENVIO-ETIQUETAS-V5.1.0.md`.


## Evolução da Central de Gestão — pesquisa e fichas detalhadas

A atualização de pesquisa, filtros, fichas detalhadas e indicadores gerenciais está documentada em `RELATORIO-EVOLUCAO-GESTAO-V5.1.0.md`.

- Visão gerencial com vendas pagas, ticket médio, pedidos pendentes, expedição, transporte e estoque crítico.
- Pesquisa operacional executada no D1 para pedidos, clientes, pagamentos, envios e estoque.
- Fichas completas com dados associados e históricos disponíveis.
- Pesquisa nas listas de produtos e categorias.
- Nenhuma migration ou alteração no banco remoto nesta etapa.
- Homologação obrigatória no Cloudflare Pages Preview antes de Production.
