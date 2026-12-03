# Melhor Envio — fluxo de etiquetas WOG COMPUTER V5.1.0

## O que foi implementado
- Seleção de pedidos pagos com frete Melhor Envio e ainda sem etiqueta.
- Inserção do envio no carrinho do Melhor Envio Sandbox (`POST /api/v2/me/cart`).
- Compra do frete (`POST /api/v2/me/shipment/checkout`).
- Geração (`POST /api/v2/me/shipment/generate`).
- Solicitação de impressão privada (`POST /api/v2/me/shipment/print`).
- Consulta de rastreamento (`POST /api/v2/me/shipment/tracking`) e atualização do pedido/D1.
- Webhook público com validação HMAC-SHA256 (`X-ME-Signature`) para atualizar o D1 automaticamente a cada evento de ciclo de vida da etiqueta.
- Auditoria administrativa das operações.

## Variáveis adicionais no Cloudflare Pages — Preview
Além dos Secrets OAuth já documentados em `MATRIZ-VARIAVEIS-V5.1.0.md`, configurar os dados do remetente: `MELHORENVIO_FROM_NAME`, `MELHORENVIO_FROM_EMAIL`, `MELHORENVIO_FROM_PHONE`, `MELHORENVIO_FROM_CNPJ`, `MELHORENVIO_FROM_STATE_REGISTER`, `MELHORENVIO_FROM_ADDRESS`, `MELHORENVIO_FROM_NUMBER`, `MELHORENVIO_FROM_DISTRICT`, `MELHORENVIO_FROM_CITY`, `MELHORENVIO_FROM_POSTAL_CODE`, `MELHORENVIO_FROM_STATE_ABBR`.

Os campos `MELHORENVIO_FROM_CNPJ`, `MELHORENVIO_FROM_PHONE` e endereço devem ser configurados no Preview; não inserir credenciais ou dados secretos no Git.

## Dados obrigatórios por pedido
- Pedido com pagamento aprovado e frete Melhor Envio.
- Serviço ID correspondente à cotação feita no checkout.
- CPF/CNPJ do destinatário.
- Chave de acesso NF-e com 44 dígitos (venda comercial).
- Dimensões e peso reais do pacote.
- Remetente completo e inscrição estadual.

A integração não inventa documentos fiscais nem dimensões. A etiqueta só é inserida no carrinho depois da validação dos dados. O botão **Comprar** efetua o checkout no saldo da carteira Sandbox; confirme que está usando a conta Sandbox antes de executar. A impressão privada pode exigir autenticação na conta Melhor Envio que autorizou o aplicativo.

## Webhook de atualização automática
Cadastrar no aplicativo Melhor Envio Sandbox o endpoint público `https://<DOMINIO-PREVIEW-DA-BRANCH>/api/melhor-envio/webhook`. A assinatura é validada com HMAC-SHA256 usando o `MELHORENVIO_CLIENT_SECRET` do aplicativo. O webhook atualiza status do envio e do pedido, código/link de rastreio e grava eventos idempotentes. O Melhor Envio só envia eventos de etiquetas criadas pelo mesmo aplicativo em que o webhook está cadastrado.

## Aplicar migration
Executar `database/migrations-v5/0006_shipping_label_workflow.sql` exclusivamente no D1 `wogcomputer-v5-homologacao`, depois de confirmar que a migration 0005 foi aplicada. Não executar em produção.

## Limites do ambiente
O código permanece travado no host `sandbox.melhorenvio.com.br`. A homologação real depende de OAuth autorizado, Secrets/Variables configurados, pedido pago de teste, dados fiscais válidos e saldo de teste suficiente. Este pacote não afirma que uma etiqueta foi efetivamente comprada/gerada sem executar essas operações no Sandbox.


## Recuperação de pedido aprovado anterior à migration 0006

Pedidos pagos criados antes da inclusão de `orders.shipping_service_id` podem apresentar esse campo como `NULL`, mesmo que o checkout tenha calculado e cobrado o frete. Isso não autoriza escolher manualmente uma transportadora ou serviço sem evidência.

O painel oferece a ação **Recuperar serviço da compra aprovada**. O backend recalcula a cotação Sandbox com os itens, dimensões, peso, CEPs e valores registrados no pedido. A recuperação automática só grava `shipping_service_id` quando existe exatamente uma opção cuja tarifa coincide, em centavos, com `orders.shipping_cents`. Se não houver correspondência única, a operação não altera o pedido e devolve as opções para análise.

A recuperação:
- exige pedido com pagamento aprovado e `shipping_method='melhor_envio'`;
- exige autorização OAuth Sandbox e dados logísticos dos itens;
- não altera valor do frete, total, status, pagamento, estoque ou itens;
- grava somente `orders.shipping_service_id` e um registro de auditoria;
- não inventa nem escolhe serviço quando a tarifa atual diverge ou há mais de uma correspondência.

A ação é compatível com o pedido de homologação antigo que ficou sem o serviço gravado. Para novas compras, o checkout V5.1.0 já persiste o identificador do serviço selecionado.
