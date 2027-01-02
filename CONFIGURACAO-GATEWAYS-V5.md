# WOG COMPUTER — Gateways e variáveis de ambiente (histórico V5.0–V5.2.5)

**Escopo:** referência histórica de gateways e variáveis. Para status atual e secrets da V5.2.5, consulte também `DOCUMENTACAO-MESTRE-V5.2.5.md`. As tabelas antigas abaixo não autorizam alteração de Production.
**Não usar estas instruções para alterar Production.**

## 1. Variáveis realmente lidas pelo backend V5

A lista abaixo foi conferida por busca estática em `functions/api/[[path]].js`.

| Nome | Tipo no Cloudflare | Obrigatória | Uso |
|---|---|---:|---|
| `ADMIN_BOOTSTRAP_TOKEN` | Secret | Temporariamente | Autoriza criar o primeiro Superadministrador; remover depois do bootstrap |
| `CLOUDINARY_CLOUD_NAME` | Secret | Para upload | Identificador da conta Cloudinary (não é e-mail) |
| `CLOUDINARY_API_KEY` | Secret | Para upload | Chave da API Cloudinary |
| `CLOUDINARY_API_SECRET` | Secret | Para upload | Segredo da API Cloudinary |
| `CLOUDINARY_FOLDER_PREFIX` | Texto | Para upload | Prefixo de isolamento; Preview deve usar `HOMOLOGACAO` |
| `MP_ACCESS_TOKEN` | Secret | Para checkout | Access Token de TESTE da aplicação Mercado Pago |
| `MP_WEBHOOK_SECRET` | Secret | Para webhook | Assinatura secreta gerada na configuração de Webhooks de TESTE |
| `MP_PIX_SANDBOX_TEST_ENABLED` | Texto booleano | Somente Preview | Opt-in explícito para liberar o diagnóstico oficial de PIX Sandbox; manter ausente/desativado fora da homologação |
| `MELHORENVIO_TOKEN` | Secret | Para cotação | Token OAuth da conta Melhor Envio em homologação |
| `MELHORENVIO_FROM_POSTAL_CODE` | Texto | Para cotação | CEP real de origem, somente 8 dígitos |
| `MELHORENVIO_API_URL` | Texto | Para cotação Preview | Endpoint HTTPS sandbox do Melhor Envio; o backend rejeita endpoint de produção nesta branch |

`DB` não é secret: é o binding D1 configurado no `wrangler.toml`/Cloudflare Pages.

### Variáveis antigas sem referência no backend V5

A auditoria do projeto não encontrou leituras de:
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`
- `MASTER_EMAIL`
- `MASTER_PASSWORD`
- `SESSION_SECRET`

Essas variáveis pertencem ao modelo antigo/legado e não são usadas pela autenticação V5. Na configuração **Preview**, podem ser removidas depois de confirmar que o deploy ativo corresponde a esta revisão. Não apagar nem alterar nada em Production.

`SESSION_SECRET` não é necessário no V5: a sessão usa token aleatório, hash persistido em `admin_sessions` e revogação no D1. A senha do administrador é armazenada como hash PBKDF2-SHA-256, não como secret de ambiente.

### Variáveis que NÃO devem ser criadas para este fluxo

- `MP_PUBLIC_KEY`: não é usada pelo Checkout Pro via Orders API com redirecionamento; o frontend recebe apenas a `checkout_url`.
- `MP_ENVIRONMENT`: não é lida pelo código. A separação Teste/Produção é feita pelos ambientes Preview/Production do Cloudflare e pelas credenciais distintas.
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `MASTER_EMAIL` / `MASTER_PASSWORD` / `SESSION_SECRET`: não são usadas pelo backend V5.

Não criar variáveis apenas por convenção. Os nomes precisam corresponder exatamente a `env.NOME` no código.

## 2. Cadastro recomendado no Cloudflare — somente Preview

Em Workers & Pages → `wogcomputer-site` → Configurações → Variáveis e segredos, selecione **Versão prévia**.

Cadastrar como Secrets:
1. `ADMIN_BOOTSTRAP_TOKEN` (temporário)
2. `CLOUDINARY_CLOUD_NAME`
3. `CLOUDINARY_API_KEY`
4. `CLOUDINARY_API_SECRET`
5. `MP_ACCESS_TOKEN`
6. `MP_WEBHOOK_SECRET` (somente depois de gerar no Mercado Pago)
7. `MP_PIX_SANDBOX_TEST_ENABLED` = `true` (texto, somente durante o teste oficial de PIX no Preview; remover/desativar após homologar)
8. `MELHORENVIO_TOKEN`

Cadastrar como texto:
8. `CLOUDINARY_FOLDER_PREFIX` = `HOMOLOGACAO`
9. `MELHORENVIO_FROM_POSTAL_CODE` = CEP real com 8 dígitos
10. `MELHORENVIO_API_URL` = `https://sandbox.melhorenvio.com.br/api/v2/me/shipment/calculate`

