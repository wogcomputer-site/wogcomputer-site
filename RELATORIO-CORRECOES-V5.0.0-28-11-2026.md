> **Nota de versão:** este é um registro histórico anterior à revisão de 29/11/2026. Para o estado atual da integração de pagamentos e das variáveis, consulte `RELATORIO-AUDITORIA-ENTREGA-V5.0.0.md` e `MATRIZ-VARIAVEIS-V5.0.0.md`.

# WOG COMPUTER V5.0.0 — Relatório de correções e entrega

## Base

Pacote de origem: `WOG-V5-GIT-revisado.zip`. Destino previsto: branch `wog-v5.0.0-homologacao`. O site institucional e a branch `main` devem permanecer preservados.

## Correções incluídas

### 1. Bootstrap do Superadministrador
- Adicionado tratamento explícito para falha na gravação em lote do D1.
- Retorno de erro com código `BOOTSTRAP_DB_WRITE_FAILED` e orientação de conferir migrations e binding `DB`.
- O log técnico fica no Cloudflare; nenhum token/senha é exposto na resposta.
- O bootstrap continua exigindo `ADMIN_BOOTSTRAP_TOKEN` e cria hash PBKDF2 da senha.

### 2. Checkout, webhook e estoque
- O webhook não grava mais o evento como concluído antes das mutações do pedido e estoque.
- O evento é registrado após a execução; uma falha intermediária permite que a notificação repetida tente novamente.
- A transição condicional do pedido mantém a baixa de estoque protegida contra repetição concorrente.
- Pedidos pendentes com mais de 30 minutos são expirados e suas reservas liberadas no início do checkout ou webhook.
- Pagamento aprovado após expiração é colocado em `payment_review` e não consome o estoque que já foi liberado.
- Limitação: a expiração é acionada por tráfego (lazy cleanup), não por tarefa agendada em background.

### 3. Cloudinary e cadastro
- Caminho de upload alinhado a `PRODUTOS/<categoria>/<subcategoria>`.
- Descrição completa passa a ser opcional.
- Edição de produtos disponibilizada no formulário usando `PUT /api/products/:id`.
- Ao editar sem selecionar novas imagens, as imagens existentes são preservadas.
- Campos de custo e logística são carregados na edição.
- A API de listagem administrativa retorna categoria principal/subcategoria e dados logísticos para edição.
- Confirmar no Preview que `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` e `CLOUDINARY_API_SECRET` pertencem à mesma conta Cloudinary. O identificador mostrado nas capturas foi `hkumemdt`.

### 4. Painel administrativo
- Incluídas consultas operacionais para pedidos, clientes, pagamentos, envios e estoque.
- Incluída rota de atualização de status para pedidos pagos, com auditoria.
- Incluída edição de produto.
- Limitação: não é um ERP completo. CRUD de categorias, usuários/perfis, permissões, cupons, configurações de loja, emissão de etiqueta e atualização de rastreio permanecem pendentes.

### 5. Experiência da loja
- Navegação de categorias principais passa a ser dinâmica, alimentada pelo D1.
- Acesso administrativo substituído por ícone de chave.
- Incluída visualização de detalhes do produto.
- Criada página `/loja/checkout/` com carrinho, dados do cliente, retirada, cotação Melhor Envio e redirecionamento ao Mercado Pago.
- O preço/estoque continuam validados no servidor; o navegador não é fonte de verdade.

### 6. Documentação e testes
- Atualizado `STATUS-IMPLANTACAO-V5.0.0.md`.
- Este relatório registra alterações e pendências reais.
- Testes locais executados e registrados no status.

### 7. Git e homologação
- O pacote de entrega contém os arquivos do projeto, sem a pasta `.git`, para evitar sobrescrever histórico/refs locais.
- Deve ser extraído sobre uma cópia limpa da branch de homologação, revisado e enviado como commit na própria branch.
- O deploy Preview é feito pela integração Cloudflare Pages já vinculada à branch. Não publicar em `main`.

## Validação realizada

- API: sintaxe JavaScript aprovada.
- Scripts inline de admin, loja e checkout: sintaxe aprovada.
- Migrations V5 e seeds: execução em SQLite isolado aprovada.
- 26 tabelas; 27 categorias principais; 145 subcategorias; 119 produtos e variantes; sem violações de FK.

## Não validado nesta execução

- Login/bootstrap contra D1 remoto.
- Credenciais e upload real no Cloudinary.
- Pagamentos sandbox e webhooks reais.
- Cotação autenticada Melhor Envio.
- Testes visuais cross-browser e dispositivos reais.
- Entrega de e-mail/WhatsApp.

**Conclusão:** pacote corrigido para avançar à homologação técnica, mas não aprovado para produção ou abertura de vendas até completar os testes externos acima.
