# WOG COMPUTER V5.2.5 — Área do Cliente, CRM Omnichannel e Relacionamento

**Status:** revisão final e homologação funcional pendentes; não publicada em produção.  
**Branch atual:** `wog-v5.2.5-production-integration`  
**Pull Request:** #11, com base `main` e promoção seletiva.  
**Documento mestre:** `DOCUMENTACAO-MESTRE-V5.2.5.md`  
**Atualização documental:** 28/12/2026

## Escopo implementado

- Área pública em `/minha-conta/` com cadastro, login e perfil.
- Sessão própria do cliente em cookie HttpOnly, Secure e SameSite=Lax, separada da sessão administrativa.
- Hash de senha PBKDF2-SHA-256, validação de e-mail, senha mínima de 10 caracteres e limitação de tentativas por IP.
- Integração com a tabela `customers` existente: quando o e-mail já existe por compra anterior, o cadastro vincula a conta ao registro existente, sem criar outro cadastro se localizar o mesmo e-mail.
- Data de nascimento e preferências separadas de comunicação por e-mail e WhatsApp.
- Registro histórico de autorizações e revogações por canal, com versão do aviso e hash do IP.
- Atualização de nome, telefone, data de nascimento e preferências na Área do Cliente.
- Recuperação de senha com token aleatório de uso único, validade de 30 minutos, armazenamento somente do hash e revogação das sessões existentes.
- Visões administrativas de aniversariantes e públicos autorizados por canal.
- Links da Área do Cliente na página inicial e na loja.
- Política de Privacidade e Termos de Uso iniciais, sujeitos a revisão jurídica e adequação aos fornecedores e processos reais da WOG.

## Novas rotas

Públicas:
- `POST /api/customer/account/register`
- `POST /api/customer/account/login`
- `POST /api/customer/account/logout`
- `GET /api/customer/account/session`
- `GET|PUT /api/customer/account/profile`
- `POST /api/customer/account/password-reset/request`
- `POST /api/customer/account/password-reset/confirm`
- `POST /api/customer/account/email-verification/resend`
- `POST /api/customer/account/email-verification/request` (sessão autenticada)
- `POST /api/customer/account/email-verification/confirm`
- `POST /api/customer/account/phone-verification/request` (temporariamente suspenso; não bloqueia cadastro ou login)
- `POST /api/customer/account/phone-verification/confirm` (mantido para compatibilidade, sem emissão de novos códigos)

Administrativas (exigem sessão e permissão `customers:view`):
- `GET /api/admin/customers/birthdays?month=MM`
- `GET /api/admin/customers/marketing-audience?channel=email`
- `GET /api/admin/customers/marketing-audience?channel=whatsapp`

## Migration

Arquivos aditivos: migrations `0011_customer_accounts_relationship.sql`, `0012_customer_contact_verification.sql`, `0013_whatsapp_webhook_events.sql`, `0014_crm_omnichannel_core.sql` e `0015_crm_independent_permissions.sql`.

Migration 0011 cria `customer_accounts`, `customer_sessions`, `customer_auth_attempts`, `customer_consent_events` e `customer_password_resets`. Migration 0012 adiciona `phone_verified_at` e as tabelas de verificação de contato. Migration 0013 armazena eventos brutos de webhook WhatsApp. Migration 0014 cria contatos, conversas, mensagens, etapas do funil e oportunidades do CRM. Migration 0015 cria `crm:view`, `crm:reply` e `crm:manage` e concede essas permissões ao papel `superadministrador`. Não renumera, remove nem modifica migrations antigas.

**Estado confirmado em 28/12/2026:** o histórico remoto do D1 `wogcomputer-v5-homologacao` registra migrations 0010, 0011, 0012, 0013, 0014, 0015 e 0016 aplicadas; `wrangler d1 migrations list --remote --env preview` retornou `No migrations to apply`. O D1 Production `wogcomputer-loja-v4` reporta 0010–0016 pendentes. Não aplicar em Production antes da auditoria de compatibilidade do schema, backup verificável e autorização.

## Configuração necessária para recuperação e confirmação de contatos

