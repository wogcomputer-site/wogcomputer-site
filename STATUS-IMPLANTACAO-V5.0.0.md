# WOG COMPUTER V5.0.0 — Status de homologação

**Revisão do pacote:** 28/11/2026  
**Branch de destino:** `wog-v5.0.0-homologacao`  
**Ambiente:** Cloudflare Pages Preview + D1 `wogcomputer-v5-homologacao`  
**Produção:** não alterar nesta etapa.

## Estado do pacote corrigido

- API Pages Functions com autenticação administrativa PBKDF2, sessão persistida no D1 e proteção de origem.
- Bootstrap com retorno diagnóstico controlado para falha de gravação no D1; segredo continua obrigatório.
- Webhook Mercado Pago: evento passa a ser marcado como processado somente após concluir as alterações do pedido/pagamento/estoque; transições condicionais evitam baixa/liberação duplicada.
- Reservas pendentes com expiração preguiçosa após 30 minutos, executada no início de checkout e webhook. Não é cron em segundo plano: pedidos só são varridos quando há uma dessas requisições.
- Pagamento aprovado que chega depois de uma reserva expirada vai para `payment_review`, sem consumir estoque liberado; exige conciliação manual.
- Cloudinary: pastas de produto no padrão `PRODUTOS/<categoria>/<subcategoria>`, compatível com a estrutura visualizada na conta.
- Formulário aceita descrição completa vazia; edição de produto usa endpoint PUT existente e preserva imagens se nenhuma nova imagem for enviada.
- Painel ganhou consultas operacionais de pedidos, clientes, pagamentos, envios e estoque. Atualização de status de pedidos pagos disponível na API.
- Loja ganhou navegação dinâmica das categorias, visualização de detalhes do produto e página de carrinho/checkout com cotação Melhor Envio, retirada e redirecionamento Mercado Pago.

## Testes locais executados nesta revisão

- `node --check functions/api/[[path]].js`: aprovado.
- Scripts JavaScript inline de `admin/index.html`, `loja/index.html` e `loja/checkout/index.html`: aprovados com `node --check`.
- Migrations V5 0001, 0002, 0003 e seeds executados em SQLite isolado: aprovados.
- Banco de teste: 26 tabelas, 172 categorias (27 principais + 145 subcategorias), 119 produtos e 119 variantes.
- `PRAGMA foreign_key_check`: sem violações.

## Pendências para aprovação da homologação

1. Testar bootstrap com secrets e D1 Preview reais; se falhar, capturar `BOOTSTRAP_DB_WRITE_FAILED` e log correspondente.
2. Confirmar Cloudinary com as credenciais da conta cujo cloud name é `hkumemdt`; não colocar segredo no Git.
3. Executar pagamentos Pix, cartão e boleto em sandbox e validar notificações repetidas, status tardios e reembolsos.
4. Testar Melhor Envio com token de homologação e conferir peso/dimensões de cada SKU; a API recusa cotação se faltarem medidas.
5. Validar checkout em celular, CEPs diferentes, retirada e indisponibilidade por estoque zero.
6. O painel operacional entregue nesta revisão contém consultas de pedidos/clientes/pagamentos/envios/estoque; ainda não inclui CRUD completo de categorias, perfis/permissões, cupons, configurações e emissão de etiquetas/rastreio.
7. A expiração de reservas é lazy (checkout/webhook), não agendada em background. Para expiração mesmo sem tráfego, instalar um Worker separado com Cron Trigger após homologar.
8. Revisar LGPD, dados fiscais, política de troca/devolução, e-mails/WhatsApp transacionais e conteúdo comercial antes da abertura de vendas.

## Banco e segurança

Não reaplicar migrations ou seeds no D1 sem conferir o histórico e as tabelas existentes. Não executar seed de 119 produtos novamente se os produtos já estiverem presentes. Usar apenas secrets no ambiente Preview: `ADMIN_BOOTSTRAP_TOKEN`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `MELHORENVIO_TOKEN` e `MELHORENVIO_FROM_POSTAL_CODE`. `MELHORENVIO_API_URL` é opcional.

O cloud name não é e-mail: é o identificador da conta Cloudinary. O e-mail de login Cloudinary pode ser diferente do e-mail comercial WOG COMPUTER.

## Regra de publicação

Este pacote é para a branch de homologação. Não fazer merge para `main`, não configurar domínio de produção e não substituir credenciais de teste por produção até concluir os testes pendentes.


## Atualização de implementação — pacote de evolução administrativa

- Incluída migration incremental `0004_payment_settings_debit_card.sql` para aceitar cartão de débito na tabela de pagamentos, preservar registros existentes e inicializar configurações de pagamento.
- Bootstrap passa a criar o perfil de sistema denominado Superadministrador.
- API inclui leitura/gravação de habilitação de Pix, cartão de crédito, cartão de débito e boleto; o checkout valida a modalidade habilitada no servidor.
- Painel inclui interface inicial para criação de perfis com permissões por checkbox, criação de usuários e bloqueio/reativação, além de controles dos meios de pagamento.
- O campo textual fabricante recebe `WOG COMPUTER` como contingência quando não informado; dados numéricos de preço, estoque, peso e dimensões não recebem valores fictícios.
- A migration atualiza fabricante vazio ou `A definir` para `WOG COMPUTER`, sem alterar preço, SKU, estoque ou especificações técnicas.
- Validação local isolada: 119 produtos, 119 variantes, 172 categorias e `PRAGMA foreign_key_check` sem violações após migrations/seeds e migration 0004.
- Ainda requer homologação no Cloudflare Preview e testes com credenciais sandbox reais; não publicar em produção.


## Revisão adicional — 29/11/2026 (Orders API e matriz de variáveis)

O ZIP atualizado de homologação foi revisado novamente. O backend agora usa Checkout Pro via Orders API (`POST /v1/orders`, `GET /v1/orders/{id}`) em vez da Preferences API. O webhook deve receber o evento **Order (Mercado Pago)** e validar HMAC antes de consultar a order.

Também foram adicionados:
- `CLOUDINARY_FOLDER_PREFIX` para separar uploads Preview em `HOMOLOGACAO/PRODUTOS/...`;
- validação estrita do endpoint sandbox Melhor Envio na branch de homologação;
- `.gitignore` e `.dev.vars.example` sem valores secretos;
- matriz definitiva em `MATRIZ-VARIAVEIS-V5.0.0.md`;
- relatório completo em `RELATORIO-AUDITORIA-ENTREGA-V5.0.0.md`.

A lista de variáveis antigas sem uso no backend V5 é: `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `MASTER_EMAIL`, `MASTER_PASSWORD` e `SESSION_SECRET`. Remover somente do Preview, depois de confirmar o deploy desta revisão. `ADMIN_BOOTSTRAP_TOKEN` deve permanecer até o primeiro Superadministrador ser criado e testado; depois pode ser removido.

Validação local repetida: sintaxe API e scripts inline aprovados; migrations 0001–0004 e seeds em SQLite isolado aprovados; 119 produtos, 119 variantes, 172 categorias; integridade referencial sem violações; endpoint Preferences API legado removido.

**Status:** pacote atualizado para iniciar homologação externa. Ainda não testado contra as contas remotas e não aprovado para produção.
