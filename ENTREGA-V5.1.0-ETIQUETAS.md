# Entrega WOG COMPUTER V5.1.0 — Melhor Envio

## Arquivos alterados nesta entrega
- `functions/api/[[path]].js`: grava o serviço selecionado no pedido; cria o fluxo administrativo de inserção no carrinho, compra, geração, impressão e rastreamento no Melhor Envio Sandbox.
- `admin/index.html`: adiciona formulário de dados fiscais/logísticos e controles do ciclo de etiquetas no módulo Envios; conecta o botão OAuth.
- `database/migrations-v5/0006_shipping_label_workflow.sql`: adiciona `orders.shipping_service_id` e índice de proteção contra múltiplas etiquetas ativas no mesmo pedido.
- `MELHOR-ENVIO-ETIQUETAS-V5.1.0.md`: runbook operacional e dados obrigatórios.
- `MATRIZ-VARIAVEIS-V5.1.0.md`: inclui dados do remetente exigidos pela API.
- `scripts/validate-v5.sh`: validação ampliada para a nova migration e rotas.

## Validação local executada
`bash scripts/validate-v5.sh` aprovado: sintaxe do backend, JavaScript inline do painel/loja/checkout, migrations e seeds em SQLite isolado, 119 produtos, 119 variantes, 172 categorias, integridade referencial, trigger de estoque e referências estáticas do ciclo Melhor Envio.

## O que não foi executado remotamente
Nenhuma migration foi aplicada ao D1 remoto, nenhum deploy foi realizado, nenhum pedido foi criado e nenhuma etiqueta foi comprada. A execução ponta a ponta depende de: migration 0006 no D1 de homologação; cadastro e OAuth do aplicativo Sandbox; configuração dos Secrets e dados do remetente no Preview; pedido de teste pago; CPF/CNPJ, chave NF-e e dimensões reais; saldo na carteira Sandbox.

## Webhook no Melhor Envio Sandbox
Cadastrar `https://<DOMINIO-PREVIEW-DA-BRANCH>/api/melhor-envio/webhook` no aplicativo Sandbox. O endpoint valida `X-ME-Signature` com o segredo do aplicativo e atualiza automaticamente o ciclo de vida. O webhook só notifica etiquetas geradas pelo mesmo aplicativo em que foi configurado.

## Segurança e escopo
- O código bloqueia o host do Melhor Envio em `sandbox.melhorenvio.com.br`.
- Tokens OAuth permanecem criptografados no D1; credenciais e dados sensíveis ficam no Cloudflare Preview, nunca no Git.
- A ação **Comprar** realiza efetivamente o checkout da etiqueta com saldo da conta Sandbox.
- A geração de etiquetas é assíncrona; aguarde a conclusão antes de imprimir.
- A impressão privada pode exigir login na conta Melhor Envio autorizada.
- O endpoint de rastreamento retorna macrostatus; não fornece histórico detalhado da transportadora.
- Não altere o banco nem as variáveis de Production.