Não cadastrar valores fictícios. Use os dados reais das respectivas contas. Cloudinary Cloud Name, API Key e API Secret devem pertencer à mesma conta.

Depois de criar o primeiro Superadministrador, confirmar login em `/admin/` e remover `ADMIN_BOOTSTRAP_TOKEN` do Preview. Não remover antes.

## 3. Mercado Pago — Checkout Pro via Orders API

A aplicação da WOG foi criada como **Checkout Pro** e com **API de Orders**. O backend desta revisão usa:
- `POST https://api.mercadopago.com/v1/orders`
- `processing_mode: "manual"` (modo exigido para Checkout Pro via Orders)
- `capture_mode: "automatic_async"`
- header `X-Idempotency-Key` com UUID estável e único por tentativa de checkout
- `checkout_url` retornada pela API para redirecionar o comprador
- `GET /v1/orders/{id}` para confirmar o status real ao receber webhook

O backend não usa mais `POST /checkout/preferences` nem `init_point`.

### Teste oficial de PIX no Sandbox (somente Preview)

A documentação do Mercado Pago exige uma requisição de teste específica: `payer.first_name="APRO"`, `payer.email="test_payer@example.com"`, `total_amount="50.00"` e `payment_method.id="pix"` com `type="bank_transfer"`. O QR Code desse teste não deve ser confundido com uma compra real do catálogo. O endpoint `POST /api/admin/payments/mercadopago/pix-sandbox-test` é restrito ao hostname Preview, ao Superadministrador e ao opt-in `MP_PIX_SANDBOX_TEST_ENABLED=true`. O resultado mostra a Order e os dados do QR Code sem alterar pedidos comerciais, produtos, preços ou estoque. Desative/remova o opt-in após a validação.

### Webhook de homologação

Depois que o Preview estiver publicado com este código:
1. Copiar a URL exata do deployment Preview ativo.
2. No Mercado Pago Developers, abrir a aplicação WOG COMPUTER.
3. Manter **Teste** selecionado.
4. Abrir Configuração de Webhooks.
5. Informar `https://URL-EXATA-DO-PREVIEW/api/payments/mercadopago/webhook`.
6. Selecionar o evento **Order (Mercado Pago)** (não configurar apenas o evento legado de pagamento).
7. Salvar e copiar a assinatura secreta gerada para `MP_WEBHOOK_SECRET` no ambiente Preview.
8. Simular uma notificação de Order e conferir HTTP 200 nos detalhes do Mercado Pago e nos logs Cloudflare.

A assinatura HMAC é validada pelo backend antes de consultar `GET /v1/orders/{id}`. O evento remoto nunca é aceito como prova suficiente de pagamento sem consulta server-to-server.

### Status tratados

- `processed` + `accredited`: confirma pagamento e baixa estoque reservado uma única vez.
- `created`, `processing`, `action_required`: mantém pedido pendente e reserva ativa.
- `failed` ou `canceled`: marca falha/cancelamento e libera reserva uma única vez.
- `refunded`: marca reembolso; não reintegra estoque automaticamente, pois a devolução física precisa ser inspecionada.
- `processed` + `partially_refunded`: mantém pedido pago e registra o estado de reembolso parcial no pagamento.

