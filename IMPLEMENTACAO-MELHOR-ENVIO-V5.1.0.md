# WOG COMPUTER V5.1.0 — Implementação Melhor Envio (Sandbox)

## Escopo desta entrega
Esta atualização prepara a autenticação OAuth2 do Melhor Envio Sandbox, a renovação de tokens e a persistência criptografada dos tokens no Cloudflare D1. A cotação existente permanece preservada. Também ajusta a coluna de edição de produtos e o retorno ao topo do painel.

## Callback OAuth fixo
O backend utiliza:

`/api/melhor-envio/oauth/callback`

O valor completo precisa ser idêntico em três locais:
1. Aplicativo cadastrado em Integrações > Área Dev. do Melhor Envio Sandbox.
2. Secret `MELHORENVIO_REDIRECT_URI` no ambiente Preview do Cloudflare Pages.
3. URL calculada pelo backend a partir do domínio de homologação.

Formato:

`https://<DOMINIO-PREVIEW-DA-BRANCH>/api/melhor-envio/oauth/callback`

Não use `https://wogcomputer.com.br` para o callback da homologação, salvo se esse domínio estiver realmente direcionando para o deployment Preview (não é o caso do domínio público de produção).

## Secrets necessários — somente Preview / homologação

| Secret | Valor |
|---|---|
| `MELHORENVIO_BASE_URL` | `https://sandbox.melhorenvio.com.br` |
| `MELHORENVIO_CLIENT_ID` | Client ID gerado ao cadastrar o aplicativo Sandbox |
| `MELHORENVIO_CLIENT_SECRET` | Secret gerado ao cadastrar o aplicativo Sandbox |
| `MELHORENVIO_REDIRECT_URI` | Callback completo do domínio Preview |
| `MELHORENVIO_TOKEN_ENCRYPTION_KEY` | Chave aleatória de 32 bytes em Base64 |
| `MELHORENVIO_API_URL` | `https://sandbox.melhorenvio.com.br/api/v2/me/shipment/calculate` |
| `MELHORENVIO_FROM_POSTAL_CODE` | CEP de origem da WOG COMPUTER, somente números |

Gerar a chave de criptografia localmente (não compartilhar no chat nem versionar):

`openssl rand -base64 32`

O valor deve ser cadastrado como Secret no Cloudflare Pages, ambiente Preview. Não coloque Client Secret, tokens ou chave de criptografia em arquivos do GitHub.

`MELHORENVIO_TOKEN` legado permanece aceito como fallback temporário, mas, após OAuth concluído, o token OAuth armazenado criptografado no D1 terá prioridade.

## Cadastro do aplicativo Sandbox

- Nome: `WOG COMPUTER - HOMOLOGAÇÃO V5.1.0`
- Site da plataforma: `https://wogcomputer.com.br`
- E-mail de contato: `comercial@wogcomputer.com.br`
- E-mail de suporte técnico: `comercial@wogcomputer.com.br`
- URL do ambiente de testes: domínio Preview da branch no Cloudflare Pages
- URL de redirecionamento: callback completo acima
- Descrição: integração da loja WOG COMPUTER com a API do Melhor Envio em ambiente Sandbox para cotação, inserção de etiquetas no carrinho, compra, geração, impressão e rastreamento de envios.

## Permissões OAuth solicitadas
O painel solicita apenas os escopos previstos para o fluxo de frete:
`cart-read cart-write shipping-calculate shipping-checkout shipping-generate shipping-print shipping-tracking orders-read purchases-read users-read ecommerce-shipping`

O usuário deve autorizar a conta Sandbox. O painel não expõe Client Secret nem tokens.

## Fluxo implementado nesta entrega
1. `POST /api/admin/melhor-envio/connect`: gera `state` aleatório de uso único e devolve URL de autorização.
2. `GET /api/melhor-envio/oauth/callback`: valida state, callback e validade, troca o code por tokens e armazena os tokens criptografados.
3. `GET /api/admin/melhor-envio/status`: informa se existe autorização e sua expiração, sem retornar tokens.
4. Renovação transparente: antes das chamadas de cotação/checkout, renova o access token quando estiver próximo do vencimento, usando o refresh token.
5. Cotação existente: continua utilizando `/api/v2/me/shipment/calculate` no Sandbox, agora preferindo OAuth.

## Limites e próximas validações
A cotação de frete já existia e não foi reconstruída. Esta entrega não declara compra real de etiqueta, geração, impressão ou rastreamento ponta a ponta como homologados. Essas etapas dependem de dados fiscais e logísticos completos (dados do remetente, documento do destinatário, produtos/volumes e, para envio comercial, chave de NF-e), além de chamadas específicas da API e testes no Sandbox.

