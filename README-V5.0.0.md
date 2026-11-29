# WOG COMPUTER V5.0.0 — Loja e painel (homologação)

Este pacote é a versão revisada do projeto WOG-V5-GIT. Ele permanece em homologação: não publicar no domínio de produção nem habilitar credenciais reais antes dos testes finais.

## Documentos desta revisão\n\n- `RELATORIO-AUDITORIA-ENTREGA-V5.0.0.md` — auditoria e limites desta entrega.\n- `MATRIZ-VARIAVEIS-V5.0.0.md` — nomes e tipos exatos das variáveis do Preview.\n- `CONFIGURACAO-GATEWAYS-V5.md` — Mercado Pago Orders, Cloudinary e Melhor Envio sandbox.\n\n## Estrutura principal

- `index.html`, `styles.css`, `script.js`, `assets/` — site institucional; preservar a identidade atual.
- `loja/` — vitrine, carrinho local, checkout e retorno de pagamento.
- `admin/` — acesso administrativo, bootstrap e gestão inicial de produtos.
- `functions/api/[[path]].js` — API Cloudflare Pages Functions.
- `database/migrations-v5/` — migrações exclusivas do D1 V5.
- `database/seeds/` — importação dos 119 produtos (inclui a taxonomia-base) e expansão complementar da taxonomia.
- Relatórios e guias identificados como V4 são documentos históricos; não são configuração ativa da V5.

## D1 V5 — estado conhecido

O banco de homologação `wogcomputer-v5-homologacao` já foi verificado pelo usuário com 119 produtos e 172 categorias. **Não reaplique os seeds** nesse banco populado.

O `wrangler.toml` aponta para o D1 de homologação. Antes de qualquer comando, confira no painel Cloudflare se o nome e o ID continuam sendo exclusivamente os do Preview.

### Migrações

Para um banco V5 novo e vazio, aplicar na ordem:

1. `database/migrations-v5/0001_v5_core.sql`
2. `database/migrations-v5/0002_stock_availability.sql`
3. `database/migrations-v5/0003_payment_method_boleto.sql`
4. `database/migrations-v5/0004_payment_settings_debit_card.sql`
5. `database/seeds/0002_import_119_products.sql` (uma única vez; inclui a taxonomia-base)
6. `database/seeds/WOG_V5.0.0_EXPANSAO_CATEGORIAS_E_NAVEGACAO.sql` (uma única vez)

No D1 já populado, **não reaplique as migrações-base nem os seeds**. Confira o histórico de migrations do D1 Preview e aplique somente as migrations incrementais que estiverem faltando (`0003` e/ou `0004`), respeitando a ordem e fazendo backup. Não executar novamente o seed de 119 produtos.

## Variáveis e segredos — somente ambiente Preview

A lista definitiva e auditada está em `CONFIGURACAO-GATEWAYS-V5.md` e `MATRIZ-VARIAVEIS-V5.0.0.md`.

Variáveis lidas pelo backend V5:
- `ADMIN_BOOTSTRAP_TOKEN` (Secret temporário; remover após criar o Superadministrador)
- `CLOUDINARY_CLOUD_NAME` (Secret)
- `CLOUDINARY_API_KEY` (Secret)
- `CLOUDINARY_API_SECRET` (Secret)
- `CLOUDINARY_FOLDER_PREFIX` (texto: `HOMOLOGACAO`, isola os uploads)
- `MP_ACCESS_TOKEN` (Secret de TESTE)
- `MP_WEBHOOK_SECRET` (Secret de Webhook de TESTE)
- `MELHORENVIO_TOKEN` (Secret)
- `MELHORENVIO_FROM_POSTAL_CODE` (texto; CEP real com 8 dígitos)
- `MELHORENVIO_API_URL` (texto: endpoint sandbox obrigatório nesta branch)

Não cadastrar `MP_PUBLIC_KEY` nem `MP_ENVIRONMENT`: o Checkout Pro via Orders API usa redirecionamento por `checkout_url`, e o código V5 não lê essas variáveis.

Variáveis antigas `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `MASTER_EMAIL`, `MASTER_PASSWORD` e `SESSION_SECRET` não são lidas pelo backend V5 e podem ser removidas do **Preview** após confirmar que esta versão está implantada. Não alterar Production.

Nunca colocar valores reais em arquivos versionados, prints ou mensagens de chat. `.dev.vars.example` contém apenas placeholders e `.dev.vars` está no `.gitignore`.

## Primeiro acesso administrativo

1. Definir `ADMIN_BOOTSTRAP_TOKEN` como Secret no Preview.
2. Abrir `/admin/` no URL Preview.
3. Informar token, nome, e-mail `comercial@wogcomputer.com.br` e senha forte com pelo menos 12 caracteres.
4. Criar a conta e entrar com e-mail e senha.
5. Após confirmar o acesso, remover o Secret `ADMIN_BOOTSTRAP_TOKEN` do Preview.

O bootstrap só cria a primeira conta quando ainda não existe usuário administrativo. Se a tela retornar erro, consultar Cloudflare > Workers & Pages > projeto > Logs/Observability; a API registra detalhes técnicos apenas nos logs do servidor, não no navegador.

## Catálogo e estoque

A vitrine consulta `/api/store/categories` e `/api/store/products`. Produtos com status `ativo` ou `indisponivel` permanecem visíveis. Estoque zero mantém o produto visível, mas sem botão de compra. O estoque é revalidado no servidor durante o checkout.

## Pagamentos e frete

- Checkout Pro do Mercado Pago via **Orders API**: cria `POST /v1/orders`, usa `X-Idempotency-Key`, salva o ID da order remota e redireciona usando `checkout_url`.
- Webhook Mercado Pago: evento **Order (Mercado Pago)**, validação HMAC e consulta server-to-server em `GET /v1/orders/{id}`; chamadas externas de webhook não dependem de cabeçalho `Origin`.
- Pix, crédito, débito e boleto são restritos conforme a modalidade escolhida no checkout; disponibilidade efetiva depende da conta/provedor e deve ser validada individualmente em sandbox.
- Melhor Envio: cotação de frete exige token, CEP de origem e peso/dimensões reais por variante.
- Retirada na loja: opção sem custo.

As migrations `0003` e `0004` ampliam o CHECK da tabela `payments` preservando registros existentes; `0004` também inicializa as configurações de métodos de pagamento.

## Antes de produção

Ainda são necessários testes reais em sandbox, confirmação de webhook, concorrência de estoque, cotação de frete, revisão de dados fiscais e privacidade, notificações por e-mail/WhatsApp, emissão de etiquetas/rastreamento e validação operacional do painel. O painel atual ainda não oferece toda a gestão de pedidos, clientes, financeiro e permissões por interface. Não considerar o pacote pronto para operação comercial integral.
