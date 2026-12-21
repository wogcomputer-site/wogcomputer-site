# WOG COMPUTER V5.2.5 — Área do Cliente e Relacionamento

**Status:** implementação inicial em branch de desenvolvimento; não publicada em produção.  
**Branch:** `wog-v5.2.5-clientes-seo`  
**Base:** `wog-v5.2.4`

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

Administrativas (exigem sessão e permissão `customers:view`):
- `GET /api/admin/customers/birthdays?month=MM`
- `GET /api/admin/customers/marketing-audience?channel=email`
- `GET /api/admin/customers/marketing-audience?channel=whatsapp`

## Migration

Novo arquivo aditivo: `database/migrations-v5/0011_customer_accounts_relationship.sql`.

Cria `customer_accounts`, `customer_sessions`, `customer_auth_attempts`, `customer_consent_events` e `customer_password_resets`. Não renumera, remove nem modifica migrations antigas.

**Não aplicar ainda em D1 remoto.** Antes de executar qualquer migration, conferir o histórico real de `d1_migrations`, a estrutura do banco de homologação e as migrations pendentes. A sequência existente tem dois arquivos históricos com prefixo 0005; preservar os nomes e registros. Não executar `wrangler d1 migrations apply` às cegas, pois pode aplicar outras migrations pendentes. Não tocar no D1 de produção `wogcomputer-loja-v4`.

## Configuração necessária para recuperação por e-mail

A recuperação automática usa a API Resend e depende destes Secrets no ambiente Preview:
- `RESEND_API_KEY`
- `WOG_EMAIL_FROM` (remetente verificado no domínio do provedor)

Sem esses Secrets, o formulário informa que a recuperação automática ainda não está configurada. Não há token de recuperação exposto na resposta da API.

## Relacionamento e campanhas

A área administrativa separa públicos com consentimento para e-mail e WhatsApp. O sistema ainda **não dispara campanhas**: é necessário selecionar e homologar o provedor de envio para cada canal, configurar credenciais, modelos, limites, descadastro e logs de entrega. O cadastro não autoriza mensagens promocionais por padrão.

A data de nascimento é opcional. A lista de aniversariantes deve ser usada apenas para finalidades compatíveis e com os canais autorizados. Não exportar nem enviar mensagens a contatos sem autorização válida.

**Verificação de e-mail ainda não está implementada.** Por segurança, o público de e-mail exclui contas sem `email_verified_at`; portanto, a lista de e-mail permanecerá vazia até a entrega do fluxo de verificação. A verificação do número de WhatsApp e a confirmação de opt-in em fluxo próprio também devem ser avaliadas antes de campanhas reais.

## Itens obrigatórios antes de homologar

1. Auditar o D1 `wogcomputer-v5-homologacao` em modo somente leitura e conferir migrations aplicadas.
2. Aplicar a migration 0011 somente depois da auditoria e com backup verificável da homologação.
3. Configurar e validar Resend no Preview, incluindo domínio remetente e entrega.
4. Testar cadastro novo, vinculação com cliente que já comprou, e-mail duplicado, login, logout, senha incorreta, bloqueio temporário, sessão expirada, atualização de perfil, retirada de consentimento e redefinição de senha.
5. Verificar que aniversariantes e listas de marketing mostram somente contas ativas e autorizações válidas.
6. Revisar Política de Privacidade e Termos de Uso com os dados empresariais, fornecedores e processos efetivos da WOG COMPUTER.
7. Executar a suíte `scripts/validate-v5.sh` e corrigir todos os erros.
8. Homologar no Preview com dados fictícios, nunca com disparo real de campanha.
9. Só discutir produção após testes aprovados, backup e autorização expressa.

## Fora do escopo desta entrega inicial

- Campanhas automáticas programadas.
- Envio em massa de WhatsApp ou e-mail.
- Fluxo de verificação de endereço de e-mail por link (necessário antes de campanhas de e-mail).
- Integração de login com redes sociais.
- Painel completo de preferências de privacidade e solicitações LGPD.
- Migração ou cópia de clientes entre bancos.

Esses itens dependem de decisões operacionais, provedor e revisão jurídica; não devem ser simulados como se já estivessem ativos.
