# WOG COMPUTER V5.3.0 — Marketplace Híbrido e Dropshipping

**Status:** marketplace híbrido em homologação; migration 0018 aplicada no Preview conforme confirmação do responsável; módulos comerciais 0019 integrados ao código e aguardando aplicação/validação no Preview. Não publicado em produção.  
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

- Migration 0018: aplicada no D1 Preview conforme confirmação expressa do responsável do projeto em 31/12/2026; não reaplicar. O CI também valida a sequência de migrations em SQLite isolado.
- API administrativa protegida por permissões: listar/criar integrações, pausar/alterar estados não conectados, consultar execuções de sincronização e consultar subpedidos/fulfillment.
- Cadastro de fornecedores passou a expor modelo tradicional/dropshipping/híbrido, país, moeda e modo de fulfillment.
- Painel administrativo de fornecedores recebeu preparação de integrações, histórico de sincronizações e visão de subpedidos.
- O painel não guarda credenciais. A integração CJ possui teste real de autenticação via Secret `CJ_DROPSHIPPING_API_KEY` no Preview e consulta somente leitura do catálogo V2 com filtro de estoque no Brasil. A consulta não importa produtos nem sincroniza estoque/preços. Dropify permanece aguardando homologação de acesso; nenhum envio de pedido ou pagamento a fornecedor está habilitado.
- CI: validação estática e banco SQLite isolado concluídos com sucesso no commit `81db92c3feccabc538fd472354ee69b0ceebc01d`. Uma correção adicional de interface foi registrada no commit posterior `b9b4f3facf5955944659df513f2fd7433b21551b`; sua execução CI deve ser acompanhada separadamente.

## 7. Etapas de implantação

1. Continuar a auditoria funcional da V5.3.0 sobre a base já implantada, sem repetir a migration 0018.
2. Aplicar a migration 0019 no D1 Preview com backup verificável e executar testes funcionais dos módulos comerciais.
3. Homologar catálogo público, solicitação de orçamento, propostas, contratos e ordens de serviço com clientes de teste.
4. Continuar o adaptador CJ em Sandbox, incluindo sincronização controlada, mapeamento de variantes e validação de estoque/preço.
5. Solicitar/acompanhar homologação oficial da Dropify.
6. Implementar e homologar fila assíncrona, retentativas, webhooks e observabilidade de fulfillment.
7. Homologar checkout híbrido, split de pedidos, cancelamentos, devoluções, rastreamento e conciliação financeira.
8. Revisar segurança, LGPD, obrigações fiscais e contratos de fornecedores.
9. Planejar promoção seletiva para produção, com backup, rollback e autorização específica.

## 8. Estado de bancos e limitações de auditoria

O histórico anterior da PR #11 e dos documentos V5.2.5 ficou desatualizado após a implantação confirmada das migrations 0017 e 0018 no Preview pelo responsável do projeto. Não usar esses registros antigos para solicitar novamente conferências já realizadas. A aplicação da 0019 no Preview será registrada após sua execução no ambiente Cloudflare. A Production permanece isolada e não deve receber essas migrations durante esta etapa.

## 9. Proteções de release

- Não alterar `main`, D1 Production, domínio público, pagamentos ou secrets de Production nesta etapa.
- Não mesclar nem encerrar a PR #11 como parte automática da V5.3.0.
- Preservar a integração WhatsApp atual terminada em 9719.
- Não executar migrations remotas sem backup verificável, histórico conferido e autorização específica.
- CI verde e testes SQLite não substituem homologação funcional com fornecedores e pagamentos Sandbox.


## 10. Módulos comerciais — Migration 0019 (31/12/2026)

Branch de implementação: `wog-v5.3.0-servicos-comerciais`. PR #12 foi validada e integrada à branch `wog-v5.3.0-homologacao`.

A migration `0019_services_commercial_operations.sql` acrescenta:
- `wog_services`: catálogo de serviços com categoria, preço fixo, orçamento ou ambos, modalidade remota/presencial/híbrida e ativação;
- `service_quote_requests`: solicitações públicas e administrativas, vinculáveis a clientes existentes;
- `service_proposals`: propostas comerciais numeradas, com validade, valor e status;
- `service_contracts`: contratos mensais, anuais ou de pagamento único, com datas, vencimento, renovação, SLA e status;
- `service_orders`: ordens de serviço com cliente, serviço, contrato/proposta, prioridade, agendamento, responsável e execução;
- permissões separadas para catálogo, orçamentos/propostas, contratos e ordens de serviço.

A API inclui consulta pública do catálogo e envio de solicitação de orçamento; rotas administrativas protegidas por permissão para cadastrar/ativar serviços, administrar solicitações, criar/atualizar propostas, contratos e ordens de serviço. O novo módulo administrativo consulta os clientes existentes, sem duplicar cadastros. A página pública `/servicos/` consome o catálogo e envia solicitações à API.

Contratos são registros comerciais com periodicidade e renovação cadastradas. A migration não cria cobranças recorrentes automáticas nem presume que o gateway atual suporte assinatura. A integração de faturamento deve respeitar os recursos efetivamente homologados do gateway e o financeiro existente.

O CI executa verificação de sintaxe JavaScript e aplica todas as migrations, inclusive 0019, em SQLite isolado com verificação de integridade referencial. A aprovação do CI não substitui a aplicação controlada de 0019 no D1 Preview nem os testes funcionais de interface/API.
