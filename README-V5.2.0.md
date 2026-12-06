# WOG COMPUTER V5.2.0 — Homologação

## Identificação
- Branch: `wog-5.2.0-homologacao`
- Base: `wog-5.1.0-homologacao`
- Cloudflare Pages: ambiente Preview, sem promoção para Production
- D1 homologação: `wogcomputer-v5-homologacao`
- Database ID preservado: `363c0948-8132-4b75-922c-ae8cd9980610`

## Regras de preservação
1. Não alterar `main`, Production, o domínio institucional de produção ou credenciais de produção.
2. Não criar, apagar, renomear ou substituir o D1 existente.
3. Não reaplicar migrations/seeds já registradas.
4. Não inserir segredos, tokens, documentos pessoais ou credenciais no Git.
5. Aplicar migrations somente após comparar `wrangler d1 migrations list` com os arquivos e resolver divergências anteriores.
6. A migration `0008_business_management_v5_2.sql` é incremental e deve ser aplicada exclusivamente ao D1 de homologação.
7. Todo cadastro público de parceiro deve iniciar como pendente; nenhum prestador pode operar sem aprovação documental.
8. Arquivos pessoais/documentos devem permanecer em armazenamento privado, com autorização e URLs temporárias. Não usar pastas públicas.
9. Valores de frete devem ser calculados no servidor e ajustes administrativos devem registrar usuário, valor anterior, novo valor e justificativa.
10. Não considerar a versão liberada para testes integrados até a aplicação da migration, deploy Preview e execução do checklist.

## Escopo V5.2.0
- Interface administrativa em Português Brasil, mantendo chaves internas estáveis.
- CRM: cadastro único de cliente, endereços e histórico de compras.
- Cadastros gerais: fornecedores, transportadoras, parceiros e prestadores.
- Portal público "Seja um parceiro WOG".
- Fluxo de candidatura, documentos, revisão, aprovação, rejeição e suspensão.
- Taxistas, motoboys e motoristas particulares, com credenciais e veículos.
- Tabelas de frete local com mínimo de R$ 20,00 em Vitória/ES.
- Cálculo automático e ajuste administrativo auditável.
- Atribuição e acompanhamento de entregas.
- Documentação de transporte e despacho.
- Estrutura de contas, contas a pagar/receber e transações gerenciais.
- Permissões granulares e auditoria.

## Banco de dados
A migration 0008 cria as estruturas de fornecedores, parceiros, candidaturas, documentos, credenciais, veículos, transportadoras, tabelas/cotações de frete, entregas, documentos de despacho e financeiro. A regra inicial de Vitória/ES grava valor mínimo de 2000 centavos (R$ 20,00) para táxi, motoboy e motorista particular.

Os campos de CPF/CNPJ, credenciais e placas são representados por hashes/máscaras nesta estrutura inicial. A camada de aplicação deverá criptografar dados completos antes de persistir e usar armazenamento privado para documentos. Não armazenar documentos pessoais em JSON público ou em pastas de acesso aberto.

## Pendências de implantação
- Verificar estado real das migrations no D1; o histórico remoto foi reconciliado documentalmente em MIGRATIONS-D1-V5.2.0.md. A próxima migration empresarial é 0008; não renumerar arquivos já registrados no D1.
- Implementar/validar rotas API de candidaturas públicas, gestão administrativa, uploads privados, CRM com deduplicação e cálculo de frete.
- Implementar telas administrativas e página institucional do portal de parceiros.
- Atualizar checkout para persistir endereço completo e exibir CEP na ficha detalhada.
- Confirmar permissões para perfis existentes; a migration concede as novas permissões ao Superadministrador.
- Configurar armazenamento privado de documentos e chaves de criptografia como Secrets.
- Executar testes funcionais e jurídicos antes de habilitar cadastros públicos.

## Validação
Executar `bash scripts/validate-v5.sh` e o checklist `HOMOLOGACAO-V5.2.0.md`. Testes locais em SQLite não substituem a homologação real do D1, Mercado Pago, Melhor Envio ou Cloudflare Pages.