**Importante:** o checkout aceita Pix, crédito, débito e boleto como seleção de modalidade, mas a disponibilidade real de cada modalidade depende da conta, do produto habilitado e das regras do Mercado Pago. Cada modalidade precisa ser testada em sandbox. A API Orders/Checkout Pro retorna um checkout hospedado; a página da loja não coleta nem armazena dados de cartão.

## 4. Cloudinary

O backend cria assinatura de upload para o preset `wog_produtos_signed` e retorna ao painel somente os dados públicos necessários ao upload assinado. O segredo da API permanece no backend. A variável `CLOUDINARY_FOLDER_PREFIX=HOMOLOGACAO` garante que os uploads deste ambiente fiquem em `HOMOLOGACAO/PRODUTOS/...`, separados dos arquivos de produção.

Antes de testar:
- confirmar o Cloud Name da conta WOG;
- confirmar que API Key e API Secret são da mesma conta;
- confirmar que o upload preset `wog_produtos_signed` existe e está compatível com upload assinado;
- testar upload de uma imagem de produto no Preview.

## 5. Melhor Envio

Para cotação, preencher:
- `MELHORENVIO_TOKEN`: token de homologação autorizado;
- `MELHORENVIO_FROM_POSTAL_CODE`: CEP real de expedição, 8 dígitos;
- `MELHORENVIO_API_URL`: opcional, quando for necessário apontar para endpoint de sandbox.

O backend exige peso e dimensões reais por variante. O catálogo importado não recebe peso/dimensões fictícios; por isso, produtos sem ficha logística completa não terão cotação.

A contratação de etiquetas, postagem e rastreamento não está completa nesta entrega.

## 6. Segurança e rotação

- Nunca colocar tokens, senhas ou arquivos `.dev.vars` no Git.
- Não enviar valores secretos em capturas ou mensagens.
- Se um segredo aparecer em print, histórico público ou commit, revogar e gerar outro no provedor.
- Não copiar credenciais Preview para Production.
- Não alterar o D1 de produção.
- Não executar novamente seeds/migrations já aplicados no D1 Preview.

## 7. Referências oficiais

- Criar order Checkout Pro: https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/create-order
- Notificações de Order: https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/notifications
- Status de Order: https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/payment-management/status/order-status
- Referência `POST /v1/orders`: https://www.mercadopago.com.br/developers/pt/reference/online-payments/checkout-pro/create-order/post


## 5. V5.2.5 — Área do Cliente e CRM Omnichannel

A V5.2.5 acrescenta variáveis de e-mail, verificação de contatos e WhatsApp Cloud API. Os nomes abaixo devem ser conferidos contra as referências efetivas em `functions/api/[[path]].js` antes de cadastrar; a tabela não substitui a inspeção do código.

| Variável | Tipo | Ambiente | Finalidade |
|---|---|---|---|
| `RESEND_API_KEY` | Secret | Preview | Envio de e-mails de conta, verificação e recuperação |
| `WOG_EMAIL_FROM` | Texto | Preview | Remetente validado no Resend |
| `WHATSAPP_ACCESS_TOKEN` | Secret | Preview | Token da Cloud API |
| `WHATSAPP_PHONE_NUMBER_ID` | Texto | Preview | Identificador do número integrado |
| `WHATSAPP_AUTH_TEMPLATE` | Texto | Preview, se utilizado | Nome do modelo aprovado |
| `WHATSAPP_TEMPLATE_LANGUAGE` | Texto opcional | Preview | Idioma do modelo, normalmente `pt_BR` |
| `WHATSAPP_GRAPH_VERSION` | Texto opcional | Preview | Versão Graph API adotada |
| `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | Secret | Preview | Verificação GET do webhook |
| `META_APP_SECRET` | Secret | Preview | Validação da assinatura de webhook |

**Preservação do número:** a integração oficial atual permanece no número terminado em 9719. O contato comercial público terminado em 0570 não deve ser confundido com o número vinculado à Cloud API. Não desconectar, migrar nem revogar tokens do número atual enquanto estiver funcionando.

Não copiar secrets de Preview para Production automaticamente. Configurar Production somente após homologação, backup, revisão de permissões e autorização expressa. Nunca registrar valores secretos neste arquivo ou no Git.
