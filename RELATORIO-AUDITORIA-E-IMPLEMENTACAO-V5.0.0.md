> **Nota de versão:** este é um registro histórico anterior à revisão de 29/11/2026. Para o estado atual da integração de pagamentos e das variáveis, consulte `RELATORIO-AUDITORIA-ENTREGA-V5.0.0.md` e `MATRIZ-VARIAVEIS-V5.0.0.md`.

# WOG COMPUTER V5.0.0 — Auditoria e implementação incremental

Data da revisão: 28/11/2026  
Destino: branch `wog-v5.0.0-homologacao`  
Banco configurado no pacote: D1 `wogcomputer-v5-homologacao`  

## 1. Preservação institucional

Foram preservados sem alteração os arquivos centrais do site institucional (`index.html`, `styles.css`, `script.js`, `sitemap.xml`, `robots.txt` e diretório `assets/`). As alterações visuais foram limitadas à loja e ao painel administrativo.

## 2. Implementações incluídas

- Bootstrap cria o perfil de sistema **Superadministrador** com permissões administrativas completas previstas nas rotas atuais.
- Painel administrativo ganhou gestão inicial de usuários: criar usuário, atribuir perfil e bloquear/reativar contas.
- Painel ganhou criação de perfis personalizados com permissões granulares por checkboxes.
- API ganhou consulta de permissões e criação/edição de perfis personalizados.
- A atribuição do perfil protegido de Superadministrador ficou restrita a um usuário que já possua esse perfil.
- Painel ganhou controles para habilitar/desabilitar Pix, cartão de crédito, cartão de débito e boleto.
- Checkout consulta as formas habilitadas e a API valida novamente a configuração no servidor.
- Migration incremental `0004_payment_settings_debit_card.sql` amplia o CHECK de `payments` para incluir cartão de débito, preservando os registros existentes, cria a configuração padrão e atualiza fabricante vazio/indefinido para `WOG COMPUTER`.
- O cadastro de produto usa `WOG COMPUTER` como valor de contingência para fabricante quando não informado. Campos numéricos e dados logísticos não recebem valores fictícios.
- Loja ganhou link clicável de WhatsApp e e-mail no rodapé e ícone estático de retorno ao topo no rodapé (não flutuante).
- Ícone de chave amarela de acesso administrativo já existente foi preservado.

## 3. Catálogo e banco

O pacote contém seed de 119 produtos e taxonomia expandida. Em teste SQLite isolado, migrations e seeds produziram:

- 119 produtos
- 119 variantes
- 172 categorias
- `PRAGMA foreign_key_check`: sem violações

O seed mantém SKU e preços existentes. O fabricante sem definição factual recebe `WOG COMPUTER`, conforme orientação do projeto. Campos opcionais de descrição permanecem vazios quando não há conteúdo real. Peso e dimensões não são inventados: a cotação Melhor Envio depende de medidas reais por variante.

## 4. Validações locais executadas

- `node --check` na API Pages Functions: aprovado.
- `node --check` nos scripts inline do painel, loja e checkout: aprovado.
- Migrations 0001–0004 e seeds executados em SQLite isolado: aprovado.
- Verificação de chaves estrangeiras: sem violações.

## 5. Pendências que exigem ambiente Cloudflare/provedores

Estas verificações não podem ser concluídas apenas com os arquivos locais:

1. Confirmar o histórico de migrations no D1 Preview antes de aplicar a migration 0004. Não reaplicar 0001–0003 nem os seeds no banco já populado.
2. Confirmar bootstrap do Superadministrador no Preview com `ADMIN_BOOTSTRAP_TOKEN` e depois remover esse secret.
3. Testar criação de usuários, perfis, permissões e bloqueio com sessão real.
4. Testar Pix, crédito, débito e boleto em sandbox; a disponibilidade de cada modalidade depende da conta e dos recursos efetivos do Mercado Pago.
5. Testar Melhor Envio com token de homologação. Os 119 produtos não possuem peso e dimensões cadastrados no seed; preencher esses dados reais antes de oferecer frete para cada SKU.
6. Validar Cloudinary, e-mails/WhatsApp transacionais, LGPD, dados fiscais, política de troca/devolução e testes em dispositivos móveis.
7. Executar testes de regressão do site institucional no Preview.

## 6. Regra de publicação

Este pacote é de homologação. Não publicar em domínio de produção, não fazer merge para `main` e não substituir credenciais de teste por produção antes da aprovação formal dos testes.