No ambiente Preview do Cloudflare Pages, configurar somente:
- `RESEND_API_KEY` — Secret da API Resend.
- `WOG_EMAIL_FROM` — variável com remetente verificado no Resend (ex.: nome e endereço de envio autorizado).
- `WHATSAPP_ACCESS_TOKEN` — Secret de acesso à WhatsApp Cloud API.
- `WHATSAPP_PHONE_NUMBER_ID` — identificador do número remetente habilitado na Cloud API.
- `WHATSAPP_AUTH_TEMPLATE`, `WHATSAPP_TEMPLATE_LANGUAGE` e `WHATSAPP_GRAPH_VERSION` não são necessários para cadastro, confirmação de e-mail, login ou recuperação de senha nesta etapa.

Não compartilhar tokens ou segredos no chat, no GitHub, em commits ou no código-fonte. Configurar as credenciais somente no ambiente Preview durante a homologação. O template AUTHENTICATION não é requisito para cadastro, confirmação por e-mail ou respostas livres dentro da janela de atendimento de 24 horas.

## Configuração necessária para recuperação por e-mail

A recuperação automática usa a API Resend e depende destes Secrets no ambiente Preview:
- `RESEND_API_KEY`
- `WOG_EMAIL_FROM` (remetente verificado no domínio do provedor)

Sem esses Secrets, o formulário informa que a recuperação automática ainda não está configurada. Não há token de recuperação exposto na resposta da API.

## Relacionamento e campanhas

O CRM Omnichannel disponibiliza caixa de entrada de conversas, histórico de mensagens, respostas livres dentro da janela de atendimento de 24 horas e funil comercial com etapas Novo, Qualificado, Proposta, Negociação, Ganho e Perdido. O webhook assinado registra mensagens recebidas e atualizações de entrega/leitura. A área administrativa separa públicos com consentimento para e-mail e WhatsApp. O sistema ainda **não dispara campanhas**: é necessário selecionar e homologar o provedor de envio para cada canal, configurar credenciais, modelos, limites, descadastro e logs de entrega. O cadastro não autoriza mensagens promocionais por padrão.

A data de nascimento é opcional. A lista de aniversariantes deve ser usada apenas para finalidades compatíveis e com os canais autorizados. Não exportar nem enviar mensagens a contatos sem autorização válida.

**Verificação de contatos implementada no código, ainda pendente de homologação real.** O cadastro cria a conta sem autenticar o cliente e envia link de confirmação de e-mail com validade de 24 horas quando o Resend está configurado. O login exige `email_verified_at`. O cliente pode solicitar reenvio com e-mail e senha. A verificação do telefone por OTP via WhatsApp foi suspensa temporariamente porque depende de um template AUTHENTICATION aprovado pela Meta. Isso não bloqueia cadastro, confirmação de e-mail, login ou recuperação de senha. A ativação da conta depende exclusivamente do link de e-mail enviado pelo Resend. A lista de marketing por e-mail exige e-mail verificado; a lista de WhatsApp continua exigindo telefone verificado e consentimento daquele canal. A integração usa a versão Graph API configurável por `WHATSAPP_GRAPH_VERSION`, com padrão `v27.0` no código atual, e idioma de template `pt_BR` por padrão.

## CRM Omnichannel — rotas administrativas

- `GET /api/admin/crm/conversations?status=open&q=` — lista de conversas.
- `GET /api/admin/crm/conversations/:id/messages` — histórico da conversa.
- `POST /api/admin/crm/conversations/:id/messages` — resposta livre somente na janela de 24 horas.
- `PATCH /api/admin/crm/conversations/:id` — status e atribuição.
- `GET /api/admin/crm/stages` — etapas do funil.
- `GET /api/admin/crm/leads` — oportunidades.
- `POST /api/admin/crm/leads` e `PATCH /api/admin/crm/leads/:id` — criação e atualização de oportunidades.

A interface fica em `/admin/crm/` e utiliza a sessão administrativa existente. O envio de mensagens exige `WHATSAPP_ACCESS_TOKEN` e `WHATSAPP_PHONE_NUMBER_ID`; não exige `WHATSAPP_AUTH_TEMPLATE` para responder dentro da janela de atendimento.

## Itens obrigatórios para fechar homologação funcional

