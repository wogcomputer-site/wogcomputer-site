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

A loja WOG utiliza **Checkout Pro hospedado** pela Orders API. O backend cria uma order e redireciona o comprador para o `checkout_url`; o comprador escolhe/confirma o meio de pagamento no ambiente Mercado Pago.

**Contrato correto do Checkout Pro:**
- `POST https://api.mercadopago.com/v1/orders`
- `type: "online"`
- `processing_mode: "manual"` (obrigatório para Checkout Pro)
- `capture_mode: "automatic"` (resultado binário após a conclusão do checkout)
- `payer.email` e `items[]` com `title`, `quantity`, `unit_price`
- `config.online` com URLs de retorno e `config.payment_method.not_allowed_types` para restringir opções
- Header `X-Idempotency-Key` único por tentativa
- **Não enviar `transactions.payments` nem `payment_method.type` na criação do Checkout Pro.** Esses campos pertencem ao fluxo de Checkout Transparente/Orders automático e causavam HTTP 400 ao misturar os contratos.

O backend valida que `checkout_url` seja HTTPS e domínio Mercado Pago antes de redirecionar. O pedido e a reserva são persistidos antes da criação da order; o ID retornado pelo Mercado Pago é gravado em `payments.raw_reference`. A confirmação final depende do webhook assinado e da consulta server-to-server da order.

### Diagnóstico Sandbox no Preview

O botão de diagnóstico cria uma order isolada de R$ 50,00 com `processing_mode="manual"`, sem criar transação na requisição inicial e sem alterar pedidos comerciais, produtos ou estoque. O resultado fornece o `checkout_url`. Abrir esse link e usar uma **conta compradora de teste** para verificar Pix e os demais meios habilitados. Não usar conta pessoal real nem concluir pagamentos com credenciais reais.

O endpoint permanece restrito ao hostname Preview, ao Superadministrador e ao opt-in `MP_PIX_SANDBOX_TEST_ENABLED=true`. Apesar do nome histórico da variável/rota, o diagnóstico valida a criação do Checkout Pro hospedado, não a emissão direta de QR Code pelo Checkout Transparente.

### Webhook de homologação

1. Copiar a URL exata do deployment Preview ativo.
2. No Mercado Pago Developers, abrir a aplicação WOG COMPUTER e manter **Teste** selecionado.
3. Em Configuração de Webhooks, informar `https://URL-EXATA-DO-PREVIEW/api/payments/mercadopago/webhook`.
4. Selecionar o evento **Order (Mercado Pago)**.
5. Salvar e configurar a assinatura secreta em `MP_WEBHOOK_SECRET` no ambiente Preview.
6. Simular uma notificação de Order e confirmar HTTP 200 e atualização do pedido.

A assinatura HMAC é validada antes da consulta `GET /v1/orders/{id}`. A notificação não é aceita isoladamente como prova de pagamento.

### Status tratados

- `processed` + `accredited`: confirma pagamento e baixa estoque reservado uma única vez.
- `created`, `processing`, `action_required`: mantém pedido pendente e reserva ativa.
- `failed` ou `canceled`: marca falha/cancelamento e libera reserva uma única vez.
- `refunded`: marca reembolso; não reintegra estoque automaticamente.
- `processed` + `partially_refunded`: mantém pedido pago e registra reembolso parcial.

**Importante:** Pix, crédito, débito e boleto aparecem conforme disponibilidade da conta vendedora, país, configuração do checkout e elegibilidade do comprador. A opção selecionada no checkout WOG restringe os demais tipos quando aplicável; a confirmação do pagamento ocorre pelo webhook e consulta da order.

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