O fluxo oficial de etiqueta é: inserir envio em `/api/v2/me/cart`, pagar em `/api/v2/me/shipment/checkout`, gerar em `/api/v2/me/shipment/generate`, imprimir em `/api/v2/me/shipment/print` e consultar status em `/api/v2/me/shipment/tracking`. A API exige informações completas de remetente/destinatário e produtos/volumes. Para envios comerciais, a documentação exige chave de NF-e. Não simular esses dados nem comprar etiqueta sem validação fiscal.

## Banco de dados
A migration `0005_melhor_envio_oauth_shipments.sql`:
- cria `integration_credentials` para tokens criptografados por provedor/ambiente;
- cria `oauth_states` para proteção CSRF e callback de uso único;
- adiciona metadados de provedor, serviço, rastreamento e ciclo de etiqueta em `shipments`;
- não apaga nem recria pedidos, clientes, pagamentos, produtos, categorias ou histórico.

## Correção do painel de produtos
- A coluna Ação fica com largura fixa e alinhamento central.
- O lápis é um botão de ícone, com tooltip e acessibilidade.
- O cabeçalho e as linhas mantêm sete colunas.
- O carregamento do formulário de edição e a gravação via API existente são preservados.

## Segurança e segregação
- Credenciais OAuth permanecem em Secrets do Cloudflare.
- Tokens são criptografados com AES-GCM antes de gravar no D1.
- `state` OAuth é armazenado como hash e aceito uma única vez por dez minutos.
- `meBase()` bloqueia qualquer host diferente do Sandbox.
- Não apontar o D1 nem Secrets desta branch para produção.


## Fluxo de etiquetas e rastreamento — complemento V5.1.0
O painel administrativo agora permite selecionar pedidos pagos com frete Melhor Envio e executar as operações em etapas: inserir no carrinho, comprar com o saldo Sandbox, gerar, imprimir e consultar rastreamento. As rotas administrativas são protegidas pela permissão `shipments:update`; o checkout de frete é sempre uma ação explícita do administrador.

A compra usa `POST /api/v2/me/shipment/checkout` e exige saldo suficiente na carteira Melhor Envio. A geração é assíncrona; aguarde o processamento antes de imprimir. O link de impressão é privado. A consulta de rastreamento retorna macrostatus, não o histórico detalhado de movimentações da transportadora. Consulte `MELHOR-ENVIO-ETIQUETAS-V5.1.0.md` para variáveis do remetente, dados exigidos por pedido e sequência de homologação.


## Webhook automático
Cadastrar no painel do aplicativo Sandbox o endereço público `https://<DOMINIO-PREVIEW-DA-BRANCH>/api/melhor-envio/webhook`. O endpoint valida `X-ME-Signature` usando HMAC-SHA256 com o `MELHORENVIO_CLIENT_SECRET`, mapeia os eventos `order.*` para o status local e atualiza o pedido. O Melhor Envio informa que somente etiquetas geradas pelo mesmo aplicativo recebem os eventos desse webhook.


## Fechamento incremental do pacote — 03/12/2026
- A API de criação de etiqueta valida o serviço contra `orders.shipping_service_id`, salvo no checkout.
- A geração só pode ser iniciada quando o estado local for `purchased`; não repetir a solicitação enquanto estiver `generating` ou `generated`.
- O painel habilita o botão Gerar somente no estado `purchased`.
- O atalho Produtos da Central de operações direciona para a página de Produtos e para a lista visível.
- A coluna Ação (lápis) fica antes dos dados do produto; Status permanece na última coluna.
- Consulte `RELATORIO-FECHAMENTO-MELHOR-ENVIO-V5.1.0.md` para o resultado das validações locais e a sequência final de homologação.


## Recuperação segura do pedido aprovado anterior à migration 0006
O módulo Envios agora diagnostica a ausência das colunas de `shipments` da migration 0005 e de `orders.shipping_service_id` da migration 0006, em vez de deixar o painel falhar com erro genérico. Para pedidos aprovados criados antes da migration 0006, existe a ação `admin/shipping/reconcile-service`: ela recalcula a tarifa no Sandbox e só grava o serviço quando encontra uma única correspondência exata, em centavos, com o frete que já foi pago. Nenhum valor, status, pagamento ou estoque é alterado; se a correspondência não for única, a recuperação é interrompida sem escrita.