1. Auditar o D1 `wogcomputer-v5-homologacao` em modo somente leitura e conferir migrations aplicadas.
2. Aplicar a migration 0011 somente depois da auditoria e com backup verificável da homologação.
3. Configurar e validar Resend no Preview, incluindo domínio remetente e entrega.
4. Homologar o recebimento de mensagens e webhooks do WhatsApp no Preview. A validação telefônica por template fica fora do caminho crítico desta versão.
5. Testar cadastro novo, vinculação com cliente que já comprou, e-mail duplicado, login, logout, senha incorreta, bloqueio temporário, sessão expirada, atualização de perfil, retirada de consentimento e redefinição de senha.
6. Verificar que aniversariantes e listas de marketing mostram somente contas ativas e autorizações válidas.
7. Revisar Política de Privacidade e Termos de Uso com os dados empresariais, fornecedores e processos efetivos da WOG COMPUTER.
8. Executar a suíte `scripts/validate-v5.sh` e corrigir todos os erros.
9. Homologar no Preview com dados fictícios, nunca com disparo real de campanha.
10. Só discutir produção após testes aprovados, backup e autorização expressa.

## Fora do escopo desta entrega inicial

- Campanhas automáticas programadas.
- Envio em massa de WhatsApp ou e-mail.
- Integração de envio de campanhas promocionais e automações (não incluída nesta fase).
- Integração de login com redes sociais.
- Painel completo de preferências de privacidade e solicitações LGPD.
- Migração ou cópia de clientes entre bancos.

Esses itens dependem de decisões operacionais, provedor e revisão jurídica; não devem ser simulados como se já estivessem ativos.


## Permissões independentes do CRM — V5.2.5

A V5.2.5 utiliza permissões próprias do módulo `crm`, independentes das permissões do módulo `customers`. A migration aditiva `0015_crm_independent_permissions.sql` registra:

- `crm:view` — consultar caixa de entrada, histórico, etapas e oportunidades.
- `crm:reply` — responder conversas recebidas, respeitando a janela de atendimento de 24 horas e as regras da Meta.
- `crm:manage` — alterar status/atribuição de conversas e criar/atualizar oportunidades do funil.

O Superadministrador recebe as três permissões por migration. Perfis operacionais podem receber somente as permissões necessárias no cadastro de perfis. O usuário do CRM continua usando a autenticação administrativa existente, mas não precisa receber permissões de Clientes, Financeiro, Pedidos, Estoque ou Configurações. A rota `GET /api/admin/crm/access` informa à interface as capacidades do perfil; as mesmas permissões são obrigatoriamente verificadas no servidor em cada operação.

## Identidade visual do CRM

A interface do CRM utiliza a paleta institucional da WOG COMPUTER: azul-marinho `#102B4E`, azul `#1766A5`, dourado `#F2B632`, fundo `#F4F7FB` e superfícies brancas. A paleta é aplicada aos cabeçalhos, ações, estados ativos, cartões e áreas de leitura sem alterar a identidade do restante do painel administrativo.

A migration `0015` é aditiva e deve ser aplicada primeiro no D1 Preview, após conferência de `d1_migrations` e backup verificável. Não aplicar no banco de produção até aprovação da homologação e plano de promoção seletiva.


## CRM Omnichannel e permissões (V5.2.5)

A interface está em `/admin/crm/`. O CRM utiliza a sessão administrativa existente, mas as autorizações são independentes do módulo Clientes.

| Permissão | Escopo |
|---|---|
| `crm:view` | Consultar caixa de entrada, conversas, histórico, etapas e oportunidades |
| `crm:reply` | Enviar respostas respeitando a janela de 24 horas e as regras de modelo da Meta |
| `crm:manage` | Alterar status/atribuição de conversas e gerenciar oportunidades |

A rota `GET /api/admin/crm/access` informa os direitos do usuário autenticado. O backend valida a permissão nas rotas protegidas; esconder ou desabilitar controles no frontend não substitui a autorização no servidor. Perfil CRM-only não recebe permissões de Clientes, Financeiro, Pedidos, Estoque ou Configurações por consequência.

A migration 0015 concede as três permissões ao papel `superadministrador`. Para outros perfis, o Superadministrador deve atribuir apenas os direitos necessários no painel administrativo.

## Integração WhatsApp — preservação

O número de integração Cloud API permanece o número do Grupo Wog Computer terminado em **9719**. Não desconectar, migrar ou substituir enquanto estiver funcional. O telefone comercial público terminado em **0570** é apresentado no site como canal comercial e não altera os secrets nem o Phone Number ID da integração existente.

