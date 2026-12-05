# WOG COMPUTER V5.1.0 — Evolução da Central de Gestão

**Branch:** `wog-5.1.0-homologacao`  
**Escopo:** pesquisa operacional, fichas detalhadas e visão gerencial  
**Ambiente:** Cloudflare Pages Preview / D1 de homologação existente

## Objetivo

Ampliar a Central de Operações para que o painel permita localizar registros, aplicar filtros, abrir fichas completas e acompanhar indicadores gerenciais com dados reais do banco.

## Implementações

### 1. Visão gerencial
- Faturamento aprovado acumulado, considerando somente pedidos com `payment_status='paid'`.
- Quantidade total de pedidos.
- Ticket médio calculado sobre pedidos pagos.
- Pagamentos pendentes/em processamento.
- Pedidos pagos aguardando expedição.
- Envios em trânsito conforme status local ou do provedor.
- Itens de estoque no mínimo ou abaixo do mínimo cadastrado.
- Tabela mensal de pedidos pagos e faturamento dos últimos seis meses.

### 2. Pesquisa operacional no servidor
A busca é executada no D1 antes do limite de resultados e aceita texto parcial:
- Pedidos: número, cliente, e-mail, status e valor.
- Clientes: nome, e-mail e telefone.
- Pagamentos: pedido, identificador do provedor, gateway, método, status e dados do cliente.
- Envios: pedido, destinatário, e-mail, transportadora, rastreamento e status.
- Estoque: produto, SKU, fabricante e modelo.

A interface oferece envio da pesquisa e filtro de status sobre os resultados carregados. O catálogo de produtos e categorias mantém pesquisa local sobre a listagem integral retornada pelas APIs existentes.

### 3. Fichas detalhadas
- Pedido: dados comerciais, cliente, itens, endereço de destino salvo na compra, pagamento, eventos de pagamento, envio, etiqueta e histórico de rastreamento.
- Cliente: cadastro, endereços e histórico de pedidos.
- Pagamento: dados da transação e eventos registrados.
- Envio: dados da transportadora, endereço de destino e eventos de rastreamento.
- Estoque: posição física, reservada, disponível, dimensões e movimentações registradas.

As fichas são abertas em painel lateral interno, sem navegar para fora do módulo.

### 4. Segurança e integridade
- O endpoint de detalhes valida a permissão de visualização do módulo correspondente.
- Os identificadores são consultados por parâmetros vinculados.
- Nenhuma operação de escrita ou alteração de estoque é realizada pelas novas consultas.
- A origem logística mostra o CEP configurado no ambiente. O endereço completo do remetente depende do cadastro logístico do Melhor Envio e não é inventado.
- Valores de pagamento e vendas são apresentados a partir dos estados persistidos; pedidos não pagos não compõem faturamento aprovado.

## Banco de dados e migrações

Não foi criada nem aplicada migração nesta entrega. As consultas utilizam as tabelas existentes. Não houve comando de escrita no D1 remoto, troca de binding, exclusão de registros ou reaplicação de seeds.

## Arquivos alterados

- `admin/index.html`
- `functions/api/[[path]].js`
- `README-V5.1.0.md`

## Validação pendente no Preview

A gravação no GitHub foi concluída na branch de homologação. A validação de execução deve ocorrer após o deploy do Cloudflare Pages Preview:

1. Executar `bash scripts/validate-v5.sh` em cópia local atualizada da branch.
2. Entrar no painel e confirmar os indicadores da visão geral.
3. Pesquisar pedido, cliente, pagamento, rastreamento, SKU e produto.
4. Abrir fichas de pedido, cliente, pagamento, envio e estoque.
5. Conferir endereço de destino, CEP de origem configurado, eventos, etiqueta e rastreamento.
6. Confirmar que as permissões impedem acesso indevido a cada módulo.
7. Conferir os logs do Worker e erros do navegador.

Os dados das fichas dependem do que foi efetivamente salvo no D1. Campos históricos ausentes em pedidos antigos continuarão identificados como não disponíveis; a tela não deve preencher esses campos por inferência.

## Próxima etapa

Após homologar a Central de Gestão, retomar o teste ponta a ponta do Melhor Envio Sandbox: cotação/serviço salvo, pedido pago, compra da etiqueta, geração, impressão e rastreamento. Não promover para Production antes da aprovação explícita.


## Incremento corretivo — Central de Operações e dashboard gerencial

- A navegação das abas operacionais passou a usar delegação de eventos, evitando perda de eventos quando o painel é reorganizado na estrutura SPA.
- Ao entrar em **Pedidos e operações**, o módulo Pedidos é carregado automaticamente; os demais botões abrem seu respectivo módulo e atualizam o conteúdo.
- A área de resultados apresenta estado de carregamento e mensagem de erro no próprio painel, em vez de permanecer vazia quando uma API recusa a solicitação.
- O atalho **Produtos** mantém a navegação para o cadastro/listagem existente.
- O dashboard ganhou cartões com identidade cromática por indicador, indicador adicional de pedidos pagos e gráfico de faturamento.
- Os indicadores aceitam os períodos Hoje, últimos 7, 30 e 90 dias, últimos 6 meses e todo o período. O servidor valida os períodos permitidos e calcula os totais diretamente no D1.
- O gráfico usa agregação diária nos períodos curtos e mensal nos períodos maiores; o histórico exibido para a opção de todo o período permanece limitado aos últimos 12 meses para manter a leitura do gráfico.
- O estoque crítico continua sendo uma posição atual do inventário, não uma série histórica.

