# WOG COMPUTER V5.3.0 — Marketplace Híbrido e Dropshipping

**Status:** início da implantação em homologação; não publicado em produção.  
**Branch:** `wog-v5.3.0-homologacao`  
**Base:** HEAD da branch `wog-v5.2.5-production-integration` no momento da criação.  
**Escopo aprovado:** marketplace híbrido; fornecedores nacionais e internacionais; arquitetura orientada a API; catálogo geral.

## 1. Objetivo

Evoluir o marketplace existente para comercializar produtos próprios e produtos fornecidos por parceiros, sem criar um segundo ERP ou duplicar o cadastro de fornecedores.

## 2. Reutilização obrigatória

A V5.2.0 já possui:
- `suppliers`: cadastro e situação dos fornecedores;
- `supplier_products`: vínculo entre fornecedor, produto, variante, SKU, custo e prazo;
- `purchase_orders` e `purchase_order_items`: compras e recebimento de mercadoria;
- permissões administrativas de fornecedores;
- módulo administrativo e trilha de auditoria.

A V5.3.0 estende essas estruturas. Não criar tabelas duplicadas para fornecedores, produtos de fornecedores ou ordens de compra tradicionais.

## 3. Migration 0018

Arquivo: `database/migrations-v5/0018_supplier_dropshipping_foundation.sql`.

A migration:
- classifica fornecedores como tradicionais, dropshipping ou híbridos;
- amplia o vínculo fornecedor/produto com IDs externos, SKU, moeda, estoque remoto, buffer e estado de sincronização;
- cria registros de integrações sem armazenar credenciais;
- cria histórico de sincronização e snapshots de estoque/preço;
- cria subpedidos por fornecedor, com chave idempotente;
- cria itens dos subpedidos e recepção durável de webhooks;
- cria permissões específicas para integrações e fulfillment, concedidas inicialmente apenas ao Superadministrador.

**Não aplicar remotamente antes de confirmar o estado real das migrations 0010–0017 e realizar backup verificável do Preview.** A migration 0018 ainda não foi aplicada em nenhum D1 remoto.

## 4. Segurança e operação

- Nenhuma API key, access token, refresh token ou segredo será armazenado em D1, Git ou frontend.
- Credenciais serão armazenadas em Cloudflare Secrets/Bindings, isoladas por ambiente.
- O backend será responsável por chamar APIs de fornecedores.
- Webhooks precisam de validação de assinatura/autenticidade, deduplicação e processamento idempotente.
- Pedidos externos só poderão ser enviados após confirmação de pagamento e revalidação de preço/estoque.
- Falha de sincronização ou estoque desatualizado deve bloquear ou encaminhar o produto para revisão, conforme política definida.
- Carrinho não reserva estoque.
- Um pedido do cliente pode gerar vários subpedidos de fornecedores, preservando o pedido principal.
- O fluxo de compra internacional precisa considerar câmbio, frete, tributos, importação, prazos e política de devolução.

## 5. Conectores

### CJdropshipping
Candidata técnica inicial. A documentação oficial da API V2 descreve autenticação, consulta de produtos/variantes/estoque, criação e consulta de pedidos e rastreamento. Antes de produção, obter credenciais da conta, validar limites, saldo, fluxo de pagamento, logística para o Brasil e testar em Sandbox.

### Dropify
Candidata nacional. O site oficial mantém um programa Seja um Integrador, descreve uma API JSON/REST com pedidos, frete, estoque por usuário, preços, produtos/categorias, notas fiscais, etiquetas e webhooks, e informa que a homologação exige cadastro de desenvolvedor, CNPJ válido, portfólio e termo de homologação. A página oficial informa que não há custo de uso da integração para o integrador, mas o lojista possui condições comerciais próprias. A WOG deverá solicitar homologação e receber documentação técnica/credenciais antes de implementar chamadas. Até a aprovação, o conector permanece em estado awaiting_access; não implementar chamadas baseadas em endpoints presumidos.

