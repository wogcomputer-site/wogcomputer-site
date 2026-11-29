# Relatório de auditoria e atualização — WOG COMPUTER Loja V5.0.0

**Data da revisão:** 29/11/2026  
**Origem:** ZIP enviado nesta conversa, correspondente à branch `wog-v5.0.0-homologacao`  
**Destino:** mesma branch, Cloudflare Pages Preview  
**Produção:** fora do escopo; nenhuma alteração feita.

## 1. Resultado executivo

O ZIP de origem continha 77 arquivos em 12 diretórios. A pasta de entrega inclui 4 arquivos novos de proteção/documentação, totalizando 81 arquivos em 12 diretórios. Foi realizada inspeção estática dos arquivos da aplicação, configuração Cloudflare, API Pages Functions, painel administrativo, loja/checkout, SQL migrations/seeds e documentação.

A correção funcional mais importante foi a migração do fluxo de pagamento no backend de Checkout Pro Preferences API para **Checkout Pro via Orders API**, alinhando o código à aplicação que foi criada no Mercado Pago com tipo de API `Orders`.

## 2. Mudanças implementadas

### Mercado Pago — Checkout Pro via Orders API

- Removida a chamada legada `POST /checkout/preferences`.
- Implementada criação de order em `POST https://api.mercadopago.com/v1/orders`.
- Incluídos `type: online`, `processing_mode: manual`, `capture_mode: automatic_async`, `total_amount`, `external_reference`, `payer`, `items` e `config`.
- Incluída chave `X-Idempotency-Key` estável por tentativa local de checkout (`paymentId`).
- O backend valida que a URL retornada seja HTTPS em domínio `mercadopago.com.br` antes de enviá-la ao navegador.
- O navegador recebe `checkout_url`; o Access Token permanece somente no backend.
- A consulta de confirmação foi migrada de `/v1/payments/{id}` para `GET /v1/orders/{id}`.
- O webhook continua validando assinatura HMAC antes de consultar a API oficial.
- O processamento reconhece estados `processed/accredited`, `created`, `processing`, `action_required`, `failed`, `canceled`, `refunded` e `partially_refunded`.
- A baixa de estoque permanece protegida por transição condicional para evitar consumo duplicado.
- Em cancelamento/falha, a reserva é liberada uma única vez. Em reembolso, o estoque não é reintegrado automaticamente: a condição física da mercadoria precisa ser conferida.

**Configuração externa ainda necessária:** no Mercado Pago, configurar evento **Order (Mercado Pago)** no ambiente Teste e salvar a assinatura gerada como `MP_WEBHOOK_SECRET` no Cloudflare Preview.

### Cloudinary — isolamento de arquivos

- Adicionada variável `CLOUDINARY_FOLDER_PREFIX`.
- O backend exige prefixo válido antes de emitir assinatura de upload.
- No Preview, definir `CLOUDINARY_FOLDER_PREFIX=HOMOLOGACAO`, resultando em pastas `HOMOLOGACAO/PRODUTOS/...`.
- O segredo da API continua exclusivamente no backend.

Isso evita misturar uploads de homologação com pastas de produção mesmo quando uma mesma conta Cloudinary for utilizada.

### Melhor Envio — proteção contra produção

- Adicionada validação estrita de `MELHORENVIO_API_URL`.
- Nesta branch de homologação, o backend só aceita HTTPS em `sandbox.melhorenvio.com.br` no caminho `/api/v2/me/shipment/calculate`.
- Se o endpoint sandbox não estiver configurado, a cotação falha de forma fechada e a retirada na loja continua disponível.
- Peso e dimensões reais continuam obrigatórios por variante; nenhum dado logístico fictício foi criado.

### Segurança e documentação

- Criado `.gitignore` para impedir versionamento de `.dev.vars`, `.env`, chaves privadas e artefatos locais.
- Criado `.dev.vars.example` somente com placeholders, sem segredos reais.
- Criada `MATRIZ-VARIAVEIS-V5.0.0.md` com nomes, tipos, finalidade, variáveis antigas sem uso e instruções de exclusão restritas ao Preview.
- Atualizado `CONFIGURACAO-GATEWAYS-V5.md` para Orders API e webhooks de Order.
- Atualizado `README-V5.0.0.md`.
- Atualizado `scripts/validate-v5.sh` para incluir migration 0004, validações de catálogo e verificações estáticas da Orders API.

## 3. Matriz de variáveis apurada no código

Leituras `env.NOME` encontradas no backend:
- `ADMIN_BOOTSTRAP_TOKEN`
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `CLOUDINARY_FOLDER_PREFIX`
- `MP_ACCESS_TOKEN`
- `MP_WEBHOOK_SECRET`
- `MELHORENVIO_TOKEN`
- `MELHORENVIO_FROM_POSTAL_CODE`
- `MELHORENVIO_API_URL`
- `DB` (binding D1, não Secret)

