# Inventário de preservação — WOG COMPUTER V5.2.4

**Status:** auditoria e preservação; não autoriza publicação nem execução de migrations.  
**Branch de trabalho:** `wog-v5.2.4`  
**Base de produção auditada:** `main` — commit `0f9e685ef89c3c62496cc99f921ad7e9aaa5a374`.

## 1. Regras obrigatórias

- Manter somente três branches oficiais: `main`, `wog-v5.2.3` e `wog-v5.2.4`.
- `main` é produção; `wog-v5.2.3` é a referência congelada; `wog-v5.2.4` recebe desenvolvimento.
- Não mesclar integralmente branches divergentes sem revisão arquivo a arquivo.
- Não apagar, renumerar, recriar ou reordenar migrations existentes.
- Não executar migrations remotas nem alterar D1 de produção ou homologação durante esta etapa.
- Não publicar alterações em produção sem homologação e autorização expressa.
- Preservar os commits e arquivos listados abaixo antes de remover suas branches de origem.

## 2. Origem A — `wog-erp-producao-v523`

Comparação com `main` em 2026-12-17:
- 25 commits exclusivos na origem.
- 10 commits de `main` ausentes na origem.
- Estado: divergente; **não fazer merge integral**.
- HEAD auditado: `8d1b2c27e64dd9c1210485d8510c3b56f22e245a`.
- Base comum: `e5cf888b7f40e25955fa746e821b9547821db18b`.

### Commits exclusivos identificados

| SHA curto | Assunto |
|---|---|
| `339459c` | Regras locais de frete configuráveis |
| `627c70f` | Desativação do frete externo e checkout local |
| `f93bb06` | Checkout de entrega local |
| `5a08336` | Configuração de tarifas locais |
| `0c0d7f5` | Administração logística para entrega local |
| `2116e8e` | Vinculação de transportadoras ativas às tarifas |
| `19ad515` | Exigir transportadora ativa para regras |
| `22e7ca5` | Remoção de controles externos de etiqueta |
| `acb5764` | Cotação local de uso único |
| `7e50cd5` | Documentação do histórico imutável D1 |
| `e811ee3` | Validação da migration de frete local |
| `f96db7b` | CI para candidato de produção |
| `3cec6f5` | Remoção de ações externas de etiqueta na interface |
| `b28ef15` | Bloqueio de endpoints externos de etiqueta |
| `fb230a6` | Validação dos controles de envio desativados |
| `db31637` | Registro de entregas locais nas operações |
| `2321e37` | Ativação administrativa de transportadoras configuradas |
| `1374ea7` | Plano de implantação controlada |
| `903637f` | Vinculação da cotação ao estado de destino |
| `0fa3bdf` | Correção de validação de status |
| `97b7ac7` | Validador alinhado ao escopo de frete desativado |
| `f9a5ace` | Remoção de asserção DACE obsoleta |
| `4ef732f` | Separação D1 de preview e produção |
| `979ba0b` | Auditoria D1 de produção somente leitura |
| `8d1b2c2` | Auditoria D1 estritamente somente leitura |

### Arquivos exclusivos/modificados identificados

- `.github/workflows/validate-v5.yml`
- `MIGRATIONS-D1-V5.2.0.md`
- `PLANO-IMPLANTACAO-PRODUCAO-V5.2.4.md`
- `admin/index.html`
- `admin/modules-v520.js`
- `database/audits/production_d1_readonly_audit.sql`
- `database/migrations-v5/0010_flexible_freight_rules.sql`
- `functions/api/[[path]].js`
- `loja/checkout/index.html`
- `scripts/validate-v5.sh`
- `wrangler.toml`

### Tratamento obrigatório

1. Revisar os diffs de API, checkout, painel e workflow antes de portar alterações.
2. Revisar `wrangler.toml` para garantir que IDs e bindings de produção e preview estejam corretos.
3. Examinar a migration `0010_flexible_freight_rules.sql` contra o schema real dos dois D1. Não executar nesta etapa.
4. Preservar o script de auditoria de produção como somente leitura.
5. Reimplementar seletivamente as regras locais de frete em V5.2.4, mantendo Mercado Envios e Melhor Envio desativados até homologação específica.

## 3. Origem B — `v3.0.0-homologacao`

Comparação com `main` em 2026-12-17:
- 4 commits exclusivos na origem.
- 156 commits de `main` ausentes na origem.
- Estado: muito divergente; **não fazer merge integral**.
- HEAD auditado: `685ba8614239f6a1f1607dba57528fd6dea67c26`.
- Base comum: `1f36fdd6735bd0be5bf96ce08bc96bf9a4ce54ac`.

### Commits exclusivos identificados

| SHA curto | Assunto |
|---|---|
| `8123c50` | Implantação institucional V3.0.0 em homologação |
| `9c7b9c6` | Remoção de placeholder obsoleto |
| `887691c` | Monitoramento comercial GA4 |
| `685ba86` | Validação do evento generate_lead no GA4 |

### Arquivos exclusivos/modificados identificados

- `CHECKLIST-IMPLANTACAO-v3.0.0.md`
- `CNAME`
- `README.md`
- `RELATORIO-SEO-PERFORMANCE-v3.0.0.md`
- `RELATORIO-TECNICO-WOG-COMPUTER-v3.0.0.md`
- `assets/placeholder.txt`
- `index.html`
- `script.js`
- `styles.css`

### Tratamento obrigatório

1. Aproveitar documentação técnica e checklist como referência.
2. Comparar individualmente os eventos GA4 e alterações de SEO com o site institucional atual.
3. Portar somente melhorias ainda úteis e ausentes na produção.
4. Não substituir `CNAME`, `README.md`, `index.html`, `script.js` ou `styles.css` em bloco sem revisão.

## 4. Ordem de execução da V5.2.4

1. Concluir inventário e preservação dos dois históricos.
2. Validar a configuração de produção e preview sem alterar os bancos.
3. Reproduzir seletivamente as melhorias aprovadas em `wog-v5.2.4`.
4. Implementar OS e orçamentos personalizados.
5. Implementar CRM e comunicação oficial WhatsApp, com consentimento e descadastramento.
6. Revalidar logística, Mercado Envios e Melhor Envio em ambiente de homologação.
7. Integrar financeiro e relatórios.
8. Executar testes de regressão e homologação completa.
9. Promover para `main` somente mediante autorização expressa.

## 5. Critério para remoção das branches antigas

As branches `wog-erp-producao-v523` e `v3.0.0-homologacao` somente poderão ser removidas depois que:
- os commits e arquivos de interesse estiverem preservados em referências permanentes ou incorporados seletivamente;
- as funcionalidades aprovadas tiverem sido portadas e testadas em `wog-v5.2.4`;
- a documentação e o histórico de migrations estiverem preservados;
- não houver dependência de workflow, deployment ou PR.

**Este inventário não declara as funcionalidades homologadas. É um registro de preservação e roteiro de auditoria.**