### Adaptadores
Cada fornecedor terá adaptador isolado com operações padronizadas: autenticar, consultar catálogo, consultar variante/estoque/preço, calcular frete quando disponível, criar pedido, consultar status, consultar rastreio e processar webhook. O marketplace não dependerá de payloads específicos do fornecedor.

## 6. Primeira entrega de software (30/12/2026)

- Migration 0018: criada e validada em SQLite isolado pelo CI. A aplicação no D1 Preview remoto NÃO está confirmada nesta sessão e permanece bloqueada até conferência do histórico remoto, backup verificável e execução autorizada.
- API administrativa protegida por permissões: listar/criar integrações, pausar/alterar estados não conectados, consultar execuções de sincronização e consultar subpedidos/fulfillment.
- Cadastro de fornecedores passou a expor modelo tradicional/dropshipping/híbrido, país, moeda e modo de fulfillment.
- Painel administrativo de fornecedores recebeu preparação de integrações, histórico de sincronizações e visão de subpedidos.
- O painel não guarda credenciais. A integração CJ possui teste real de autenticação via Secret `CJ_DROPSHIPPING_API_KEY` no Preview e consulta somente leitura do catálogo V2 com filtro de estoque no Brasil. A consulta não importa produtos nem sincroniza estoque/preços. Dropify permanece aguardando homologação de acesso; nenhum envio de pedido ou pagamento a fornecedor está habilitado.
- CI: validação estática e banco SQLite isolado concluídos com sucesso no commit `81db92c3feccabc538fd472354ee69b0ceebc01d`. Uma correção adicional de interface foi registrada no commit posterior `b9b4f3facf5955944659df513f2fd7433b21551b`; sua execução CI deve ser acompanhada separadamente.

## 7. Etapas de implantação

1. Auditar branches, PRs e histórico remoto D1 de Preview/Production.
2. Validar migrações 0017 e 0018 em banco SQLite isolado.
3. Homologar migration 0018 no D1 Preview após backup e conferência do histórico.
4. Implementar APIs administrativas para conexões, mapeamento de produtos, sincronização e subpedidos.
5. Implementar adaptador CJ em Sandbox com credenciais fornecidas pelo titular da conta.
6. Solicitar homologação de integração à Dropify.
7. Implementar fila assíncrona, retentativas, webhooks e observabilidade.
8. Homologar checkout híbrido, split de pedidos, cancelamentos, devoluções, rastreamento e conciliação financeira.
9. Revisar segurança, LGPD, obrigações fiscais e contratos de fornecedores.
10. Planejar promoção seletiva para produção, com backup, rollback e autorização específica.

## 8. Estado de bancos e limitações de auditoria

O documento/PR V5.2.5 registra 0010–0016 no Preview e 0010–0016 pendentes em Production em 28/12/2026. A PR #11 também descreve a 0017 como pendente no Preview no seu corpo atual. Há informação mais recente do responsável pelo projeto de que 0017 foi aplicada e está funcionando em homologação.

Essa divergência precisa ser resolvida com uma consulta remota atual de:
`npx wrangler d1 migrations list wogcomputer-v5-homologacao --remote --env preview`
e
`npx wrangler d1 migrations list wogcomputer-loja-v4 --remote`.

Nenhuma ferramenta Cloudflare D1 está conectada nesta sessão; portanto, não declarar o estado remoto como verificado até que o comando seja executado e o resultado registrado.

## 9. Proteções de release

- Não alterar `main`, D1 Production, domínio público, pagamentos ou secrets de Production nesta etapa.
- Não mesclar nem encerrar a PR #11 como parte automática da V5.3.0.
- Preservar a integração WhatsApp atual terminada em 9719.
- Não executar migrations remotas sem backup verificável, histórico conferido e autorização específica.
- CI verde e testes SQLite não substituem homologação funcional com fornecedores e pagamentos Sandbox.
