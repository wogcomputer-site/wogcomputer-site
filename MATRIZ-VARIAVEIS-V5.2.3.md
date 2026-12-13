# Matriz de variáveis — WOG COMPUTER V5.2.3

**Branch:** `wog-5.2.3-homologacao`  
**Ambiente:** Cloudflare Pages Preview  
**D1:** `wogcomputer-v5-homologacao` — `363c0948-8132-4b75-922c-ae8cd9980610`

Esta matriz foi conferida diretamente com as referências `env.NOME` do arquivo `functions/api/[[path]].js` na branch V5.2.3. Ela substitui, para esta versão, a matriz histórica V5.1.0. Não cadastrar Secrets de Production nesta etapa.

## Secrets e variáveis do Preview

| Nome exato | Tipo | Uso / condição |
|---|---|---|
| `ADMIN_BOOTSTRAP_TOKEN` | Secret | Temporário; somente até criar o primeiro Superadministrador. Remover depois do bootstrap. |
| `CLOUDINARY_CLOUD_NAME` | Secret | Cloud Name da conta WOG para upload de imagens. |
| `CLOUDINARY_API_KEY` | Secret | API Key da mesma conta Cloudinary. |
| `CLOUDINARY_API_SECRET` | Secret | API Secret da mesma conta Cloudinary. |
| `CLOUDINARY_FOLDER_PREFIX` | Texto | Usar exatamente `HOMOLOGACAO` no Preview. |
| `MP_ACCESS_TOKEN` | Secret | Credencial de teste da aplicação Mercado Pago. |
| `MP_WEBHOOK_SECRET` | Secret | Assinatura do webhook de teste do Mercado Pago. |
| `MELHORENVIO_CLIENT_ID` | Secret | Client ID do aplicativo Melhor Envio Sandbox. |
| `MELHORENVIO_CLIENT_SECRET` | Secret | Client Secret do aplicativo Sandbox. |
| `MELHORENVIO_REDIRECT_URI` | Texto/Secret | Callback exato do Preview terminado em `/api/melhor-envio/oauth/callback`. |
| `MELHORENVIO_BASE_URL` | Texto | `https://sandbox.melhorenvio.com.br`. |
| `MELHORENVIO_API_URL` | Texto | Endpoint Sandbox de cotação: `https://sandbox.melhorenvio.com.br/api/v2/me/shipment/calculate`. |
| `MELHORENVIO_TOKEN_ENCRYPTION_KEY` | Secret | Chave de 32 bytes usada para criptografar tokens OAuth em D1. |
| `WOG_PII_ENCRYPTION_KEY` | Secret | Chave AES-GCM de exatamente 32 bytes, codificada em Base64URL; protege CPF/CNPJ do destinatário. Obrigatória para checkout com Melhor Envio e leitura segura do documento. |
| `MELHORENVIO_FROM_NAME` | Texto | Nome do remetente. |
| `MELHORENVIO_FROM_EMAIL` | Texto | E-mail do remetente. |
| `MELHORENVIO_FROM_PHONE` | Texto | Telefone do remetente com DDD. |
| `MELHORENVIO_FROM_CNPJ` | Secret | CNPJ verdadeiro do remetente. |
| `MELHORENVIO_FROM_STATE_REGISTER` | Texto/Secret | Inscrição estadual conforme cadastro fiscal. |
| `MELHORENVIO_FROM_ADDRESS` | Texto | Logradouro do remetente. |
| `MELHORENVIO_FROM_NUMBER` | Texto | Número do endereço. |
| `MELHORENVIO_FROM_COMPLEMENT` | Texto | Complemento, quando houver. |
| `MELHORENVIO_FROM_DISTRICT` | Texto | Bairro do remetente. |
| `MELHORENVIO_FROM_CITY` | Texto | Município do remetente. |
| `MELHORENVIO_FROM_POSTAL_CODE` | Texto | CEP de origem real, com 8 dígitos. |
| `MELHORENVIO_FROM_STATE_ABBR` | Texto | UF de origem com duas letras. |
| `MELHORENVIO_FROM_NON_TAXPAYER_ICMS` | Texto/flag | Só definir `true` após confirmação contábil/fiscal de que o CNPJ é não contribuinte de ICMS e somente para a elegibilidade do fluxo DC-e não comercial. Não usar para venda comercial nem para contornar NF-e. |
| `MELHORENVIO_TOKEN` | Secret | Compatibilidade temporária com token legado, se necessário; preferir OAuth Sandbox. |

`DB` é binding D1, não Secret. O Preview deve apontar para o D1 acima. Não copiar o ID do banco de homologação para o ambiente Production.

## Chaves de criptografia

- `MELHORENVIO_TOKEN_ENCRYPTION_KEY` e `WOG_PII_ENCRYPTION_KEY` têm finalidades distintas. Não reutilizar a mesma chave.
- Gerar cada chave aleatoriamente, com 32 bytes, codificada em Base64URL, e cadastrar diretamente como Secret no Cloudflare Preview.
- Nunca colocar os valores no GitHub, documentação, arquivos de exemplo, capturas de tela ou chat.
- Preservar a chave PII usada para criptografar dados já gravados. Se ela for perdida ou trocada sem plano de recriptografia, os documentos armazenados não poderão ser descriptografados.
- Não compartilhar chaves de Preview com Production.

## Configuração de remetente e regra fiscal

Todos os campos do remetente devem corresponder ao cadastro empresarial verdadeiro e estar completos antes de comprar etiquetas. Não preencher valores fictícios.

`MELHORENVIO_FROM_NON_TAXPAYER_ICMS=true` é uma declaração fiscal sensível. Só habilitar depois de validar a situação cadastral real com a contabilidade. DC-e é exclusiva de operação genuinamente não comercial; pedido de venda da loja exige NF-e verdadeira.

## Variáveis que o backend V5.2.3 não lê

Não criar `MP_PUBLIC_KEY`, `MP_ENVIRONMENT`, `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `MASTER_EMAIL` ou `MASTER_PASSWORD` por convenção. Esses nomes não aparecem como leituras de ambiente na versão atual do backend.

## Segurança operacional

- Inserir e alterar valores somente no Cloudflare → Workers & Pages → `wogcomputer-site` → Settings → Variables and Secrets → Preview.
- Após alterar variáveis/Secrets, publicar um novo deploy Preview para que o Worker receba a configuração.
- Não mostrar valores secretos em prints.
- Não alterar Production durante a homologação.
