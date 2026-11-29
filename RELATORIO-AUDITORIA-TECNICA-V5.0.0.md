> **Nota de versão:** este é um registro histórico anterior à revisão de 29/11/2026. Para o estado atual da integração de pagamentos e das variáveis, consulte `RELATORIO-AUDITORIA-ENTREGA-V5.0.0.md` e `MATRIZ-VARIAVEIS-V5.0.0.md`.

# WOG COMPUTER V5.0.0 — Auditoria técnica integral do pacote

**Data:** 28/11/2026  
**Base analisada:** ZIP `WOG-V5-GIT.zip` enviado pelo usuário  
**Branch registrada no repositório incluído:** `wog-v5.0.0-homologacao`  
**Escopo:** estrutura, API, autenticação, D1, seeds, catálogo, checkout, pagamentos, frete, configuração Cloudflare e documentação.

## 1. Resumo executivo

O pacote tem uma base funcional relevante para homologação, mas ainda não representa uma loja pronta para operação comercial integral. A V4 e a V5 usam autenticação e esquemas de banco diferentes; a implementação V5 não deve receber trechos da V4 sem adaptação.

Foram corrigidos nesta revisão quatro problemas concretos:

1. O bloqueio de mesma origem impedia que o webhook servidor-servidor do Mercado Pago chegasse à validação HMAC, pois o provedor normalmente não envia o cabeçalho `Origin`.
2. O bootstrap podia concluir a criação do administrador e, em seguida, retornar HTTP 500 caso a gravação de auditoria falhasse. A auditoria agora gera aviso apenas nos logs e não mascara uma conta já criada.
3. A API escondia completamente a exceção que causava HTTP 500. Agora registra método, rota, mensagem e stack somente nos logs do Cloudflare, sem expor SQL ou segredos ao navegador.
4. O checkout não verificava se cada `UPDATE` condicional de reserva de estoque realmente alterou uma linha. Agora confere o resultado de cada reserva, libera as reservas que conseguiu efetuar e interrompe o pedido se o estoque mudou durante a finalização. Também libera a reserva se a chamada ao Mercado Pago falhar por exceção de rede.

Foi adicionada a opção de boleto ao checkout e a migração `0003_payment_method_boleto.sql`, que amplia a restrição da tabela `payments` preservando os registros e a relação com `payment_events`.

## 2. Comparação da autenticação V4 x V5

| Item | V4 arquivada | V5 atual |
|---|---|---|
| Identificação | Senha administrativa compartilhada | E-mail individual + senha |
| Credenciais | `ADMIN_PASSWORD` | Senha armazenada como hash PBKDF2-SHA-256 |
| Sessão | Token assinado com `SESSION_SECRET`, validade de 8 horas | Token aleatório, hash persistido em `admin_sessions`, revogável |
| Usuários e perfis | Modelo simples de administrador | `admin_users`, `roles`, `permissions`, `user_roles`, `role_permissions` |
| Auditoria | Não equivalente ao modelo V5 | `audit_logs` |
| Proteção de tentativas | Controle de tentativas da V4 | `admin_login_attempts` na V5 |

**Conclusão:** não copiar a autenticação V4 para dentro da V5. A V5 possui desenho mais adequado para múltiplos usuários e permissões. O fluxo de bootstrap deve ser validado no ambiente Preview depois do deploy das correções.

## 3. D1 e dados

A sequência SQL foi executada em SQLite limpo:

- `database/migrations-v5/0001_v5_core.sql`
- `database/migrations-v5/0002_stock_availability.sql`
- `database/seeds/0002_import_119_products.sql`
- `database/seeds/WOG_V5.0.0_EXPANSAO_CATEGORIAS_E_NAVEGACAO.sql`
- `database/migrations-v5/0003_payment_method_boleto.sql`

Resultado da validação:

| Entidade | Resultado |
|---|---:|
| Categorias principais | 27 |
| Subcategorias | 145 |
| Categorias totais | 172 |
| Produtos | 119 |
| Variantes | 119 |
| Imagens vinculadas | 119 |
| Usuários administrativos no banco limpo de teste | 0 antes do bootstrap |

