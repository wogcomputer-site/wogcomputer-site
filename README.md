# WOG COMPUTER — Plataforma em evolução V5.3.0

**Estado:** V5.2.5 em revisão/homologação; V5.3.0 em desenvolvimento isolado; não publicada em produção.  
**Branch de desenvolvimento V5.3.0:** `wog-v5.3.0-homologacao`  
**Documento mestre V5.3.0:** [DOCUMENTACAO-MESTRE-V5.3.0.md](DOCUMENTACAO-MESTRE-V5.3.0.md)  
**Branch de integração:** `wog-v5.2.5-production-integration`  
**Pull Request:** [#11 — V5.2.5 Área do Cliente, CRM independente e identidade visual](https://github.com/wogcomputer-site/wogcomputer-site/pull/11)  
**Documento principal:** [DOCUMENTACAO-MESTRE-V5.2.5.md](DOCUMENTACAO-MESTRE-V5.2.5.md)

## Objetivo desta versão

A V5.3.0 evolui o marketplace para modelo híbrido, reutilizando fornecedores e produtos de fornecedores já existentes. O plano e o estado da implantação estão documentados em `DOCUMENTACAO-MESTRE-V5.3.0.md`.



Consolidar Área do Cliente, cadastro e autenticação, recuperação de senha, consentimentos, verificação de e-mail, eventos de WhatsApp, CRM Omnichannel, permissões independentes, identidade visual e documentação operacional, preservando a base institucional e os dados comerciais existentes.

## Estado atual e regras de segurança

- A PR #11 está aberta e não foi mesclada.
- A branch foi construída diretamente sobre `main`, com portabilidade seletiva dos arquivos da entrega V5.2.5.
- CI anterior aos ajustes finais passou; executar novamente após os commits desta revisão.
- Nenhuma migration de produção foi aplicada por esta entrega.
- D1 Preview: migrations 0010–0016 aplicadas; Wrangler retornou `No migrations to apply` em 28/12/2026.
- D1 Production: migrations 0010–0016 pendentes; compatibilidade de schema e backup verificável são gates obrigatórios antes de qualquer aplicação.
- Não publicar, mesclar ou alterar Production sem homologação funcional, backup verificável, plano de rollback e autorização expressa.
- Preservar catálogo, clientes, pedidos, pagamentos, estoque, integrações e o número WhatsApp da Cloud API terminado em 9719.
- O contato público comercial é +55 27 99666-0570; não confundir esse telefone com o número atualmente integrado à Cloud API.

## Documentos vigentes

1. [Documento Mestre V5.2.5](DOCUMENTACAO-MESTRE-V5.2.5.md) — escopo, status, preservações, migrations, secrets, matriz de homologação e release.
2. [Área do Cliente e CRM V5.2.5](DOCUMENTACAO-AREA-CLIENTE-V5.2.5.md) — fluxos, endpoints, tabelas, migrations e limites conhecidos.
3. [Configuração de gateways](CONFIGURACAO-GATEWAYS-V5.md) — variáveis de integração e separação Preview/Production.
4. [Validação automatizada](scripts/validate-v5.sh) — verificações estáticas e testes com banco SQLite isolado.

## Comandos de validação local

Na raiz do repositório:

```bash
bash scripts/validate-v5.sh
```

A validação usa banco SQLite isolado. Ela não substitui a homologação funcional e não altera o D1 remoto.

Antes de aplicar migrations, conferir os históricos:

```bash
npx wrangler d1 migrations list wogcomputer-v5-homologacao --remote --env preview
npx wrangler d1 migrations list wogcomputer-loja-v4 --remote
```

Não executar `migrations apply` sem revisar o banco-alvo e confirmar exatamente quais migrations estão pendentes.

## Histórico e preservação documental

A documentação anterior da V5.1.0 foi preservada em [README-HISTORICO-V5.1.0.md](README-HISTORICO-V5.1.0.md). Documentos de versões anteriores permanecem como registros históricos e não devem ser tratados como estado atual quando divergirem do Documento Mestre V5.2.5.

## Identificação da versão

O painel administrativo e o CRM devem exibir explicitamente **ERP V5.2.5**. A versão institucional do site público segue seu versionamento próprio e não deve ser confundida com a versão do ERP.


## Experiência de comércio V5.2.5

A branch de integração também inclui a evolução do carrinho persistente D1, identificação do cliente na vitrine, mesclagem de carrinho visitante/conta, checkout pré-preenchido para cliente autenticado, favoritos e autoatendimento de pedidos.

- Carrinho: GET|PUT|DELETE /api/store/cart
- Pedidos: GET /api/customer/orders e /api/customer/orders/:orderNumber
- Favoritos: GET|POST /api/customer/wishlist e DELETE /api/customer/wishlist/:variantId
- Páginas: /minha-conta/pedidos/ e /minha-conta/favoritos/
- Migration aditiva: 0016_customer_commerce_experience.sql

A migration 0016 já está aplicada no Preview. Os fluxos de carrinho persistente, mesclagem, pedidos e favoritos ainda precisam de homologação funcional integrada. A lista de recursos planejados não significa que pagamentos adicionais, campanhas, avaliações, devoluções ou integrações com marketplaces estejam ativos. Consulte o Documento Mestre e a documentação da Área do Cliente para os gates de homologação.