### Arquivos alterados no incremento
- `admin/index.html`
- `functions/api/[[path]].js`

### Integridade e validação
- Nenhuma migration foi criada ou aplicada.
- Nenhum binding, ID ou registro do D1 foi alterado.
- A branch `main`, a Production, o checkout, o Mercado Pago, o Cloudinary e o Melhor Envio permanecem fora do escopo desta alteração.
- A sintaxe do backend e os scripts JavaScript inline do painel, loja e checkout foram verificados após a alteração.
- A validação funcional final depende do Preview: testar cada aba, filtros, fichas, permissões e os valores retornados pelo D1. O deploy e a homologação remota não são declarados como concluídos por este relatório.


## Incremento corretivo — pesquisa em tempo real (05/12/2026)

- A pesquisa dos módulos operacionais passa a consultar o D1 automaticamente durante a digitação, com debounce de 300 ms; o botão Pesquisar/Enter permanece disponível para consulta imediata.
- A busca mantém o filtro de status selecionado ao atualizar os resultados e evita que respostas antigas de requisições concorrentes sobrescrevam a pesquisa mais recente.
- A pesquisa de categorias é vinculada depois da montagem da estrutura SPA. Antes, o campo era criado dinamicamente, mas o listener era registrado antes de o elemento existir, impedindo a filtragem ao digitar.
- A pesquisa local de produtos permanece preservada e o listener recebe verificação de existência do campo.
- Não houve alteração de endpoints, esquema, migrations ou dados do D1 neste incremento.

### Limites e próximos testes obrigatórios
- A correção foi gravada na branch `wog-5.1.0-homologacao`; precisa ser publicada pelo Cloudflare Pages Preview e testada no navegador autenticado.
- A API já contém rotas GET para clientes, pagamentos, envios e estoque. O funcionamento real depende das permissões da conta e da compatibilidade do D1 existente com as colunas consultadas.
- Envios verifica as colunas da migration 0005 e devolve erro explícito se estiverem ausentes. A migration 0006 acrescenta `orders.shipping_service_id`; nenhuma das duas deve ser reaplicada sem conferir o histórico real do D1.
- Pagamentos, Clientes, Estoque e Produtos ainda precisam de teste funcional no Preview, incluindo busca, filtro, ficha detalhada e estados vazios/erro. Não declarar a homologação dessas abas concluída apenas pela existência das rotas.


## Correção adicional — pesquisa instantânea no módulo Categorias (05/12/2026)

- A pesquisa do módulo lateral Categorias foi padronizada para filtrar imediatamente enquanto o usuário digita, sem botão de confirmação.
- O tratamento passou a usar delegação do evento `input` no documento, mantendo a pesquisa funcional mesmo com a movimentação dos painéis pela navegação SPA.
- A pesquisa instantânea de Produtos foi preservada e passou a compartilhar o mesmo tratamento delegado, evitando listeners duplicados.
- Os módulos operacionais continuam usando consulta automática com debounce de 300 ms, conforme correção anterior.
- Alteração restrita ao frontend `admin/index.html`; nenhum endpoint, migration ou dado do D1 foi alterado.

### Validação pendente
Publicar a branch no Cloudflare Pages Preview e confirmar no navegador: digitar parte do nome/slug em Categorias, verificar redução imediata das linhas e contador, limpar o campo e confirmar retorno de todos os registros; repetir em Produtos e nas pesquisas da Central de Operações.


## Correção de foco e digitação — Central de Operações (05/12/2026)

- A consulta automática dos módulos operacionais agora aguarda 600 ms após a última tecla, permitindo concluir a digitação antes de iniciar a busca.
- A atualização dos resultados preserva o valor digitado, o foco do campo e a posição da seleção/cursor.
- O painel não substitui o formulário de pesquisa pelo estado de carregamento durante a requisição; o contador informa quando a consulta está em andamento.
- Respostas antigas são descartadas quando uma nova digitação ou consulta já ocorreu, inclusive no módulo Envios, evitando que resultados atrasados sobrescrevam a pesquisa atual.
- O envio manual pelo Enter continua disponível. O filtro de status e as fichas detalhadas foram preservados.
- Alteração restrita ao frontend administrativo. Nenhum endpoint, migration, binding, configuração do Cloudflare ou dado do D1 foi alterado.

### Validação pendente no Preview
Publicar a branch no Cloudflare Pages Preview e testar digitação contínua, pausa entre palavras, edição no meio do texto, apagar/limpar a pesquisa, Enter, troca entre abas e respostas concorrentes nos módulos Pedidos, Clientes, Pagamentos, Envios e Estoque. A correção foi gravada no GitHub; não declarar a homologação visual/funcional concluída antes desses testes.
