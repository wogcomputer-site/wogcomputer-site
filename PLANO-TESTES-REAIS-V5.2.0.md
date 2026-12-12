# Plano de testes reais — WOG COMPUTER V5.2.0

**Ambiente:** Cloudflare Pages Preview + D1 `wogcomputer-v5-homologacao`  
**Branch:** `wog-5.2.0-homologacao`  
**Regra:** nenhum teste deste documento deve usar Production.

## 1. Pré-requisitos do ambiente

### Cloudflare Pages — Preview

Confirmar o binding D1 `DB` para `wogcomputer-v5-homologacao`, database ID `363c0948-8132-4b75-922c-ae8cd9980610`.

Configurar apenas no ambiente Preview:

- Mercado Pago: `MP_ACCESS_TOKEN` de teste e `MP_WEBHOOK_SECRET` de teste.
- Melhor Envio Sandbox: `MELHORENVIO_BASE_URL=https://sandbox.melhorenvio.com.br`, `MELHORENVIO_API_URL=https://sandbox.melhorenvio.com.br/api/v2/me/shipment/calculate`, Client ID, Client Secret, callback exato do Preview e chave AES-GCM de 32 bytes em Base64URL.
- Remetente: `MELHORENVIO_FROM_NAME`, `MELHORENVIO_FROM_EMAIL`, `MELHORENVIO_FROM_PHONE`, `MELHORENVIO_FROM_CNPJ`, `MELHORENVIO_FROM_STATE_REGISTER`, `MELHORENVIO_FROM_ADDRESS`, `MELHORENVIO_FROM_NUMBER`, `MELHORENVIO_FROM_DISTRICT`, `MELHORENVIO_FROM_CITY`, `MELHORENVIO_FROM_POSTAL_CODE` e `MELHORENVIO_FROM_STATE_ABBR`.
- Cloudinary: `CLOUDINARY_FOLDER_PREFIX=HOMOLOGACAO` e credenciais do ambiente de homologação.

**Nunca copiar valores de Secrets para o GitHub, relatórios, capturas de tela ou chat.** Não alterar Secrets, bindings ou variáveis de Production.

### Aplicativos e webhooks

- Autorizar o aplicativo do Melhor Envio no Sandbox usando o callback exibido pelo próprio painel.
- Cadastrar no aplicativo Sandbox o webhook `https://<PREVIEW-ATUAL>/api/melhor-envio/webhook`.
- Configurar o webhook de teste do Mercado Pago para `https://<PREVIEW-ATUAL>/api/payments/mercadopago/webhook`.
- Confirmar que ambos os aplicativos e credenciais pertencem ao ambiente de testes.

### Dados do teste

Usar comprador de teste com endereço completo, CPF/CNPJ de teste válido para o ambiente, NF-e de teste autorizada quando aplicável e produto com peso/dimensões reais da embalagem de teste. Não inventar documento fiscal, CPF/CNPJ, medidas ou serviço de transporte.

## 2. Testes de autenticação e configuração

- [ ] Abrir o Preview e confirmar que o painel administrativo autentica.
- [ ] Confirmar que `GET /api/admin/melhor-envio/status` informa conexão Sandbox ativa e callback correto.
- [ ] Abrir a ficha de um pedido e confirmar que todos os campos do remetente aparecem preenchidos.
- [ ] Confirmar que o CEP de origem tem 8 dígitos e UF, CNPJ, inscrição estadual, telefone e endereço correspondem ao cadastro empresarial.
- [ ] Confirmar que o D1 de Preview é o banco de homologação e não o banco de Production.

**Critério:** nenhum campo obrigatório do remetente pode permanecer vazio. Se a ficha mostrar apenas o CEP de origem, o cadastro logístico do Preview está incompleto e a compra da etiqueta não deve ser iniciada.

## 3. Mercado Pago Sandbox — pedido e estoque

- [ ] Criar uma compra de teste pela loja.
- [ ] Confirmar que o valor é calculado no servidor e que o checkout usa o total do pedido.
- [ ] Concluir o pagamento no ambiente de teste.
- [ ] Confirmar a notificação autenticada do Mercado Pago e a consulta da Order na API oficial.
- [ ] Confirmar pedido `paid`, pagamento aprovado e evento registrado.
- [ ] Confirmar baixa de estoque uma única vez e movimento de inventário vinculado ao pedido.
- [ ] Reenviar/reprocessar o mesmo webhook de teste e confirmar que não ocorre nova baixa de estoque.
- [ ] Confirmar que o pedido e o pagamento permanecem consistentes após atualizar a página.

**Critério:** um pagamento aprovado deve produzir uma única transição financeira e uma única baixa de estoque.

## 4. Melhor Envio Sandbox — cotação e preparação