Webhook:
- GET de verificação com token configurado.
- POST com validação de assinatura Meta.
- Armazenamento durável em `whatsapp_webhook_events`.
- CRM processa mensagens e eventos sem duplicação, com registro de falhas.

A resposta livre só é permitida durante a janela de atendimento de 24 horas após a mensagem do cliente. Fora dela, usar modelo aprovado conforme política da Meta.

## Critérios mínimos de homologação

- Cadastro, vínculo sem duplicidade, login, logout e sessão.
- Recuperação de senha: token válido, expirado, inválido e reutilizado.
- Confirmação e reenvio de e-mail.
- Preferências e histórico de consentimento por canal.
- Verificar que OTP por WhatsApp continua suspenso e não bloqueia cadastro/login.
- Testar perfil CRM sem permissão, com somente consulta, com consulta+resposta e com gestão.
- Confirmar respostas 403 em chamadas diretas sem permissão.
- Testar recebimento de webhook, deduplicação, histórico, janela de 24 horas e funil.
- Executar tudo em Preview antes de qualquer promoção.

Consulte `DOCUMENTACAO-MESTRE-V5.2.5.md` para checklist completo de release, preservação de dados, secrets, migrations e plano de rollback.


## Experiência de comércio e autoatendimento do cliente

A evolução do comércio V5.2.5 reutiliza a autenticação e as tabelas de carrinho já existentes, substituindo o localStorage como fonte principal por persistência no D1.

### Carrinho
- GET|PUT|DELETE /api/store/cart opera sobre o carrinho aberto.
- Visitantes recebem cookie wog_cart HttpOnly, Secure, SameSite=Lax e validade de 30 dias; somente o hash SHA-256 do token é armazenado em carts.session_key_hash.
- Clientes autenticados usam carts.customer_id. Quando o cliente entra na conta, o carrinho de visitante é mesclado ao carrinho da conta, com soma limitada a 20 unidades por variante.
- O frontend migra o legado wog_cart_v1 do localStorage para o D1 e só o remove depois de confirmar a gravação.
- O checkout consulta novamente o catálogo, preço, status e estoque. O carrinho não reserva estoque nem reduz o estoque físico.

### Pedidos
- GET /api/customer/orders e GET /api/customer/orders/:orderNumber exigem sessão do cliente.
- A consulta é sempre filtrada por customer_id da sessão; não confiar em identificadores ou e-mails enviados pelo navegador.
- A resposta de detalhe inclui itens, remessas e eventos de rastreamento disponíveis no banco.

### Favoritos
- GET|POST /api/customer/wishlist e DELETE /api/customer/wishlist/:variantId exigem autenticação.
- Migration 0016_customer_commerce_experience.sql cria customer_wishlist_items e índices de consulta de carrinho, sem apagar nem reestruturar carrinhos existentes.

### Páginas do cliente
- /minha-conta/pedidos/ — histórico e detalhe de pedidos/rastreamento.
- /minha-conta/favoritos/ — lista de desejos.
- A vitrine exibe Olá, [primeiro nome] quando há sessão autenticada e contador de itens do carrinho.

### Limites e requisitos para homologação
A migration 0016 já está aplicada no D1 Preview conforme histórico remoto de 28/12/2026. A homologação funcional dos novos fluxos ainda depende de testes de persistência anônima, mesclagem pós-login, dois dispositivos, isolamento de pedidos entre contas, favoritos e estoque insuficiente. Não alterar D1 Production antes da auditoria e backup.

## Complemento cadastral — migration 0017 (em desenvolvimento/homologação)

- Perfil PF/PJ com CPF/CNPJ criptografado, razão social, nome fantasia, inscrições e indicador de contribuinte.
- Agenda de endereços com múltiplos registros, identificação e finalidade de entrega/cobrança.
- Alteração de e-mail por link de confirmação enviado ao novo endereço; senha atual exigida na solicitação.
- Solicitação de encerramento da conta com bloqueio de sessão e análise administrativa.
- Auditoria de alterações cadastrais e permissões administrativas específicas para criar, atualizar, excluir/anonimizar e gerenciar solicitações.
- Migration `0017_customer_profile_governance.sql` ainda pendente no Preview. Não publicar em produção.

Os dados fiscais devem ser validados conforme operação, regime tributário, UF, produto e regras do documento fiscal. CPF/CNPJ cadastrado não substitui a validação fiscal nem os dados específicos exigidos por cada integração.