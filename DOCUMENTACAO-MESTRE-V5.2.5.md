# WOG COMPUTER — Documento Mestre de Entrega V5.2.5

**Data da revisão:** 28/12/2026  
**Versão funcional em homologação:** V5.2.5  
**PR de promoção seletiva:** [#11](https://github.com/wogcomputer-site/wogcomputer-site/pull/11)  
**Branch:** `wog-v5.2.5-production-integration`  
**Base da branch:** `main` (reconciliação seletiva; não deriva da antiga branch V5.2.4)  
**Produção institucional atual:** site institucional preservado em `main`; esta entrega ainda não foi publicada.

---

## 1. Objetivo e regra de release

A V5.2.5 consolida a Área do Cliente, autenticação e consentimentos, verificação de contato, recebimento de eventos WhatsApp, CRM Omnichannel, permissões independentes do CRM, identidade visual e documentação de operação.

A promoção será seletiva, revisada e controlada. A aprovação de CI ou a existência de um Preview não significa que a aplicação esteja homologada ou publicada.

**Não mesclar o PR #11, não executar migrations no D1 de produção e não alterar secrets de Production sem autorização expressa após a conclusão dos gates deste documento.**

## 2. Estado verificável nesta revisão

- PR #11 aberto, não mesclado, base `main`, branch `wog-v5.2.5-production-integration`.
- HEAD registrado na revisão: `9a9df065406f0a96d2d3af99d4dfae22ee4e2d2b`, antes dos ajustes de contatos, versão e documentação desta revisão.
- CI mais recente: execução `52249915493`, commit `46f61f43929e46d6cff368187e2f52b48ba9261e`, concluída com sucesso. O job executou validação estática e banco SQLite isolado; não equivale a teste funcional real.
- Preview `wogcomputer-v5-homologacao`: histórico remoto conferido em 28/12/2026 com migrations 0010 a 0016 aplicadas; `wrangler d1 migrations list --remote --env preview` retornou **No migrations to apply**.
- Production `wogcomputer-loja-v4`: Wrangler reportou 0010 a 0016 pendentes. A estrutura-base contém `admin_users`, `carriers`, `carts`, `cart_items`, `customers`, `freight_quotes`, `freight_rate_tables`, `orders`, `permissions`, `product_variants`, `role_permissions` e `roles`.
- Nenhuma migration 0010–0016 foi aplicada em Production nesta revisão. O banco de produção permanece preservado.
- A homologação funcional ponta a ponta ainda precisa ser registrada; CI verde e migrations aplicadas não provam envio real de e-mail/WhatsApp, isolamento entre contas ou checkout completo.

## 3. Canais oficiais e separação dos números

### Contatos públicos comerciais

- WhatsApp comercial exibido no site: **(27) 9 9666-0570**, link `https://wa.me/5527996660570`.
- E-mail comercial: **comercial@wogcomputer.com.br**, link `mailto:comercial@wogcomputer.com.br`.

Esses contatos são apresentados no cabeçalho/rodapé institucional e na loja.

### Número da integração oficial WhatsApp Business Platform

O número de integração atualmente escolhido e preservado é **+55 27 99758-9719**, vinculado ao Grupo Wog Computer. Não desconectar, migrar, excluir ou substituir esse número enquanto estiver funcionando. O número +55 27 99666-0570 é contato público comercial e alternativa futura de integração somente se o número atual apresentar falha de autenticação e houver autorização expressa.

Não confundir telefone comercial exibido no site com o número/Phone Number ID configurado nos secrets e webhooks da Cloud API.

## 4. Escopo da V5.2.5

### 4.1 Área do Cliente — `/minha-conta/`

- Cadastro e vínculo com cadastro de cliente já existente, evitando duplicidade por e-mail.
- Login e logout com sessão própria, independente da sessão administrativa.
- Perfil com nome, telefone, data de nascimento e preferências de comunicação.
- Senhas armazenadas com PBKDF2-SHA-256; mínimo de 10 caracteres.
- Cookie de sessão HttpOnly, Secure e SameSite=Lax.
- Limitação de tentativas e tokens de recuperação de uso único.
- Recuperação de senha com validade documentada de 30 minutos, armazenando somente hash do token e revogando sessões anteriores.
- Verificação de e-mail.
- Estrutura de verificação de telefone registrada, mas envio de OTP por WhatsApp está temporariamente suspenso e não pode bloquear cadastro ou login.
- Consentimentos separados para e-mail e WhatsApp, com eventos históricos de concessão/revogação e versão do aviso.
- Consultas administrativas de aniversariantes e públicos por canal autorizado.

### 4.2 CRM Omnichannel — `/admin/crm/`

- Caixa de entrada de conversas recebidas pela WhatsApp Cloud API.
- Histórico de mensagens e estados de entrega/leitura quando informados pelo provedor.
- Associação de contatos e conversas.
- Funil comercial com etapas e oportunidades.
- Janela de atendimento de 24 horas: respostas livres somente dentro da janela; fora dela, utilizar modelo aprovado e fluxo autorizado.
- Webhook com verificação GET, validação de assinatura POST e armazenamento durável dos eventos.
- Tratamento idempotente de eventos e registro de falhas para auditoria/reprocessamento.
- A autenticação administrativa é reutilizada, mas autorização do CRM é independente do módulo Clientes.

### 4.3 Permissões independentes do CRM

| Permissão | Acesso |
|---|---|
| `crm:view` | Consultar caixa de entrada, conversas, histórico, etapas e oportunidades |
| `crm:reply` | Responder mensagens respeitando a janela e regras do WhatsApp |
| `crm:manage` | Gerenciar status, atribuições e oportunidades |

A migration 0015 cria essas permissões e concede as três ao papel `superadministrador`. Outros perfis recebem somente as permissões explicitamente atribuídas pelo Superadministrador. Não conceder acesso a Clientes, Financeiro, Pedidos, Estoque ou Configurações como efeito colateral do acesso ao CRM.

### 4.4 Identidade visual e versão

- Paleta do CRM: navy `#102b4e`, azul `#1766a5`, dourado `#f2b632`, fundo claro e superfícies brancas.
- Cabeçalho do painel administrativo identifica `ERP V5.2.5`.
- Cabeçalho do CRM identifica `ERP V5.2.5`.
- Loja identifica `ERP V5.2.5` no rodapé e usa cache-busting de CSS atualizado.
- O site institucional mantém seu ciclo de versão próprio; não rotular a base institucional V2.3.5 como se todo o site tivesse sido reconstruído como ERP V5.2.5.

## 5. Migrations — sequência e cuidados

| Migration | Finalidade | Estado confirmado |
|---|---|---|
| 0010 | Regras flexíveis de frete local | Preview aplicada; Production pendente e requer conferência de colunas antes de apply |
| 0011 | Contas, sessões, tentativas, consentimentos e recuperação de senha | Preview aplicada; Production pendente |
| 0012 | Verificação de e-mail/telefone | Preview aplicada; Production pendente |
| 0013 | Armazenamento durável de eventos do webhook WhatsApp | Preview aplicada; Production pendente |
| 0014 | Estrutura principal do CRM | Preview aplicada; Production pendente |
| 0015 | Permissões independentes do CRM | Preview aplicada; Production pendente |
| 0016 | Índices de carrinho e lista de desejos | Preview aplicada; Production pendente |

Antes de aplicar:
1. Confirmar o banco e ambiente pelo nome e ID configurados.
2. O Preview já está com 0010–0016 aplicadas, conforme histórico D1 enviado em 28/12/2026; não reaplicar.
3. Production reporta 0010–0016 pendentes. Antes de qualquer apply, comparar as colunas reais das tabelas afetadas com as alterações de 0010–0016, sobretudo as colunas adicionadas por 0010.
4. Fazer backup/exportação verificável do banco de produção e confirmar restauração/legibilidade do arquivo.
5. Aplicar somente migrations pendentes e compatíveis, em ordem, após aprovação expressa.
6. Validar schema, integridade e smoke tests após a aplicação.

Banco Preview: `wogcomputer-v5-homologacao`.  
Banco Production: `wogcomputer-loja-v4`.

**Nunca executar comando de apply sem confirmar o alvo e a lista exata de migrations pendentes. Preview e Production são ambientes independentes. A migration 0010 é anterior à V5.2.5 e precisa de validação de compatibilidade de schema antes de ser aplicada em Production.**

## 6. Configuração de ambiente e secrets

Cadastrar valores reais somente no painel Cloudflare, no ambiente correto. Nunca colocar tokens, senhas ou chaves no Git, documentação pública, HTML, logs ou mensagens.

Variáveis relacionadas à Área do Cliente e comunicação:
- `RESEND_API_KEY` — Secret.
- `WOG_EMAIL_FROM` — remetente autorizado no Resend.
- `WHATSAPP_ACCESS_TOKEN` — Secret.
- `WHATSAPP_PHONE_NUMBER_ID` — Phone Number ID do número efetivamente integrado.
- `WHATSAPP_AUTH_TEMPLATE` — modelo aprovado, se usado pelo fluxo.
- `WHATSAPP_TEMPLATE_LANGUAGE` — opcional, normalmente `pt_BR`.
- `WHATSAPP_GRAPH_VERSION` — opcional, versão de Graph API adotada.
- `WHATSAPP_WEBHOOK_VERIFY_TOKEN` — Secret de verificação do webhook.
- `META_APP_SECRET` — Secret usado na validação de assinatura.

A lista final deve ser comparada com as leituras reais em `functions/api/[[path]].js` antes de configurar. Não criar variáveis por convenção se o código não as utiliza. Segredos de Preview e Production devem ser independentes.

Preservar também as configurações já existentes de Mercado Pago, Melhor Envio e Cloudinary. Preview deve permanecer isolado, incluindo prefixo de armazenamento `HOMOLOGACAO` e credenciais Sandbox onde aplicável.

## 7. Preservações obrigatórias

- `main` e o site institucional publicado.
- Banco D1 de produção `wogcomputer-loja-v4`, schema, clientes, produtos, variantes, pedidos, pagamentos e histórico.
- Catálogo histórico de 119 produtos e categorias já cadastradas; não excluir ou substituir registros sem autorização.
- Regras de estoque: estoque físico não é baixado antes da confirmação de pagamento.
- Adicionar produto ao carrinho não reserva estoque. Validar preço e disponibilidade no servidor ao iniciar checkout.
- Integrações existentes e credenciais ativas; não revogar tokens nem desconectar ativos.
- Integração WhatsApp no número terminado em 9719.
- Fluxos já homologados de Mercado Pago, Melhor Envio, Cloudinary, GA4, SEO, loja e painel.
- Branches e documentos históricos devem ser preservados como referência, sem confundir seu conteúdo com o estado atual.

## 8. Matriz obrigatória de homologação

### Área do Cliente
- [ ] Cadastro novo e validação de campos.
- [ ] Vínculo com cliente preexistente sem duplicidade.
- [ ] Login, logout e persistência de sessão.
- [ ] Recuperação de senha: token válido, expirado, reutilizado e inválido.
- [ ] Confirmação e reenvio de e-mail.
- [ ] Perfil e preferências de consentimento.
- [ ] Revogação de consentimento e histórico.
- [ ] OTP de telefone permanece suspenso sem bloquear os fluxos principais.

### CRM e permissões
- [ ] Superadministrador visualiza, responde e gerencia CRM.
- [ ] Perfil somente `crm:view` consulta, mas não responde nem altera.
- [ ] Perfil `crm:view` + `crm:reply` responde, mas não gerencia.
- [ ] Perfil sem `crm:view` recebe acesso negado.
- [ ] Chamadas diretas de API sem permissão retornam 403.
- [ ] CRM-only não acessa módulos de Clientes, Financeiro, Pedidos, Estoque ou Configurações.
- [ ] Mensagem recebida cria/atualiza contato e conversa sem duplicidade.
- [ ] Eventos repetidos não duplicam mensagens.
- [ ] Mensagens de saída respeitam a janela de 24 horas e erros do provedor são exibidos/registrados.
- [ ] Etapas e oportunidades são criadas e atualizadas com `crm:manage`.

### WhatsApp e segurança
- [ ] Confirmar WABA, Phone Number ID e número real configurado.
- [ ] Preservar o número terminado em 9719; não executar migração.
- [ ] Verificar GET do webhook e assinatura POST.
- [ ] Testar envio e recebimento controlados em Preview.
- [ ] Verificar secrets sem expor seus valores.
- [ ] Conferir logs, erros, repetição de eventos e limites do provedor.

### Loja, painel e preservação
- [ ] Login administrativo e sessão.
- [ ] Produtos, categorias, imagens e estoque.
- [ ] Compra de item indisponível bloqueada.
- [ ] Carrinho não reserva estoque.
- [ ] Pagamento de teste e confirmação por webhook, sem baixar estoque antes da confirmação.
- [ ] Fluxos de frete e etiquetas em Sandbox, sem executar compra real.
- [ ] Navegação responsiva em desktop e celular.
- [ ] Contatos oficiais clicáveis no cabeçalho/rodapé e na loja.
- [ ] Versão V5.2.5 visível no painel e no CRM.

### Release
- [ ] CI completo após os commits finais.
- [ ] Revisão do diff do PR #11 e dos arquivos alterados.
- [ ] Testes funcionais em Preview aprovados.
- [ ] Auditoria de migrations de Production e backup verificável.
- [ ] Plano de rollback documentado e testável.
- [ ] Autorização expressa antes de mesclar/publicar.
- [ ] Smoke tests após deploy, sem aplicar migrations de produção até autorização específica.

## 9. Plano de promoção seletiva

1. Fechar pendências de código e documentação nesta branch.
2. Rodar validação automatizada e corrigir falhas.
3. Conferir a lista de migrations Preview e aplicar somente o que estiver pendente.
4. Homologar Área do Cliente, CRM, permissões, WhatsApp, loja e integrações.
5. Revisar o diff final do PR #11 contra `main`.
6. Auditar banco Production e gerar backup verificável.
7. Obter autorização expressa para merge/deploy.
8. Publicar em janela controlada e executar smoke tests.
9. Aplicar migrations Production somente após plano específico, compatibilidade comprovada e autorização.
10. Registrar versão implantada, SHA, migrations aplicadas, resultados e rollback.

## 10. Critério de conclusão

A V5.2.5 só pode ser declarada concluída/publicada quando os testes funcionais, auditoria de dados, documentação, CI, aprovação e validação pós-deploy estiverem registrados. Até lá, o estado correto é **em revisão/homologação, não publicada em produção**.

## 11. Histórico desta revisão

- Corrigida a identificação de versão obsoleta V5.2.0 no cabeçalho administrativo para V5.2.5.
- Incluída a identificação V5.2.5 no cabeçalho do CRM.
- Incluídos contatos públicos clicáveis: WhatsApp comercial +55 27 99666-0570 e comercial@wogcomputer.com.br.
- Mantida a separação entre telefone comercial público e número da integração Cloud API terminado em 9719.
- Criado este documento mestre para consolidar escopo, preservações, migrations, secrets, homologação e promoção.


## 12. Evolução da experiência de comércio — carrinho, pedidos e favoritos

**Atualização de escopo:** a homologação da V5.2.5 passa a incluir a experiência de comércio autenticada. O código foi ampliado na branch de integração; isso não significa que a nova migration já esteja aplicada no D1 Preview ou Production.

### Diagnóstico da implementação anterior
- A Área do Cliente já mantinha autenticação própria por cookie HttpOnly.
- As tabelas carts e cart_items já existiam na estrutura D1, mas a vitrine e o checkout usavam localStorage como fonte principal, com validade de 24 horas.
- O checkout solicitava novamente nome, e-mail e telefone mesmo quando havia sessão autenticada.
- O histórico de pedidos estava registrado em orders, mas não havia API de autoatendimento do cliente.

### Recursos implementados no código desta evolução
- Carrinho persistente no D1, com cookie de visitante wog_cart HttpOnly, Secure e SameSite=Lax.
- Carrinho vinculado ao cadastro de cliente quando autenticado.
- Mesclagem do carrinho de visitante com o carrinho da conta após login, com limite de 20 unidades por variante e até 30 variantes por carrinho.
- Migração de compatibilidade do carrinho antigo localStorage para o D1, sem apagar itens antes da confirmação de gravação.
- Vitrine identifica o cliente pelo primeiro nome e apresenta contador do carrinho.
- Checkout recupera o carrinho do servidor, pré-preenche dados da sessão e o backend vincula o pedido ao customer_id da conta autenticada.
- Lista de desejos/favoritos por conta.
- Área de autoatendimento com histórico de pedidos e consulta de itens, remessas e eventos de rastreamento.
- Páginas /minha-conta/pedidos/ e /minha-conta/favoritos/.
- A migration aditiva 0016_customer_commerce_experience.sql cria índices para recuperação de carrinhos e a tabela customer_wishlist_items; reutiliza carts e cart_items já existentes.

### Novas rotas
- GET|PUT|DELETE /api/store/cart — recuperar, atualizar e limpar carrinho do visitante/cliente.
- GET /api/customer/orders — listar pedidos da conta autenticada.
- GET /api/customer/orders/:orderNumber — consultar pedido, itens, remessas e rastreamento, sempre limitado ao customer_id da sessão.
- GET|POST /api/customer/wishlist — listar e adicionar favoritos.
- DELETE /api/customer/wishlist/:variantId — remover favorito.

### Regras de segurança e estoque
- Cookie de visitante contém somente token aleatório; D1 armazena seu SHA-256, nunca o token em claro.
- O carrinho não é fonte de preço. O checkout continua consultando preço, status e estoque diretamente no D1.
- Adicionar ao carrinho não reserva estoque nem reduz estoque físico.
- O checkout deve validar disponibilidade novamente e a reserva técnica permanece limitada ao fluxo de pagamento já existente.
- A API de pedidos só retorna registros pertencentes ao customer_id da sessão autenticada.
- Favoritos exigem autenticação; dados pessoais e credenciais de pagamento não são gravados na lista.
- O carrinho é limpo somente após o backend retornar uma URL válida do Mercado Pago para o pedido criado.

### Pendências de homologação
- [ ] Aplicar migration 0016 somente no D1 Preview após backup verificável e confirmar que não há pendências anteriores.
- [ ] Testar visitante anônimo: adicionar, atualizar, remover, fechar e reabrir navegador.
- [ ] Testar login com carrinho anônimo e confirmar mesclagem sem duplicar variantes.
- [ ] Testar mesmo cliente em dois navegadores/dispositivos.
- [ ] Testar logout/login e recuperação do carrinho vinculado à conta.
- [ ] Testar estoque reduzido/zerado após adicionar produto; o carrinho deve avisar e checkout bloquear quantidade indisponível.
- [ ] Testar checkout autenticado e confirmar que o pedido é associado à conta, não a um e-mail informado no navegador.
- [ ] Testar que um cliente não consegue consultar pedido de outra conta.
- [ ] Testar favoritos: adicionar, listar, remover e tentar acesso sem login.
- [ ] Validar layout desktop/mobile, leitor de tela e estados vazios/erros.
- [ ] Confirmar que o carrinho só é limpo após pedido criado e checkout URL confiável.

### Roadmap comercial além da entrega atual
Os itens abaixo são planejados, não devem ser anunciados como ativos até serem implementados e homologados: catálogo com variações e filtros avançados; busca com sinônimos; avaliações verificadas e moderação; comparador; cupons e campanhas; kits e recomendações; recuperação consentida de carrinho por e-mail/WhatsApp; checkout convidado e simplificado; Pix com estado e expiração; parcelamento real conforme configuração do gateway; múltiplos endereços; rastreamento integrado por transportadora; devoluções/trocas e direito de arrependimento; notas fiscais; antifraude; conciliação; SEO de produto e dados estruturados; acessibilidade; analytics de funil; integração de canais e marketplaces. Cada recurso requer auditoria de dados, provedor, custos, obrigações legais e testes próprios.

## 9. Governança de usuários e permissões — revisão complementar

- O Superadministrador é identificado exclusivamente pelo papel protegido `is_system=1` e nome `Superadministrador`; perfis de sistema genéricos não recebem bypass.
- `requirePermission` e `requireBusinessPermission` reconhecem o Superadministrador e concedem acesso integral no backend. Todos os demais usuários precisam do grant específico `módulo:ação`.
- A sessão administrativa devolve todas as permissões cadastradas ao Superadministrador para compatibilidade da interface; aos demais devolve somente as permissões atribuídas.
- O painel permite editar perfis personalizados, ativar/desativar permissões por módulo e reatribuir perfil aos operadores. A troca de perfil revoga sessões anteriores para que os novos privilégios sejam carregados no próximo login.
- O papel do Superadministrador é protegido: não pode ser editado, rebaixado ou bloqueado pela rotina de operadores. A atribuição desse papel é restrita ao próprio Superadministrador.
- Alterações de perfil, status e permissões são registradas na auditoria administrativa.
- A validação estática inclui verificações da regra de Superadministrador, editor de perfis e reatribuição de usuários. Ainda é obrigatória a homologação funcional de perfis distintos e tentativas de acesso direto às APIs.
## 10. Cadastro comercial e governança da Área do Cliente — complemento em homologação

A evolução complementar acrescenta a migration `0017_customer_profile_governance.sql`. Ela cria `customer_profiles` para dados PF/PJ e documento fiscal criptografado, amplia `customer_addresses` com identificação/finalidade e timestamps, cria solicitações de alteração de e-mail e solicitações de encerramento/atendimento LGPD, além de trilha de auditoria cadastral. Também registra permissões `customers:create`, `customers:update`, `customers:delete` e `customers:manage` para perfis operacionais.

Rotas acrescentadas:
- `PUT /api/customer/account/profile`: atualiza dados pessoais, PF/PJ, documento fiscal criptografado, inscrições e preferências.
- `GET|POST /api/customer/account/addresses` e `PUT|DELETE /api/customer/account/addresses/:id`: gerencia endereços próprios do cliente.
- `POST /api/customer/account/email-change/request`: exige senha atual e envia confirmação para o novo e-mail; a alteração só é concluída após confirmação.
- `POST /api/customer/account/closure-request`: exige senha, bloqueia a conta e registra solicitação de encerramento.
- `GET /api/admin/customers/:id` e `PUT /api/admin/customers/:id`: consulta e atualiza dados básicos do cadastro com auditoria.
- `GET /api/admin/customers/closure-requests` e `PATCH /api/admin/customers/closure-requests/:id`: analisa solicitações; aprovação anonimiza dados de cadastro e preserva pedidos/registros que precisem ser conservados.

**Estado da migration 0017:** arquivo criado na branch de homologação; ainda não aplicada no D1 Preview. Aplicar somente após confirmar a branch/ambiente e backup da base Preview. Production permanece sem alterações.

Observações de segurança:
- CPF/CNPJ é criptografado com `WOG_PII_ENCRYPTION_KEY` e apresentado mascarado. Não armazenar documento em texto puro nem em logs.
- Alteração de telefone invalida a verificação anterior. Alteração de e-mail requer confirmação no novo endereço e encerra sessões antigas.
- A solicitação de encerramento não apaga imediatamente pedidos, pagamentos ou documentos fiscais. A decisão de anonimização deve respeitar retenção legal e regulatória.
- O painel de clientes já dispõe de API de consulta/atualização e solicitações; a interface administrativa completa para edição de todos os campos e endereços ainda precisa ser finalizada antes da homologação final.
### Regra de compra com cadastro completo

O endpoint `POST /api/store/checkout` exige sessão autenticada e e-mail confirmado da Área do Cliente. Antes de criar pedido, exige documento CPF/CNPJ válido protegido em `customer_profiles` e ao menos um endereço salvo em `customer_addresses`. O documento é copiado criptografado para o pedido como snapshot fiscal; a alteração posterior do perfil não altera pedidos anteriores. A loja continua permitindo navegação e pesquisa sem login. A regra deve ser homologada com PF, PJ, retirada e entrega.
### Interface administrativa e visibilidade por permissão

- A navegação do ERP e os atalhos da Central de Operações passam a ser filtrados conforme as permissões retornadas pela sessão. O módulo só aparece quando o operador tem `view` no módulo correspondente.
- O acesso direto às APIs continua protegido no backend; ocultar o menu não substitui a autorização do servidor.
- A ficha do cliente no painel administrativo exibe cadastro, perfil fiscal mascarado, conta/verificação, endereços e histórico de compras, com edição dos dados básicos. A alteração de e-mail de uma conta exige confirmação no novo endereço.
- O Superadministrador recebe a visão integral e bypass explícito de permissões; os demais usuários dependem exclusivamente dos grants selecionados nos perfis.
## Registro de revisão — 29/12/2026

- A branch inclui a governança de permissões do Superadministrador, edição de perfis de operadores, visibilidade de módulos por permissão e extensão da Área do Cliente com dados PF/PJ, documento fiscal protegido, endereços, troca de e-mail confirmada, encerramento e gate de checkout.
- A migration 0017 foi validada pela suíte SQLite isolada, mas continua pendente no D1 Preview remoto. Não aplicar em Production.
- A execução CI 52553976554 passou nas validações estáticas e no banco isolado para o merge snapshot da branch anterior ao último ajuste de visibilidade interna do painel. Uma nova execução deve validar o HEAD atual antes da promoção.
- A migration 0017 também garante permissões-base de consulta para os módulos do ERP (painel, produtos, pedidos, envios, financeiro, fornecedores, usuários, perfis, auditoria e configurações), inserindo apenas as que ainda não existirem. Isso evita que o Superadministrador tenha a API liberada mas não veja módulos ausentes na navegação e permite concessão granular aos operadores.