O gatilho de estoque foi testado: ao elevar o estoque de uma variante, o produto passa a `ativo`; ao retornar o estoque a zero, passa a `indisponivel`. A chave estrangeira da tabela `payment_events` continuou apontando para `payments` após a migração de boleto.

**Atenção ao D1 Preview existente:** o usuário já verificou 119 produtos e 172 categorias no banco Cloudflare. Não reaplicar migrations base nem seeds. Conferir o histórico D1 e aplicar apenas a migração `0003_payment_method_boleto.sql` se ainda não constar como aplicada.

## 4. Correções no código

### API `functions/api/[[path]].js`

- Exceção específica do webhook Mercado Pago à validação de `Origin`; a assinatura HMAC continua obrigatória.
- Log seguro de exceções não tratadas no Cloudflare.
- Bootstrap não retorna falha genérica após criação confirmada quando somente a auditoria falha; registra aviso interno.
- Validação do resultado de cada reserva condicional de estoque.
- Liberação de estoque reservado quando a conexão com o Mercado Pago falha.
- Boleto aceito como método de pagamento após a migração SQL correspondente.

### Checkout `loja/checkout/index.html`

- Incluída opção de boleto, além de Pix e cartão.
- Texto do painel de login atualizado para refletir contas individuais, não senha compartilhada no Cloudflare.

### Banco

- Nova migração `database/migrations-v5/0003_payment_method_boleto.sql` amplia a constraint de método de pagamento preservando pagamentos e eventos existentes.

### Documentação

- README e configuração de gateways atualizados com a ordem das migrações e as exigências reais de peso/dimensões do Melhor Envio.

## 5. Testes executados

- Integridade do ZIP de origem e extração dos arquivos.
- `node --check` na API.
- Verificação sintática dos scripts inline de `admin`, loja, checkout, retorno e site institucional (excluído JSON-LD da validação JavaScript, por ser JSON estruturado).
- Execução das migrações e seeds em SQLite limpo.
- Conferência de contagens de produtos, categorias, variantes e imagens.
- Teste dos gatilhos de disponibilidade de estoque.
- Teste da migração de boleto com pagamentos e eventos preexistentes.
- `PRAGMA foreign_key_check` sem violações.

## 6. Pendências que exigem Cloudflare, contas de provedores ou evolução de interface

Estas verificações não podem ser concluídas somente com o ZIP:

1. Confirmar no log do Cloudflare o motivo original do HTTP 500. A nova versão registra a exceção completa no servidor. O teste de bootstrap deve ser repetido no Preview depois do deploy.
2. Confirmar que `ADMIN_BOOTSTRAP_TOKEN` está configurado no ambiente Preview e removê-lo após criação do primeiro administrador.
3. Aplicar a migração `0003_payment_method_boleto.sql` no D1 Preview, se ainda não aplicada.
4. Testar pagamento Pix, cartão e boleto com credenciais de teste, incluindo confirmação, rejeição, cancelamento e reenvio de webhook.
5. A lógica de estorno/chargeback e reversão de estoque precisa de implementação e teste específico antes de produção.
6. Testar cotação Melhor Envio com token de homologação, CEP de origem e peso/dimensões reais. A emissão de etiqueta, postagem e rastreamento não estão completos.
7. O painel atual permite criar produtos e a API possui rota de atualização, mas a interface ainda não oferece uma tela completa de edição de todos os campos. A gestão de pedidos, clientes, financeiro, usuários/perfis e notificações também precisa de telas e fluxos operacionais.
8. Notificações transacionais para `comercial@wogcomputer.com.br` e WhatsApp ainda precisam ser integradas e testadas.
9. Revisar dados fiscais, termos, privacidade/LGPD, acessibilidade, segurança, SEO das páginas individuais e monitoramento antes de abrir vendas.

## 7. Instrução de segurança para a próxima etapa

Substituir somente a pasta/branch de homologação pelo pacote revisado. Não fazer merge em `main`, não associar domínio de produção e não trocar secrets de produção. Após o deploy Preview, testar primeiro `/api/admin/status`, depois o bootstrap e consultar os logs do Cloudflare caso haja erro. Não enviar token, senha ou credenciais ao chat.

**Status desta auditoria:** correções estáticas e testes locais concluídos; homologação real em Cloudflare e provedores externos ainda pendente.