- [ ] Selecionar pedido pago com `shipping_method='melhor_envio'`.
- [ ] Conferir subtotal, frete e total registrados no pedido.
- [ ] Se `shipping_service_id` estiver vazio por ser um pedido antigo, executar a recuperação de serviço.
- [ ] Confirmar que a recuperação só grava quando existe exatamente uma cotação com o mesmo valor de frete já pago, em centavos.
- [ ] Confirmar que a recuperação não altera total, pagamento, estoque ou itens.
- [ ] Confirmar que a ficha do pedido apresenta destinatário e remetente completos.
- [ ] Conferir peso e dimensões da embalagem física.
- [ ] Inserir documento do destinatário e chave NF-e válidos diretamente no painel administrativo.

**Critério:** não inserir no carrinho com serviço não confirmado, documento ausente, NF-e inválida ou dimensões/peso incorretos.

## 5. Ciclo de etiqueta — compra, geração, impressão

- [ ] Inserir a etiqueta no carrinho Sandbox e guardar o identificador retornado pelo Melhor Envio.
- [ ] Atualizar o painel e confirmar que existe apenas uma remessa para o pedido.
- [ ] Acionar Comprar uma única vez e confirmar a transição atômica para `checkout_processing`.
- [ ] Confirmar a resposta da API e aguardar o evento autenticado `order.released`; o estado local deve ser `purchased`.
- [ ] Tentar duplo clique/requisição concorrente e confirmar que a segunda operação é recusada.
- [ ] Se houver timeout/resultado ambíguo, confirmar estado `checkout_unknown` e ausência de botão para comprar novamente.
- [ ] Solicitar geração somente após compra confirmada.
- [ ] Aguardar o evento `order.generated` e confirmar status `generated`.
- [ ] Solicitar impressão somente após geração confirmada.
- [ ] Confirmar retorno de URL HTTPS privada e abertura do arquivo de etiqueta.

**Critério:** nenhuma etapa posterior pode ser liberada com base em status presumido. Compra e geração não podem ser repetidas automaticamente quando o resultado remoto for desconhecido.

## 6. Rastreamento e webhooks

- [ ] Confirmar recepção e validação HMAC-SHA256 de `X-ME-Signature`.
- [ ] Confirmar registro dos eventos `order.released`, `order.generated`, `order.posted` e `order.delivered` conforme o Sandbox os emitir.
- [ ] Confirmar atualização do status da remessa e do pedido.
- [ ] Confirmar inclusão de código/link de rastreamento quando disponibilizados.
- [ ] Reenviar evento idêntico e confirmar que não duplica o histórico.
- [ ] Enviar eventos em ordem diferente e confirmar que o status não retrocede.
- [ ] Confirmar auditoria administrativa das ações e falhas.

O Sandbox altera automaticamente o ciclo de status em intervalos de teste. Acompanhar a atualização pelo webhook e pela consulta de status; isso não representa uma postagem física.

## 7. Regressão dos módulos V5.2.0

- [ ] Login, sessões, permissões e auditoria.
- [ ] Produtos, categorias, edição e imagens.
- [ ] Estoque, reserva no checkout e baixa após pagamento.
- [ ] CRM: cliente existente reutilizado pelo e-mail, sem duplicidade.
- [ ] Pedidos e fichas detalhadas.
- [ ] Financeiro: lançamentos e conciliação sem duplicar pagamentos do gateway.
- [ ] Fornecedores, transportadoras, parceiros e compras.
- [ ] Site institucional, loja, SEO, GA4 e Cloudinary em pasta de homologação.
- [ ] Conferir que nenhum dado foi escrito no D1 ou Secrets de Production.

## 8. Critério de liberação para produção

A V5.2.0 só pode ser considerada pronta após:

1. CI automatizado aprovado no commit final.
2. Testes funcionais reais concluídos no Cloudflare Preview e D1 de homologação.
3. Compra, geração, impressão e rastreamento comprovados no Melhor Envio Sandbox.
4. Mercado Pago Sandbox, webhooks e estoque comprovados sem duplicidade.
5. Conferência de permissões, auditoria, segurança, dados fiscais e regressão.
6. Revisão final dos Secrets e bindings de Production, sem reutilizar credenciais Sandbox.

O Melhor Envio informa que Sandbox e Production são ambientes separados. Etiquetas geradas no Sandbox não podem ser utilizadas para postagem real. Para produção será necessário cadastrar e autorizar um aplicativo próprio no ambiente oficial, com credenciais e callback próprios.

## 9. Situação inicial desta revisão

- [x] Código e scripts de validação atualizados na branch de homologação.
- [x] GitHub Actions aprovou sintaxe JavaScript, scripts inline, migrations/seeds em SQLite isolado, integridade referencial, estoque e verificações estáticas das integrações.
- [ ] Configuração dos Secrets/Variables do Preview conferida no Cloudflare.
- [ ] Remetente completo conferido na ficha de pedido.
- [ ] Testes reais Mercado Pago Sandbox.
- [ ] Testes reais Melhor Envio Sandbox.
- [ ] Aprovação final para Production.

A aprovação do CI automatizado não substitui os testes reais dos serviços externos.
