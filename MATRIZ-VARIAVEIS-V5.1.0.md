# Matriz de variáveis — WOG COMPUTER V5.1.0

**Branch:** `wog-5.1.0-homologacao`  
**Ambiente:** Cloudflare Pages Preview  
**D1 preservado:** `wogcomputer-v5-homologacao`

Esta matriz foi extraída das referências `env.NOME` encontradas em `functions/api/[[path]].js`. Não cadastrar variáveis que não estejam nesta matriz.

## Variáveis para o Preview

| Nome exato | Tipo | Valor a inserir depois | Estado |
|---|---|---|---|
| `ADMIN_BOOTSTRAP_TOKEN` | Secret | Token aleatório forte e temporário | Obrigatório até criar o primeiro Superadministrador |
| `CLOUDINARY_CLOUD_NAME` | Secret | Cloud Name da conta WOG | Pendente de conferência com a conta |
| `CLOUDINARY_API_KEY` | Secret | API Key da mesma conta Cloudinary | Pendente |
| `CLOUDINARY_API_SECRET` | Secret | API Secret da mesma conta Cloudinary | Pendente |
| `CLOUDINARY_FOLDER_PREFIX` | Texto | `HOMOLOGACAO` | Definido para separar uploads de teste |
| `MP_ACCESS_TOKEN` | Secret | Access Token de TESTE da aplicação WOG | Gerado no Mercado Pago; inserir sem compartilhar |
| `MP_WEBHOOK_SECRET` | Secret | Assinatura gerada ao salvar Webhook de TESTE | Pendente da configuração do Webhook |
| `MELHORENVIO_CLIENT_ID` | Secret | Client ID do aplicativo Melhor Envio Sandbox | Pendente do cadastro do aplicativo |
| `MELHORENVIO_CLIENT_SECRET` | Secret | Client Secret do aplicativo Melhor Envio Sandbox | Pendente do cadastro; nunca compartilhar |
| `MELHORENVIO_REDIRECT_URI` | Secret/texto | Callback exato do domínio Preview + `/api/melhor-envio/oauth/callback` | Pendente de obter o domínio Preview |
| `MELHORENVIO_TOKEN_ENCRYPTION_KEY` | Secret | Chave aleatória de 32 bytes em Base64 (`openssl rand -base64 32`) | Gerar e cadastrar somente no Cloudflare |
| `MELHORENVIO_BASE_URL` | Texto | `https://sandbox.melhorenvio.com.br` | Obrigatório para OAuth Sandbox |
| `MELHORENVIO_TOKEN` | Secret | Token legado Sandbox, somente fallback temporário | Opcional durante migração para OAuth |
| `MELHORENVIO_FROM_POSTAL_CODE` | Texto | CEP real de origem, 8 dígitos | Pendente de confirmação |
| `MELHORENVIO_API_URL` | Texto | `https://sandbox.melhorenvio.com.br/api/v2/me/shipment/calculate` | Obrigatório para cotação no Preview |
| `MELHORENVIO_FROM_NAME` | Texto | Nome empresarial do remetente | Obrigatório para etiquetas |
| `MELHORENVIO_FROM_EMAIL` | Texto | E-mail de contato do remetente | Obrigatório para etiquetas |
| `MELHORENVIO_FROM_PHONE` | Texto/Secret | Telefone do remetente com DDD | Obrigatório para etiquetas |
| `MELHORENVIO_FROM_CNPJ` | Secret | CNPJ do remetente (14 dígitos) | Obrigatório para etiquetas comerciais |
| `MELHORENVIO_FROM_STATE_REGISTER` | Texto/Secret | Inscrição Estadual ou `ISENTO`, conforme enquadramento fiscal | Obrigatório para etiquetas comerciais |
| `MELHORENVIO_FROM_ADDRESS` | Texto | Logradouro do remetente | Obrigatório para etiquetas |
| `MELHORENVIO_FROM_NUMBER` | Texto | Número do endereço | Obrigatório para etiquetas |
| `MELHORENVIO_FROM_DISTRICT` | Texto | Bairro do remetente | Obrigatório para etiquetas |
| `MELHORENVIO_FROM_CITY` | Texto | Município do remetente | Obrigatório para etiquetas |
| `MELHORENVIO_FROM_STATE_ABBR` | Texto | UF com 2 letras | Obrigatório para etiquetas |

O OAuth grava os tokens criptografados por AES-GCM em `integration_credentials`; a chave de criptografia permanece somente em Secret. A migration `0005_melhor_envio_oauth_shipments.sql` deve ser aplicada antes de conectar o aplicativo. A migration `0006_shipping_label_workflow.sql` adiciona o serviço de frete ao pedido e protege contra etiquetas duplicadas; aplicá-la antes de usar o módulo de etiquetas.

`DB` é um binding D1 e não entra nesta lista de Secrets. O `wrangler.toml` do pacote aponta para o banco V5 de homologação; conferir no painel Cloudflare que o Preview continua associado ao banco `wogcomputer-v5-homologacao`.

## Variáveis legadas a remover do Preview

Após confirmar que o deploy ativo usa este código V5, remover:
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`
- `MASTER_EMAIL`
- `MASTER_PASSWORD`
- `SESSION_SECRET`

Esses nomes não aparecem como leituras de ambiente no backend V5. O modelo V5 usa bootstrap temporário, usuários administrativos individuais, hash PBKDF2-SHA-256 e sessões revogáveis persistidas no D1.

**Não remover `ADMIN_BOOTSTRAP_TOKEN` até concluir o primeiro cadastro e login do Superadministrador.** Depois, remover esse token também.

**Não alterar nenhuma variável ou Secret do ambiente Production nesta etapa.**

## Não criar

- `MP_PUBLIC_KEY`: desnecessária no Checkout Pro via Orders API com redirecionamento para `checkout_url`.
- `MP_ENVIRONMENT`: não é lida pelo backend; a separação é feita pelos ambientes Preview/Production e credenciais distintas.
- `SESSION_SECRET`: não faz parte da sessão V5.
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `MASTER_EMAIL`, `MASTER_PASSWORD`: não fazem parte da autenticação V5.

## Segredos e rotação

Os valores reais não estão no ZIP. Isso é intencional. Preencher somente no painel Cloudflare Preview, nunca no GitHub, `.dev.vars.example`, capturas de tela ou chat. Se um segredo tiver sido exposto, revogar no serviço de origem e gerar outro antes de cadastrar.
\n\n## Regra de continuidade V5.1.0\n\nManter o mesmo D1 de homologação já existente. Não criar outro banco e não alterar o ID em `wrangler.toml`. Conferir as variáveis do Preview antes dos testes; não alterar Production.\n

## Regra funcional — carrinho e estoque
O carrinho é mantido no navegador por até 24 horas após a última alteração. Não há variável secreta ou reserva de estoque nessa etapa. A reserva técnica ocorre somente no endpoint de checkout e a baixa definitiva somente após confirmação do pagamento.