Não foram encontradas leituras V5 de `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `MASTER_EMAIL`, `MASTER_PASSWORD` ou `SESSION_SECRET`. Remover esses nomes somente do ambiente **Preview**, depois de confirmar o deploy desta revisão. Não alterar Production.

`MP_PUBLIC_KEY` e `MP_ENVIRONMENT` não são necessários nem lidos por esta implementação server-side do Checkout Pro via Orders API.

## 4. Validações realizadas nesta revisão

- `node --check functions/api/[[path]].js`: aprovado.
- Scripts JavaScript inline do painel, loja e checkout: aprovados pelo script de validação.
- Migrations V5 0001–0004 e seeds em SQLite isolado: aprovados.
- Catálogo isolado: 119 produtos, 119 variantes e 172 categorias.
- Integridade referencial `PRAGMA foreign_key_check`: sem violações.
- Gatilho de estoque: elevar estoque torna produto `ativo`; zerar estoque torna produto `indisponivel`.
- Referências locais de assets em páginas HTML principais: sem arquivos ausentes.
- Varredura estática de padrões comuns de tokens, chaves privadas e segredos literais: nenhum achado no código verificado.
- Endpoint Preferences API legado: ausente do backend atualizado.
- Endpoint `POST /v1/orders` e consulta `GET /v1/orders/{id}`: presentes.

Essas são validações estáticas e locais. Não equivalem a uma transação real no Mercado Pago, upload Cloudinary ou cotação autenticada no Melhor Envio.

## 5. Variáveis que precisam ser preenchidas no Cloudflare Preview

Ver `MATRIZ-VARIAVEIS-V5.0.0.md`. Em resumo:
- Secrets: `ADMIN_BOOTSTRAP_TOKEN` (temporário), `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `MELHORENVIO_TOKEN`.
- Texto: `CLOUDINARY_FOLDER_PREFIX=HOMOLOGACAO`, `MELHORENVIO_FROM_POSTAL_CODE` e `MELHORENVIO_API_URL` com endpoint sandbox.

O ZIP não contém senhas nem tokens reais, por segurança. O `MP_ACCESS_TOKEN` já foi gerado na aplicação de teste, mas precisa ser inserido diretamente no Secret do Cloudflare, sem compartilhá-lo aqui.

## 6. Itens ainda não concluídos / exigem contas externas ou trabalho operacional

1. Preencher as variáveis reais no Preview e conferir o Cloud Name/API Key/API Secret Cloudinary pertencentes à mesma conta.
2. Configurar Webhook de **Order** no Mercado Pago Teste, copiar a assinatura para `MP_WEBHOOK_SECRET` e simular uma notificação.
3. Testar compra sandbox com cada modalidade habilitada; validar aprovação, pendência, rejeição, cancelamento, notificação repetida e pagamento tardio.
4. Confirmar o contrato de payload/status com a conta de teste real do Mercado Pago. A API externa não foi chamada durante a auditoria.
5. Criar/autorizar token Melhor Envio sandbox, confirmar CEP de origem e cadastrar peso/dimensões reais por SKU.
6. Confirmar upload Cloudinary com o preset `wog_produtos_signed` e pasta `HOMOLOGACAO/`.
7. Confirmar histórico de migrations no D1 remoto antes de qualquer aplicação. Não reaplicar migrations ou seeds no banco já populado.
8. Bootstrap do Superadministrador, login, criação de usuários e testes RBAC no D1 remoto.
9. Reembolsos, chargebacks e reversão de estoque ainda exigem fluxo operacional completo. Reembolso não repõe estoque automaticamente.
10. O pacote não é ERP completo: telas CRUD completas de categorias, usuários/perfis/permissões, cupons, configurações de loja, emissão de etiquetas e rastreamento continuam limitadas ou pendentes conforme os relatórios anteriores.
11. Notificações transacionais por e-mail/WhatsApp, revisão fiscal, termos, política de troca/devolução, LGPD, acessibilidade e regressão em dispositivos reais continuam pendentes.

## 7. Aplicação no GitHub e Cloudflare

- Extrair este pacote em uma cópia limpa da branch `wog-v5.0.0-homologacao`.
- Revisar `git status` e `git diff`.
- Não enviar `.dev.vars`, `.env`, tokens ou senhas.
- Fazer commit somente na branch de homologação.
- Aguardar deploy Preview e conferir o banco D1 `wogcomputer-v5-homologacao`.
- Não fazer merge em `main`, não associar domínio de produção e não alterar Secrets Production.

Título de commit sugerido (menos de 50 caracteres): `Integra Orders API e isola homologacao`

## 8. Conclusão

O pacote foi atualizado e validado estaticamente para avançar à homologação da integração **Checkout Pro via Orders API**. Ele está preparado para receber os segredos reais no ambiente Preview, mas ainda não pode ser declarado homologado nem pronto para vendas: a confirmação depende dos testes reais com Mercado Pago, Cloudinary, Melhor Envio e D1 remoto.
