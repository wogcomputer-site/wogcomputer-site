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

## Implementações desta revisão
- API e interface de fornecedores, vínculo fornecedor/produto e ordens de compra; criação, envio e recebimento parcial/total atualizam o estoque e o histórico.
- API e interface de movimentações de estoque com validação de saldo reservado, justificativa, alertas de mínimo e auditoria.
- API e interface administrativa inicial de parceiros: cadastro pendente, consulta, aprovação, reprovação e suspensão. A aprovação exige documentos cadastrados e aprovados.
- API e interface de contas financeiras, lançamentos a pagar/receber e baixa auditada; lançamentos baixados/cancelados não podem ser reabertos por esta rota.
- API de transportadoras e regras locais de frete; consulta e operações de etiquetas Melhor Envio permanecem no módulo de pedidos.
- Painel com consulta de estoque, alertas de mínimo e registro de movimentações.
- Novas permissões V5.2.0 concedidas somente ao perfil Superadministrador.

## Pendências para homologação integrada
- Conferir novamente o histórico remoto do D1; a migration 0008 continua pendente e não deve ser aplicada antes do aceite do Preview.
- Completar a gestão documental de parceiros e a atribuição de entregas; a aprovação de parceiros permanece bloqueada enquanto não houver documentos registrados e aprovados.
- Completar a gestão de itens múltiplos e histórico detalhado de compras, produtos fornecidos e fornecedores; a interface atual cria ordem inicial de uma variante por vez.
- Implementar portal público de parceiros somente após fluxo de consentimento, proteção antiabuso, upload privado e revisão jurídica.
- Completar CRM com ficha detalhada, contatos, notas e acompanhamento comercial.
- Implementar cotação local integrada a origem/destino confiáveis, ajuste auditado e atribuição de entregas; não calcular distância com valor fornecido livremente pelo navegador.
- Completar financeiro com conciliação, extrato, relatórios e integração sem duplicar transações dos gateways.
- Configurar armazenamento privado de documentos e chaves de criptografia como Secrets antes de qualquer upload documental.
- Executar testes funcionais de ponta a ponta com contas e pedidos de teste no ambiente Preview.

## Validação
Executar `bash scripts/validate-v5.sh` e o checklist `HOMOLOGACAO-V5.2.0.md`. Testes locais em SQLite não substituem a homologação real do D1, Mercado Pago, Melhor Envio ou Cloudflare Pages.
