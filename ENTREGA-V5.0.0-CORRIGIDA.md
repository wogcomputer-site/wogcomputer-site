> **Nota de versão:** este é um registro histórico anterior à revisão de 29/11/2026. Para o estado atual da integração de pagamentos e das variáveis, consulte `RELATORIO-AUDITORIA-ENTREGA-V5.0.0.md` e `MATRIZ-VARIAVEIS-V5.0.0.md`.

# Entrega WOG COMPUTER V5.0.0 — Correções para homologação

## Conteúdo

Este pacote reúne a base V5 e as correções descritas em `RELATORIO-CORRECOES-V5.0.0-28-11-2026.md`. A pasta `.git` foi intencionalmente excluída do ZIP; isso protege o histórico e evita substituir as referências locais.

## Aplicação no GitHub

1. Faça backup da pasta local atual do projeto.
2. No GitHub, confirme a branch `wog-v5.0.0-homologacao` (não `main`).
3. Extraia o conteúdo deste ZIP para uma pasta limpa de trabalho e compare com a branch atual.
4. Copie os arquivos corrigidos para o checkout local da branch de homologação, preservando arquivos institucionais e arquivos não modificados.
5. Revise `git status` e o diff. Não envie `.dev.vars` nem tokens.
6. Faça commit somente na branch de homologação.

Título de commit sugerido (menos de 50 caracteres):

`Corrige checkout e amplia painel V5`

## Deploy Preview

A integração Cloudflare Pages deve gerar um Preview a partir do commit na branch de homologação. Confirme no detalhe da implantação que a ramificação e o commit são os esperados. O binding `DB` deve continuar apontando exclusivamente para `wogcomputer-v5-homologacao`.

## Migrations e seeds

Não reaplique migrations ou seeds automaticamente. Antes, confira o histórico de migrations e a quantidade de produtos/categorias no D1 Preview. Se as migrations 0001, 0002 e 0003 e os seeds já foram aplicados, não execute novamente o seed dos 119 produtos.

## Secrets

Cadastrar no ambiente Preview pela Cloudflare, nunca no Git:

- `ADMIN_BOOTSTRAP_TOKEN`
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `MP_ACCESS_TOKEN` (token de teste)
- `MP_WEBHOOK_SECRET`
- `MELHORENVIO_TOKEN` (token de homologação)
- `MELHORENVIO_FROM_POSTAL_CODE`

O Cloudinary `cloud name` é identificador da conta e não precisa ser igual ao e-mail de login. Use as três credenciais Cloudinary da mesma conta; o identificador mostrado nas capturas foi `hkumemdt`.

## Validação local

Na raiz do projeto, execute `bash scripts/validate-v5.sh`. O script verifica sintaxe da API, scripts inline e sequência SQL em SQLite isolado. Ele não substitui testes reais no Preview.
