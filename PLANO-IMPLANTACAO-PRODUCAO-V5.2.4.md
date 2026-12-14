# Plano de implantação segura — WOG COMPUTER V5.2.4

**Data de referência:** 14/12/2026  
**Repositório:** `wogcomputer-site/wogcomputer-site`

## Ambientes confirmados

### Produção — Cloudflare Pages
- Projeto: `wogcomputer-site`
- Ambiente: Production
- Binding: `DB`
- D1: `wogcomputer-loja-v4`
- Database ID: `291d2142-d900-4b3c-bae3-d7efa25167db`

A associação foi confirmada pela captura do painel Pages → Settings → Production → D1 bindings enviada em 14/12/2026. A captura comprova o binding configurado, mas não comprova por si só que o schema V5.2.3 já exista no banco.

### Homologação — Cloudflare Pages Preview
- D1: `wogcomputer-v5-homologacao`
- Database ID: `363c0948-8132-4b75-922c-ae8cd9980610`
- Branch de código atual: `wog-5.2.3-homologacao`

## Política de branches

Objetivo final: manter somente:
1. `main`: ERP publicado em produção.
2. `wog-transportadoras-futuro`: cópia preservada da linha V5.2.3 com Melhor Envio para concluir e Mercado Envios para futura integração.

Não excluir branches antigas até que a versão candidata esteja integrada, os testes estejam aprovados e os pontos de recuperação estejam confirmados.

## Escopo da produção inicial

- Loja, catálogo, carrinho, estoque, checkout e pagamentos Mercado Pago.
- Retirada na loja.
- Entrega local por transportadoras e parceiros cadastrados, com cálculo interno configurável.
- Melhor Envio e Mercado Envios desabilitados no checkout de produção nesta fase.
- Pedidos de homologação são fictícios e não serão copiados para produção.

## Logística flexível — migration 0010

Arquivo: `database/migrations-v5/0010_flexible_freight_rules.sql`.

A migration adiciona modelos de cálculo (fixo, por distância, por peso, combinações e região), valor fixo, distância configurada, vínculo opcional com transportadora, rótulo de serviço, ativação explícita no checkout, referência da cotação no pedido e expiração da cotação.

Todas as regras existentes ficam com `checkout_enabled=0` por padrão. Nenhuma tarifa antiga passa a ser oferecida automaticamente.

A migration foi validada isoladamente em SQLite com tabelas-base representativas. Ainda não foi executada no D1 remoto.

## Bloqueios obrigatórios antes de Production

1. Consultar o schema real de `wogcomputer-loja-v4` (tabelas, colunas e histórico `d1_migrations`) somente leitura.
2. Comparar o schema de produção com todas as migrations V5.2.x. Não executar migrations às cegas.
3. Fazer backup/exportação verificável do D1 de produção antes de qualquer alteração.
4. Confirmar que as variáveis/Secrets de Production do Mercado Pago são credenciais reais de produção, sem expor valores.
5. Confirmar Cloudinary de produção e prefixo de armazenamento de produção, sem reutilizar prefixos de homologação.
6. Implementar e testar checkout local no Preview; validar re-cotação no servidor, validade de cotação, vínculo com pedido e preço em centavos.
7. Executar testes de compra, webhook, idempotência, estoque, cancelamento/estorno e painel.
8. Promover código e configurar binding Production somente após todos os itens anteriores.

## Regra de segurança para D1

Não executar `DROP`, `DELETE`, `ALTER`, `wrangler d1 migrations apply` nem excluir bancos antigos antes da auditoria de schema, dependências e backup. Não alterar nem copiar pedidos, pagamentos, clientes ou estoque entre ambientes automaticamente.

## Status desta revisão

- [x] Confirmado D1 de Production pelo binding no painel Pages.
- [x] Confirmado D1 de Preview/homologação.
- [x] Preservada a branch `wog-transportadoras-futuro`.
- [x] Criada migration aditiva 0010 para regras flexíveis.
- [x] Incluída migration 0010 no validador isolado.
- [x] Testada sintaxe SQL da migration em SQLite isolado.
- [ ] Implementar rotas de cotação local e revalidação no checkout.
- [ ] Implementar configuração completa da calculadora no painel.
- [ ] Executar validação completa do projeto e CI.
- [ ] Auditar schema e backup do D1 Production.
- [ ] Publicar ERP na `main`.
- [ ] Limpar branches antigas e bancos legados após validação de dependências.
