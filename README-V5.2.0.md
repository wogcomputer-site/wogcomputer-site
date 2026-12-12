# WOG COMPUTER V5.2.0 — Homologação

## Identificação
- Branch: `wog-5.2.0-homologacao`
- Base do PR: `wog-5.1.0-homologacao`
- Cloudflare Pages: ambiente Preview; sem promoção para Production
- D1 homologação: `wogcomputer-v5-homologacao`
- Database ID preservado: `363c0948-8132-4b75-922c-ae8cd9980610`

## Regras de preservação
1. Não alterar `main`, Production, o domínio institucional de produção ou credenciais de produção.
2. Não criar, apagar, renomear ou substituir o D1 existente.
3. Não reaplicar migrations/seeds já registradas.
4. Não inserir segredos, tokens, documentos pessoais ou credenciais no Git.
5. Conferir `wrangler d1 migrations list` antes de qualquer nova migration.
6. A migration `0008_business_management_v5_2.sql` foi aplicada exclusivamente ao D1 de homologação em 06/12/2026. Não executar novamente.
7. Todo cadastro de parceiro deve iniciar como pendente; nenhum prestador pode operar sem aprovação documental.
8. Arquivos pessoais/documentos devem permanecer em armazenamento privado, com autorização e URLs temporárias. Não usar pastas públicas.
9. Valores de frete devem ser calculados no servidor e ajustes administrativos devem registrar usuário, valor anterior, novo valor e justificativa.
10. A aplicação da migration não equivale à homologação funcional nem autoriza promoção para Production.

## Escopo V5.2.0
- Interface administrativa em Português Brasil, mantendo chaves internas estáveis.
- CRM: cadastro único de cliente, endereços e histórico de compras.
- Cadastros gerais: fornecedores, transportadoras, parceiros e prestadores.
- Estrutura de portal público "Seja um parceiro WOG".
- Fluxo administrativo de candidatura, documentos, revisão, aprovação, rejeição e suspensão.
- Estruturas para taxistas, motoboys e motoristas particulares, com credenciais e veículos.
- Tabelas de frete local com mínimo inicial de R$ 20,00 em Vitória/ES.
- Estrutura de cotações, atribuição e acompanhamento de entregas.
- Documentação de transporte e despacho.
- Estrutura de contas, contas a pagar/receber e transações gerenciais.
- Permissões granulares e auditoria.

## Banco de dados — migration 0008
Arquivo: `database/migrations-v5/0008_business_management_v5_2.sql`

**Status confirmado:** aplicada no banco remoto `wogcomputer-v5-homologacao` em 06/12/2026.
- Wrangler informou: 1 migration aplicada.
- Migration: `0008_business_management_v5_2.sql`.
- Execução: 45 comandos em 16,18 segundos.
- Consulta posterior: `No migrations to apply!`.
- Não executar novamente e não editar o nome do registro remoto.
- Nenhuma ação foi autorizada ou executada no D1 de produção.

A migration cria estruturas empresariais de fornecedores, parceiros, candidaturas, documentos, credenciais, veículos, transportadoras, tabelas/cotações de frete, entregas, documentos de despacho, financeiro, relacionamento fornecedor-produto e compras. A regra inicial de Vitória/ES grava mínimo de 2000 centavos (R$ 20,00) para táxi, motoboy e motorista particular.

Os campos de CPF/CNPJ, credenciais e placas usam hashes/máscaras nesta estrutura inicial. A camada de aplicação deve criptografar dados completos antes de persistir e usar armazenamento privado para documentos. Não armazenar documentos pessoais em JSON público ou pastas de acesso aberto.

## Implementações desta revisão
- API e interface de fornecedores, vínculo fornecedor/produto e ordens de compra; recebimento parcial/total atualiza estoque e histórico. A interface atual cria ordem inicial de uma variante por vez.
- API e interface de movimentações de estoque com validação de saldo reservado, justificativa, alertas de mínimo e auditoria.
- API e interface administrativa inicial de parceiros: cadastro pendente, consulta, aprovação, reprovação e suspensão. A aprovação exige documentos cadastrados e aprovados.
- API e interface de contas financeiras, lançamentos a pagar/receber e baixa auditada; lançamentos baixados/cancelados não podem ser reabertos por esta rota.
- API de transportadoras e regras locais de frete; consulta e operações de etiquetas Melhor Envio permanecem no módulo de pedidos.
- Painel com consulta de estoque, alertas de mínimo e registro de movimentações.
- Novas permissões V5.2.0 concedidas somente ao perfil Superadministrador.
- Navegação SPA com oito módulos, preservando as rotinas anteriores de produtos, pedidos, usuários e configurações.

## Pendências reais para homologação integrada
- Portal público de parceiros, upload privado e análise documental completa ainda não estão habilitados.
- Completar CRM com ficha detalhada, edição de contatos, notas e acompanhamento comercial.
- Completar a gestão documental e a atribuição de entregas; a aprovação de parceiros permanece bloqueada enquanto não houver documentos registrados e aprovados.
- Completar gestão de itens múltiplos, histórico detalhado de compras e produtos fornecidos.
- Implementar cotação local com origem/destino e distância confiáveis, ajuste auditado e atribuição de entregas; não calcular distância com valor fornecido livremente pelo navegador.
- Completar financeiro com conciliação, extrato, fluxo de caixa consolidado, relatórios e integração sem duplicar transações dos gateways.
- Configurar armazenamento privado de documentos e chaves de criptografia como Secrets antes de qualquer upload documental.
- Executar testes funcionais ponta a ponta com contas e pedidos de teste no Preview, incluindo Mercado Pago e Melhor Envio.

## Validação técnica
- GitHub Actions no commit `d60cbf8339ea9a39709680fadff988558ffa021f`: concluído com sucesso (`Validacao WOG COMPUTER V5.2.0`, run 100).
- A validação automatizada cobre sintaxe JavaScript, scripts inline, schema/seeds em SQLite isolado, integridade referencial, catálogo/variantes, estoque, permissões e verificações estáticas de integrações.
- A validação SQLite não substitui testes reais de D1, Cloudflare Pages, Mercado Pago ou Melhor Envio.
- Preview da branch confirmado como publicado com sucesso no commit `ccbdfe01eb190df209a3201d76ad31a719d0d562`: https://wog-5-2-0-homologacao.wogcomputer-site.pages.dev. Executar o checklist `HOMOLOGACAO-V5.2.0.md` no ambiente publicado antes de considerar a versão pronta.
