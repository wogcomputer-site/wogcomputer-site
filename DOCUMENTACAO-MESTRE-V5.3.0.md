# WOG COMPUTER V5.3.0 — Marketplace Híbrido e Dropshipping

**Status:** marketplace híbrido em homologação; migration 0018 aplicada no Preview conforme confirmação do responsável; migrations 0019 a 0023 integradas ao código e sem confirmação de aplicação remota no Preview. Não publicado em produção.  
**Branch:** `wog-v5.3.0-homologacao`  
**Base:** HEAD da branch `wog-v5.2.5-production-integration` no momento da criação.  
**Escopo aprovado:** marketplace híbrido; fornecedores nacionais e internacionais; arquitetura orientada a API; catálogo geral.

## 1. Objetivo

Evoluir o marketplace existente para comercializar produtos próprios e produtos fornecidos por parceiros, sem criar um segundo ERP ou duplicar o cadastro de fornecedores.

## 2. Reutilização obrigatória

A V5.2.0 já possui:
- `suppliers`: cadastro e situação dos fornecedores;
- `supplier_products`: vínculo entre fornecedor, produto, variante, SKU, custo e prazo;
- `purchase_orders` e `purchase_order_items`: compras e recebimento de mercadoria;
- permissões administrativas de fornecedores;
- módulo administrativo e trilha de auditoria.

A V5.3.0 estende essas estruturas. Não criar tabelas duplicadas para fornecedores, produtos de fornecedores ou ordens de compra tradicionais.

## 3. Migration 0018

Arquivo: `database/migrations-v5/0018_supplier_dropshipping_foundation.sql`.

A migration:
- classifica fornecedores como tradicionais, dropshipping ou híbridos;
- amplia o vínculo fornecedor/produto com IDs externos, SKU, moeda, estoque remoto, buffer e estado de sincronização;
- cria registros de integrações sem armazenar credenciais;
- cria histórico de sincronização e snapshots de estoque/preço;
- cria subpedidos por fornecedor, com chave idempotente;
- cria itens dos subpedidos e recepção durável de webhooks;
- cria permissões específicas para integrações e fulfillment, concedidas inicialmente apenas ao Superadministrador.

**Estado confirmado pelo responsável em 31/12/2026:** a migration 0018 já foi aplicada no D1 Preview. Não reaplicar nem solicitar nova conferência das migrations 0017/0018. A migration 0019 permanece integrada ao código; a 0020 acrescenta o catálogo comercial e o documento de proposta. Aplicar somente as migrations pendentes no Preview, após sincronizar a branch de homologação.

## 4. Segurança e operação

- Nenhuma API key, access token, refresh token ou segredo será armazenado em D1, Git ou frontend.
- Credenciais serão armazenadas em Cloudflare Secrets/Bindings, isoladas por ambiente.
- O backend será responsável por chamar APIs de fornecedores.
- Webhooks precisam de validação de assinatura/autenticidade, deduplicação e processamento idempotente.
- Pedidos externos só poderão ser enviados após confirmação de pagamento e revalidação de preço/estoque.
- Falha de sincronização ou estoque desatualizado deve bloquear ou encaminhar o produto para revisão, conforme política definida.
- Carrinho não reserva estoque.
- Um pedido do cliente pode gerar vários subpedidos de fornecedores, preservando o pedido principal.
- O fluxo de compra internacional precisa considerar câmbio, frete, tributos, importação, prazos e política de devolução.

## 5. Conectores

### CJdropshipping
Candidata técnica inicial. A documentação oficial da API V2 descreve autenticação, consulta de produtos/variantes/estoque, criação e consulta de pedidos e rastreamento. Antes de produção, obter credenciais da conta, validar limites, saldo, fluxo de pagamento, logística para o Brasil e testar em Sandbox.

### Dropify
Candidata nacional. O site oficial mantém um programa Seja um Integrador, descreve uma API JSON/REST com pedidos, frete, estoque por usuário, preços, produtos/categorias, notas fiscais, etiquetas e webhooks, e informa que a homologação exige cadastro de desenvolvedor, CNPJ válido, portfólio e termo de homologação. A página oficial informa que não há custo de uso da integração para o integrador, mas o lojista possui condições comerciais próprias. A WOG deverá solicitar homologação e receber documentação técnica/credenciais antes de implementar chamadas. Até a aprovação, o conector permanece em estado awaiting_access; não implementar chamadas baseadas em endpoints presumidos.

### Adaptadores
Cada fornecedor terá adaptador isolado com operações padronizadas: autenticar, consultar catálogo, consultar variante/estoque/preço, calcular frete quando disponível, criar pedido, consultar status, consultar rastreio e processar webhook. O marketplace não dependerá de payloads específicos do fornecedor.

## 6. Primeira entrega de software (30/12/2026)

- Migration 0018: aplicada no D1 Preview conforme confirmação expressa do responsável do projeto em 31/12/2026; não reaplicar. O CI também valida a sequência de migrations em SQLite isolado.
- API administrativa protegida por permissões: listar/criar integrações, pausar/alterar estados não conectados, consultar execuções de sincronização e consultar subpedidos/fulfillment.
- Cadastro de fornecedores passou a expor modelo tradicional/dropshipping/híbrido, país, moeda e modo de fulfillment.
- Painel administrativo de fornecedores recebeu preparação de integrações, histórico de sincronizações e visão de subpedidos.
- O painel não guarda credenciais. A integração CJ possui teste real de autenticação via Secret `CJ_DROPSHIPPING_API_KEY` no Preview e consulta somente leitura do catálogo V2 com filtro de estoque no Brasil. A consulta não importa produtos nem sincroniza estoque/preços. Dropify permanece aguardando homologação de acesso; nenhum envio de pedido ou pagamento a fornecedor está habilitado.
- CI: validação estática e banco SQLite isolado concluídos com sucesso no commit `81db92c3feccabc538fd472354ee69b0ceebc01d`. Uma correção adicional de interface foi registrada no commit posterior `b9b4f3facf5955944659df513f2fd7433b21551b`; sua execução CI deve ser acompanhada separadamente.

## 7. Etapas de implantação

1. Continuar a auditoria funcional da V5.3.0 sobre a base já implantada, sem repetir a migration 0018.
2. Aplicar a migration 0019 no D1 Preview com backup verificável e executar testes funcionais dos módulos comerciais.
3. Homologar catálogo público, solicitação de orçamento, propostas, contratos e ordens de serviço com clientes de teste.
4. Continuar o adaptador CJ em Sandbox, incluindo sincronização controlada, mapeamento de variantes e validação de estoque/preço.
5. Solicitar/acompanhar homologação oficial da Dropify.
6. Implementar e homologar fila assíncrona, retentativas, webhooks e observabilidade de fulfillment.
7. Homologar checkout híbrido de pedido único com grupos de entrega independentes, split de fulfillment, cancelamentos, devoluções, rastreamento e conciliação financeira.
8. Revisar segurança, LGPD, obrigações fiscais e contratos de fornecedores.
9. Planejar promoção seletiva para produção, com backup, rollback e autorização específica.

## 8. Estado de bancos e limitações de auditoria

O histórico anterior da PR #11 e dos documentos V5.2.5 ficou desatualizado após a implantação confirmada das migrations 0017 e 0018 no Preview pelo responsável do projeto. Não usar esses registros antigos para solicitar novamente conferências já realizadas. A aplicação da 0019 no Preview será registrada após sua execução no ambiente Cloudflare. A Production permanece isolada e não deve receber essas migrations durante esta etapa.

## 9. Proteções de release

- Não alterar `main`, D1 Production, domínio público, pagamentos ou secrets de Production nesta etapa.
- Não mesclar nem encerrar a PR #11 como parte automática da V5.3.0.
- Preservar a integração WhatsApp atual terminada em 9719.
- Não executar migrations remotas sem backup verificável, histórico conferido e autorização específica.
- CI verde e testes SQLite não substituem homologação funcional com fornecedores e pagamentos Sandbox.


## 10. Módulos comerciais — Migration 0019 (31/12/2026)

Branch de implementação: `wog-v5.3.0-servicos-comerciais`. PR #12 foi validada e integrada à branch `wog-v5.3.0-homologacao`.

A migration `0019_services_commercial_operations.sql` acrescenta:
- `wog_services`: catálogo de serviços com categoria, preço fixo, orçamento ou ambos, modalidade remota/presencial/híbrida e ativação;
- `service_quote_requests`: solicitações públicas e administrativas, vinculáveis a clientes existentes;
- `service_proposals`: propostas comerciais numeradas, com validade, valor e status;
- `service_contracts`: contratos mensais, anuais ou de pagamento único, com datas, vencimento, renovação, SLA e status;
- `service_orders`: ordens de serviço com cliente, serviço, contrato/proposta, prioridade, agendamento, responsável e execução;
- permissões separadas para catálogo, orçamentos/propostas, contratos e ordens de serviço.

A API inclui consulta pública do catálogo e envio de solicitação de orçamento; rotas administrativas protegidas por permissão para cadastrar/ativar serviços, administrar solicitações, criar/atualizar propostas, contratos e ordens de serviço. O novo módulo administrativo consulta os clientes existentes, sem duplicar cadastros. A página pública `/servicos/` consome o catálogo e envia solicitações à API.

Contratos são registros comerciais com periodicidade e renovação cadastradas. A migration não cria cobranças recorrentes automáticas nem presume que o gateway atual suporte assinatura. A integração de faturamento deve respeitar os recursos efetivamente homologados do gateway e o financeiro existente.

O CI executa verificação de sintaxe JavaScript e aplica todas as migrations, inclusive 0019, em SQLite isolado com verificação de integridade referencial. A aprovação do CI não substitui a aplicação controlada de 0019 no D1 Preview nem os testes funcionais de interface/API.


## 11. Catálogo comercial oficial e propostas imprimíveis — migration 0020

Arquivo: `database/migrations-v5/0020_services_catalog_proposal_document.sql`.

### Catálogo oficial de serviços
- Fonte: `Tabela_Comercial_Servicos_WOG_COMPUTER_2026.xlsx`, aba **TABELA DE SERVIÇOS**.
- Total: 184 serviços em 16 categorias.
- 168 serviços com preço mínimo, recomendado e máximo.
- 16 serviços sob consulta, sem preço fixo.
- Os três níveis de preço são preservados em centavos nas colunas `min_price_cents`, `recommended_price_cents` e `max_price_cents`.
- `price_cents` recebe inicialmente o preço recomendado para os serviços com preço definido; os serviços sob consulta ficam sem preço.
- Código, unidade de cobrança, recorrência e observações comerciais são preservados.
- Importação administrativa idempotente por código do serviço, sem duplicar registros.
- Arquivo de origem compactado: `assets/data/wog-services-catalog-v530.deflate.txt`.

### Propostas comerciais
- A tabela `service_proposal_items` guarda cada serviço, unidade, quantidade, preço unitário, desconto, subtotal e observações.
- O total é calculado no backend a partir dos itens, não confiado ao navegador.
- A proposta mantém vínculo opcional com cliente existente e solicitação de orçamento.
- O documento `/admin/proposta.html?id=...` usa o logotipo institucional `/assets/logo-wogcomputer.webp`, nome, endereço, telefone, e-mail, site, cliente, número da proposta, itens, total, validade e condições.
- O botão **Imprimir / Salvar PDF** usa a impressão do navegador, permitindo salvar como PDF sem dependência de biblioteca externa.
- Assinatura PNG opcional (até 2 MB), enviada ao Cloudinary com pasta isolada pelo prefixo do ambiente. Se não houver imagem, o documento mantém o espaço em branco para assinatura posterior pelo gov.br.
- A assinatura fica vinculada à proposta por `signature_image_url`; não armazenar arquivos de assinatura no Git, D1 ou frontend como credenciais.

### Limites e segurança
- O módulo de catálogo e propostas é exclusivo do painel autenticado e respeita a permissão `service_quotes` / `services`.
- Não altera a `main`, produção, D1 Production, pagamentos ou número WhatsApp.
- Não automatiza cobrança recorrente; a proposta é um documento comercial e o contrato permanece no módulo existente.


## 12. Importação controlada CJdropshipping e precificação — homologação

- O teste de frete CJ para produto real e destino brasileiro foi realizado anteriormente; não repetir autenticação, consulta global, detalhes/variantes nem cotação de frete como pré-requisitos.
- Produto usado no teste anterior: CJPB1102964, duas variantes Black/Grey 80x40x2cm, preço informado de US$ 7,33 e inventário CN consultado.
- A cotação anterior retornou opções como CJPacket BR Sensitive (US$ 20,94), Eub Special Line (US$ 22,25), Latin America Cream (US$ 22,94), Postal (US$ 25,12) e PostNL (US$ 29,09). Os valores são referências da cotação registrada e não devem ser tratados como frete atual garantido.
- A interface de detalhes CJ permite selecionar variantes, selecionar a opção de frete cotada, escolher uma categoria existente da WOG e informar câmbio USD/BRL e margem bruta desejada.
- A prévia calcula custo estimado (produto + frete total selecionado) convertido para BRL e preço sugerido pela fórmula de margem bruta: custo / (1 - margem).
- A rota autenticada POST /api/admin/supplier-integrations/:id/products/:productId/import importa somente variantes selecionadas, consulta novamente os detalhes oficiais da CJ, cria produto/variantes e vínculo em supplier_products, registra custo, moeda, estoque remoto e identificadores externos.
- A importação é idempotente por fornecedor + produto externo + variante externa; não duplica vínculos já existentes.
- Produtos importados ficam inicialmente com status indisponivel, estoque local zero e dropship_enabled=0. Não são publicados/ativados automaticamente nem autorizados para fulfillment automático.
- O fluxo não altera estoque local, não reserva estoque no carrinho e não envia pedidos à CJ. Sincronização de estoque, ativação comercial, tributos/tarifas, revisão de margem e fulfillment permanecem etapas posteriores.
- Foi implementada na homologação a ação administrativa `Sincronizar estoque remoto` para integrações CJ conectadas. A rotina consulta os detalhes oficiais por produto importado, confere a variante externa e o país de origem registrado, atualiza somente `supplier_stock_quantity`, `supplier_stock_status`, `last_stock_sync_at` e `sync_status`, e grava snapshots em `supplier_inventory_snapshots`.
- A sincronização não altera `product_variants.stock_quantity`, não ativa/publica produtos, não reserva estoque e não envia pedidos. Se a CJ não confirmar a variante/estoque no armazém de origem, o vínculo fica `stale`/`error` e a quantidade anterior é preservada. A execução é registrada em `supplier_sync_runs` e na auditoria; até 20 produtos externos por execução, com pendências sinalizadas para nova execução.
- O câmbio e a margem são informados pelo operador; o cálculo não inclui automaticamente tributos, tarifas de pagamento, despesas operacionais ou variação cambial futura.
- Alterações implementadas em homologação no commit 186efbbf1a28b7d2808a7d2bc0927a9b705df92c. CI estático/banco isolado e Cloudflare Pages concluídos com sucesso. Não houve alteração em main, D1 Production ou secrets.

### Aprimoramentos de importação CJ — 31/12/2026

- Detalhes de produto aceitam os nomes de campos documentados pela CJ (nameEn, variants, variantSellPrice, variantWeight, variantLength, variantWidth, variantHeight, unit, packWeight) e mantêm compatibilidade com os nomes legados já observados (stanProducts, nowPrice, weight).
- Dimensões de variante recebidas em milímetros são convertidas para centímetros e gravadas nos campos nativos package_height_cm, package_width_cm e package_length_cm; peso de variante é gravado em gramas. Não se usa peso bruto da caixa como peso individual.
- Descrições HTML são convertidas em texto legível, com remoção de tags e imagens embutidas (as imagens continuam em product_images). O texto original de características é preservado em formato limpo; não se declara tradução automática quando a fonte CJ só fornece inglês.
- Unidade comercial CJ (unit / productUnit) é exibida separadamente do preço em USD. Quando ausente, o painel sinaliza que a unidade deve ser confirmada antes de liberar venda.
- Dados como quantidade por caixa, peso bruto por caixa, dimensões externas da caixa e dimensões de embalagem são extraídos da descrição e identificados separadamente. Não são utilizados para preencher dimensões da variante nem para inferir que o preço é por caixa.
- Variantes sem peso/dimensões suficientes são importadas como indisponíveis e registradas como pendência logística; os fluxos de cotação/expedição existentes continuam bloqueando a geração de frete quando faltam dados obrigatórios.
- Catálogo CJ permite selecionar vários produtos em uma fila sequencial. Cada produto continua exigindo conferência de categoria, variante, frete, câmbio e margem antes de sua importação; a fila não simula cotação nem elimina as validações individuais.
- Importações permanecem idempotentes, com estoque local zero, status indisponível e dropship_enabled=0. Nenhum pedido ou pagamento é enviado à CJ.

- Ao reprocessar uma variante CJ já vinculada, a integração complementa somente peso/dimensões ausentes e o modelo quando disponível, preserva descrições manuais existentes e acrescenta um bloco explicativo de unidade comercial/caixa; a operação é auditada e não cria duplicatas.

- O texto técnico de origem CJ passa por tradução local de rótulos, cabeçalhos e expressões técnicas comuns para português brasileiro (sem serviço externo ou credencial), incluindo informações do produto, especificações, tamanho/resolução da tela, monitores e termos AV; valores, códigos, medidas e trechos desconhecidos são preservados. A tradução é aplicada também na leitura administrativa de produtos já importados e fica persistida quando o gestor salva a ficha; não substitui revisão comercial do produto.

### Correção adicional CJ — consulta por variante e auditoria de unidade/embalagem

- O endpoint oficial productDetail/query retorna `data.variants[]` com `vid`, `variantSellPrice`, `variantWeight` em gramas, `variantLength/Width/Height` em milímetros, `variantVolume` em mm³ e `variantUnit`; o produto traz `productUnit`, `productWeight` e `packingWeight`. O mapeamento usa os nomes documentados e não confunde peso do produto com peso da variante ou peso de embalagem.
- Quando a resposta de detalhe não trouxer todas as medidas, consulta o endpoint oficial `product/variant/queryByVid` pelo VID, limitado a 10 consultas de complemento por operação. Os campos são normalizados e convertidos de mm para cm.
- O estoque por variante é lido de `variants[].inventories[]`, conforme a resposta oficial, com compatibilidade para o formato legado.
- Na atualização de produto já importado, se `supplier_products.variant_id` estiver vazio, tenta resolver a variante local pela SKU gerada e depois pelo `externalVariantId` nos atributos. Só complementa registros quando encontra uma correspondência única; não cria duplicatas nem associa variantes ambíguas.
- A descrição original limpa da CJ é anexada ao cadastro existente como referência de origem sem apagar a descrição manual. O painel mostra a descrição original e a versão com rótulos técnicos em português, além de separar peso de produto, peso de embalagem, dimensões de produto, embalagem e caixa.
- O preço da variante é mostrado como preço-base CJ em USD e só é rotulado como preço por unidade quando `productUnit` ou `variantUnit` estiver informado. `Quantity per carton` descreve quantidade logística por caixa e não é usada para inferir o preço da caixa.


## Correção de qualidade de dados CJ — 31/12/2026

Correção incremental na homologação para produtos CJ já vinculados e importações futuras:

- Ao reprocessar uma variante já vinculada, o backfill resolve a variante local pelo vínculo existente, SKU externo ou atributo com ID externo; quando o produto possui somente uma variante local, permite essa associação inequívoca.
- Peso e dimensões de transporte da variante são gravados apenas a partir de valores positivos retornados pela variante CJ. Dimensões de caixa/embalagem não são utilizadas como dimensões individuais.
- Após a gravação, o backend relê os campos logísticos para verificar o resultado antes de informar o backfill como concluído.
- A descrição curta e completa de produtos já vinculados é reconstruída com texto limpo e rótulos em português, sem HTML visível. A descrição original CJ e os dados de embalagem permanecem em `import_reference_json` como metadados internos para auditoria e conferência, não como conteúdo público.
- A unidade comercial continua explicitamente pendente quando a CJ não a informa; quantidade por caixa, peso bruto de caixa e dimensões externas não autorizam inferir preço por unidade ou por caixa.
- A importação continua sem duplicar variantes, com estoque local zero e status indisponível até validação e liberação manual.

Esta alteração não aplica migrations, não altera D1 Production e não altera a branch `main`. Requer validação funcional em Preview para confirmar os dados reais retornados pela CJ e o preenchimento do formulário administrativo.

## 13. Liberação controlada de dropshipping e checkout — homologação

- O vínculo fornecedor/produto CJ pode ser liberado individualmente pelo Superadministrador em **Fornecedores → Produtos fornecidos**; a ação não é ativada automaticamente na importação.
- A liberação exige fornecedor ativo, integração CJ conectada, sincronização com status OK realizada há no máximo 30 minutos, estoque remoto acima do buffer configurado, variante vinculada, preço de venda positivo e peso/dimensões logísticas completos.
- O checkout consulta a disponibilidade remota registrada e bloqueia a compra se a sincronização estiver vencida, houver estoque remoto insuficiente, status de estoque não confirmado ou integração desconectada.
- Produtos físicos continuam usando reserva de estoque local. Para linhas dropshipping sem saldo físico suficiente, não há reserva nem baixa de estoque local.
- Ao criar um pedido com itens dropshipping, o sistema registra subpedidos pendentes e seus itens em `supplier_order_fulfillments` / `supplier_order_fulfillment_items`, agrupados por fornecedor e com chave idempotente.
- O registro de subpedido não envia ordem à CJ nem realiza pagamento ao fornecedor. O envio externo continua bloqueado até a homologação específica de pagamento, criação de pedido CJ, retentativas, webhooks e conciliação.
- O painel permite ativar/desativar a liberação por vínculo e exibe estoque remoto e data/status da última sincronização.
- O CI valida sintaxe, migrations isoladas e presença dos gates de checkout e criação de subpedidos.
- Esta entrega não aplica migration, não altera D1 remoto, não muda a `main` e não envia pedidos reais a fornecedores.

### Proteção de estoque no checkout — confirmação em tempo real na CJ

- O estoque remoto sincronizado continua sendo referência para exibição e navegação do catálogo, mas não autoriza sozinho a venda.
- Quando o estoque físico disponível não cobre a quantidade do carrinho e a variante estiver liberada para dropshipping, o endpoint `POST /api/store/checkout` autentica na CJ e consulta novamente `product/productDetail/query` para o produto e a variante vinculados.
- A quantidade é lida no armazém de origem registrado em `attributes_json.originCountryCode`; aplica-se o buffer mínimo de segurança configurado no vínculo do fornecedor.
- Se a API não autenticar, não responder, não retornar a variante ou não confirmar o inventário do armazém, o checkout falha de forma segura antes da criação do pedido e da cobrança.
- Quando confirmada, a leitura ao vivo atualiza `supplier_products` e registra um snapshot em `supplier_inventory_snapshots`. O pedido continua aguardando pagamento e o fulfillment segue o fluxo já existente.
- A confirmação é feita por variante/produto e os detalhes do mesmo produto são armazenados em cache apenas durante a requisição de checkout, evitando consultas duplicadas no mesmo carrinho.
- Esta correção não altera `main`, produção, D1 Production, credenciais, nem o número de WhatsApp integrado.


## 14. Checkout híbrido com entregas independentes — migration 0022

Branch de trabalho: `wog-v5.3.0-checkout-hibrido`, destinada a PR para `wog-v5.3.0-homologacao`.

### Regra comercial e logística
- O pedido comercial e a cobrança no Mercado Pago permanecem únicos.
- Os itens são classificados por origem de atendimento: estoque próprio WOG ou fornecedor CJ. Não se somam nem se misturam quantidades de estoque WOG e estoque remoto do fornecedor para a mesma linha.
- Quando a disponibilidade física WOG cobre a quantidade integral, a linha pertence ao grupo WOG; caso contrário, se o vínculo dropshipping estiver liberado, a linha é validada na CJ em tempo real e pertence ao grupo CJ. A classificação é repetida no servidor no checkout.
- O grupo WOG permite retirada ou cotação Melhor Envio somente para os itens WOG.
- O grupo CJ utiliza cotação oficial CJ somente para os itens vinculados à CJ. O backend recalcula o frete antes de criar o pedido, valida origem, fornecedor e variante e não aceita preço de frete enviado pelo navegador.
- Para um carrinho misto, os fretes são somados no total do pedido, mas cada grupo mantém método, endereço, serviço, snapshot da cotação e itens independentes.

### Persistência e fulfillment
- Migration `0022_hybrid_order_delivery_groups.sql` cria `order_delivery_groups` e `order_delivery_group_items`.
- O pedido e o pagamento continuam sendo uma única entidade. Os grupos de entrega são associados aos itens do pedido e preservam o método de cada origem.
- O fulfillment CJ continua agrupado por fornecedor em `supplier_order_fulfillments`; o custo de frete CJ é gravado no grupo correspondente.
- O grupo WOG por Melhor Envio fica disponível para emissão de etiqueta no fluxo administrativo existente. A declaração de conteúdo e o valor segurado usam apenas os itens do grupo WOG, não os produtos enviados pela CJ.
- Nenhum pedido real é enviado à CJ, nenhum pagamento a fornecedor é iniciado e nenhuma etiqueta é comprada automaticamente. A integração de pedido/fulfillment externo permanece sujeita à homologação própria.

### Segurança e limites explícitos
- Estoque físico WOG continua sujeito à reserva atômica existente no pedido. Estoque CJ não é reservado localmente e é revalidado ao vivo antes da cobrança; a CJ ainda precisa confirmar a disponibilidade ao aceitar o pedido externo.
- Itens CJ de fornecedores diferentes ou armazéns de origem diferentes não compartilham cotação: o checkout bloqueia o cenário até existir um adaptador de grupos múltiplos por fornecedor/origem. Não inventar frete nem escolher uma origem arbitrariamente.
- O checkout mantém validação do cliente autenticado, documento fiscal protegido, preço calculado no servidor, meios de pagamento habilitados, cotação revalidada e chave de idempotência do Mercado Pago.
- A migration 0022 deve ser aplicada somente no D1 Preview após conferir o estado das migrations pendentes e backup verificável. Não aplicar em Production nesta etapa.



### Homologação operacional de fulfillment CJ — atualização 01/01/2027

- As migrations 0021, 0022 e 0023 foram aplicadas no D1 Preview em 01/01/2027. O Wrangler confirmou as três como concluídas e, na consulta seguinte, retornou "No migrations to apply". Não reaplicar.
- Auditoria do código confirmou que o checkout cria subpedido CJ pendente após validar estoque e frete e que o pagamento Mercado Pago aprovado move o grupo logístico para pronto. A implementação anterior ainda não enviava automaticamente o pedido à CJ; não havia rota administrativa para registrar o despacho.
- A entrega de software em homologação acrescenta fila operacional protegida para fulfillment: detalhes do destinatário/endereço/itens, método CJ e frete cotados; transições condicionadas ao pagamento WOG aprovado; registro do número do pedido criado manualmente no portal CJ; captura de rastreamento HTTPS; confirmação de entrega; auditoria de cada transição.
- Na primeira entrega, o fluxo era manual/assistido: o operador criava a ordem no portal CJ e registrava o número externo e o rastreamento no ERP. A atualização seguinte implementa o envio automático.
- A rota PATCH continua protegida por pagamento WOG aprovado e exige rastreamento HTTPS para registrar envio; bloqueia transições inválidas e atualizações concorrentes.

### Automação de pedido e pagamento CJ — implementação em homologação
- Após o webhook assinado do Mercado Pago consultar a API oficial e confirmar `status=processed` + `status_detail=accredited`, o ERP procura subpedidos CJ pendentes do pedido WOG.
- A automação usa o endpoint oficial CJ `POST /shopping/order/createOrderV2`, com `payType=2`, `shopLogisticsType=2`, variante CJ, quantidade, endereço e método logístico selecionado. Esse fluxo cria a ordem, confirma o carrinho e paga com o saldo CJ.
- A chamada só ocorre com os controles explícitos `CJ_AUTO_SUBMIT_ENABLED=true` e `CJ_AUTO_PAY_ENABLED=true`. Em Preview, configurar também `CJ_ORDER_SANDBOX=true` para simular o pagamento e não realizar compra/expedição reais.
- O número `fulfillment_number` é reutilizado como `orderNumber` estável para a CJ reconhecer a mesma ordem; claim atômico impede chamadas concorrentes. O código exige confirmação de `orderId`, `payId` e `shipmentOrderId` antes de marcar o subpedido como submetido.
- Interceptações, falhas e respostas incompletas são encaminhadas para `manual_review`. Timeout/rede com resultado ambíguo recebe `CJ_TIMEOUT_AMBIGUOUS` e não pode ser reenviado automaticamente nem pelo botão de reprocessamento; o operador deve consultar a CJ antes de qualquer nova tentativa.
- O painel informa os estados e permite reprocessar apenas erros não ambíguos, com permissão de gestão de fulfillment. Não grava credenciais nem payloads pessoais na auditoria.
- A integração automática ainda precisa ser executada em Preview com as três variáveis de controle e credencial CJ configuradas. Somente depois de validar a resposta sandbox, a ordem CJ, o pagamento simulado e a fila do ERP deve ser preparada a liberação em produção.
- Em Production, `CJ_ORDER_SANDBOX=false` e `CJ_AUTO_PAY_ENABLED=true` autorizam débito real do saldo da conta CJ após pagamento real aprovado pelo Mercado Pago. Essa ativação é uma decisão financeira separada e não é aplicada automaticamente nesta branch.

### Auditoria complementar do ciclo de estoque e pagamento

- A baixa física após confirmação do Mercado Pago considera somente itens que não estejam associados a `supplier_order_fulfillment_items`. Itens CJ não geram movimentação de venda nem decremento/reserva no estoque físico WOG.
- A expiração e a falha de pagamento liberam somente reservas físicas WOG; a quantidade de itens dropshipping não pode reduzir reservas de outra compra do mesmo SKU.
- Os grupos logísticos passam para `ready` após pagamento aprovado, `cancelled` após falha/expiração anterior ao fulfillment e `exception` em pagamento aprovado tardiamente após expiração ou estorno, exigindo revisão operacional.
- O detalhe administrativo do pedido expõe os grupos de entrega, seus métodos, fretes, serviços e status.
- O endpoint administrativo não permite marcar um pedido pago como cancelado por simples mudança de status. É necessário um fluxo formal de estorno/devolução e conferência do fulfillment; não se deve reintegrar estoque nem presumir cancelamento externo automaticamente.
- A regra protege contra baixa indevida de estoque local, mas não substitui a confirmação do pedido na CJ. Envio externo, cancelamento junto ao fornecedor, reembolso e devolução física continuam dependentes de fluxos homologados e confirmação operacional.

## 11. WOG Supplier Hub — credenciamento nacional (migration 0023)

A migration `0023_supplier_hub_national_connectors.sql` amplia o cadastro de integrações sem armazenar credenciais no D1. O campo `connector_key` diferencia CJ Dropshipping, DSLite/B2Lite, Agis WebService, Mirão, Oderço e conectores customizados, mantendo o `provider_code` compatível com a estrutura existente. Hayamax, Oderço e All Nations podem ser credenciados via DSLite quando a autorização comercial e o acesso do fornecedor estiverem liberados.

O painel de Fornecedores inclui:
- cadastro da intenção de integração para cada fornecedor ativo;
- acompanhamento de credenciamento comercial, acesso ao catálogo, modo de envio de pedidos e modalidade logística autorizada;
- referência de contrato/protocolo e trilha de auditoria de onboarding;
- links oficiais de credenciamento para Agis, DSLite/B2Lite, Hayamax, Oderço e Mirão;
- indicação explícita de que o conector permanece pendente até autenticação e autorização reais.

Bindings esperados são apenas nomes de Cloudflare Secrets: `DSLITE_API_TOKEN`, `AGIS_WEBSERVICE_TOKEN`, `MIRAO_API_TOKEN`, `ODERCO_API_TOKEN`, `ALLNATIONS_API_TOKEN`. Nenhum valor de credencial é gravado em código, D1 ou frontend.

### Situação comercial e limites de integração

- Agis publica WebService para consulta de estoque/preços e informa que pedidos de e-commerce não são enviados automaticamente por essa API; a operação de pedidos deve seguir o portal/televendas ou uma modalidade contratual específica de intermediação. Dropshipping é divulgado pela Agis, mas deve ser confirmado e contratado para a conta WOG.
- DSLite/B2Lite publica API e feeds de catálogo e lista fornecedores nacionais em modalidades diferentes. A modalidade efetiva deve ser verificada individualmente com cada fornecedor.
- Hayamax: cross-docking publicado; validar contrato, custos, SLA, política de postagem e modalidade disponível para a WOG.
- Oderço: cadastro atacadista B2B; não presumir dropshipping direto.
- Mirão: negociação comercial necessária para confirmar API/feed, envio fracionado e autorização de revenda.
- A migration e o painel criam governança de credenciamento; não simulam catálogo, estoque, frete, autenticação ou criação automática de pedido de fornecedores ainda não homologados.

### Próximas etapas obrigatórias

1. Aplicar migration 0023 somente no D1 Preview, após conferir migrations pendentes e backup.
2. Credenciar a WOG com Agis e DSLite e obter termos/contratos e documentação técnica.
3. Obter tokens e armazená-los nos Secrets do Cloudflare Preview.
4. Implementar/testar adaptadores reais de catálogo, preço, estoque, frete e pedido conforme documentação e autorização do fornecedor.
5. Manter venda bloqueada quando estoque/preço estiverem vencidos ou sem confirmação; nunca converter um conector pendente em conectado manualmente.
6. Só liberar produção após homologar pedido, cancelamento, devolução, rastreio, faturamento e conciliação para cada fornecedor.


## 12. Checkout integrado à Área do Cliente — atualização 01/01/2027

A integração do checkout com o cadastro existente foi concluída na branch de homologação por meio da PR #37, sem criar um segundo cadastro de clientes ou tabelas duplicadas.

- O checkout exige autenticação e apresenta acesso à Área do Cliente para visitantes. O retorno à finalização ocorre após login.
- O cadastro autenticado preenche automaticamente nome, e-mail e telefone; esses campos ficam somente para leitura no checkout e devem ser alterados no perfil.
- O checkout consulta o perfil comercial existente e apresenta somente a versão mascarada do CPF/CNPJ. O documento completo continua criptografado e é recuperado no servidor para a criação do pedido.
- Os endereços cadastrados na Área do Cliente são carregados no checkout. O endereço principal elegível para entrega é selecionado inicialmente e o comprador pode escolher outro endereço salvo.
- Quando faltarem CPF/CNPJ ou endereço de entrega, a finalização fica bloqueada e o cliente é direcionado à edição do perfil; depois de salvar, retorna ao checkout.
- A API de checkout continua validando sessão, documento, endereço, preço, estoque e modalidade logística no servidor. A interface não substitui as validações server-side.
- Não foi criada migration para esta integração: foram reutilizadas as estruturas existentes de customer_accounts, customer_profiles e customer_addresses.
- Validação estática e banco isolado passaram na PR #37. A integração está incorporada à branch wog-v5.3.0-homologacao; ainda requer teste funcional no Preview com conta de cliente de teste e pedido sem cobrança real.

**Teste funcional obrigatório no Preview:** criar/usar uma conta de teste com e-mail confirmado, preencher CPF/CNPJ e endereço na Área do Cliente, entrar, adicionar o produto CJ ao carrinho, confirmar o preenchimento automático, selecionar o endereço salvo, cotar o frete CJ e verificar a tela de pagamento. Não concluir pagamento real. Para os testes do Mercado Pago, manter credenciais de teste e a CJ em sandbox, sem ativar a produção financeira.


## 13. Auditoria de prontidão CJ e correções — 01/01/2027

### Ficha do cliente
- PR #41 e PR #42 corrigem a abertura da ficha completa a partir de Clientes e CRM, reutilizando o mesmo visualizador da Central de Operações. A ponte entre módulos é explícita; consultas auxiliares de endereços e pedidos não devem impedir a leitura dos dados centrais do cliente.
- O endpoint permanece protegido por `customers:view`; edição segue condicionada a `customers:update`, e CPF/CNPJ completo continua exclusivo do Superadministrador com auditoria.

### Segurança do pedido CJ
- A criação de pedido externo CJ exige simultaneamente integração cadastrada como `sandbox` e Secret `CJ_ORDER_SANDBOX=true`. Sem os dois sinais, a rotina retorna `CJ_SANDBOX_NOT_CONFIRMED` e não chama o endpoint de criação de pedido.
- O teste de conexão usa autenticação por Secret e consulta de categorias somente leitura. A validação de `product/getCategory` respeita o contrato oficial `code=200` e `result=true`; não exige `success`, campo ausente no exemplo oficial desse endpoint.
- A tabela `supplier_hub_onboarding_events` vincula `actor_user_id` à tabela `admin_users`, que é a tabela de contas administrativas do ERP.
- O envio e pagamento automáticos continuam condicionados a `CJ_AUTO_SUBMIT_ENABLED=true` e `CJ_AUTO_PAY_ENABLED=true`. Manter ambos desligados até concluir a homologação de catálogo, frete, estoque, pagamento WOG em teste e dados de entrega.
- A Secret `CJ_DROPSHIPPING_API_KEY` deve existir apenas no Cloudflare Preview. Nunca copiar o valor para Git, D1, documentação ou chat.

### Formação do preço e frete
- O preço sugerido do produto importado passa a considerar o custo da mercadoria em USD convertido para BRL e a margem bruta informada.
- O frete CJ é registrado como referência logística, mas não entra novamente no custo/preço unitário: o checkout cota e cobra a entrega separadamente por endereço. Isso evita somar o frete no preço do produto e cobrar a mesma entrega outra vez na finalização.
- A cotação de frete é estimativa; o servidor deve consultar novamente no checkout. Impostos, tarifas de pagamento, despesas operacionais e variação cambial continuam fora da margem simples e precisam ser considerados na política comercial.

### Estado funcional do conector CJ no código
- Implementados: autenticação por Secret, teste de conexão, consulta de catálogo V2, consulta de detalhes/variantes, cotação de frete para o Brasil, importação controlada de variantes, sincronização manual de estoque remoto, ativação explícita de dropshipping, validação de estoque/preço remoto no catálogo/checkout, grupos de entrega híbridos e registros de fulfillment.
- Produtos importados começam indisponíveis, sem estoque local e com dropshipping desativado. O gestor precisa validar unidade comercial, variante, origem, peso/dimensões, preço, frete e margem antes de liberar a venda.
- O pedido WOG deve estar pago antes de qualquer submissão de fulfillment. Resultado de API ambíguo vai para revisão manual; não reenviar automaticamente.
- Nesta versão, a criação de pedido CJ é exclusivamente Sandbox. O envio de pedidos live em Production permanece bloqueado no código até homologação completa e aprovação específica.
- O acompanhamento de fulfillment possui atualização manual de status/rastreio no painel; ainda não há receptor de webhook CJ nem sincronização automática periódica do status do pedido. Esse é um item de automação a concluir antes de declarar o fluxo logístico totalmente automático.
- Ainda dependem de homologação funcional real: credenciais CJ válidas no Preview, teste de catálogo/estoque/frete com produto selecionado, pagamento Mercado Pago Sandbox, criação de pedido CJ Sandbox, confirmação de pedido/rastreio, cancelamento/devolução e conciliação. O código e CI não comprovam que esses testes externos já passaram.

### Dependências de banco
- A migration 0018 está confirmada no Preview pelo responsável. As migrations 0019, 0020, 0021, 0022 e 0023 foram adicionadas ao repositório depois; sua aplicação remota no Preview ainda não foi confirmada neste histórico.
- A migration 0022 é requisito direto do checkout híbrido e cria `order_delivery_groups` e `order_delivery_group_items`. A migration 0023 adiciona campos do Supplier Hub usados pelo painel de integrações. Não executar o fluxo completo CJ antes de confirmar a aplicação dessas migrations pendentes no Preview.
- Aplicar somente no D1 Preview após backup verificável e conferência do histórico. Não aplicar em Production nem alterar `main` nesta etapa.

### Critérios de saída para produção
1. Ficha de cliente abre tanto na Central de Operações quanto em Clientes e CRM.
2. Migrations pendentes aplicadas e verificadas exclusivamente no D1 Preview.
3. Credencial CJ validada e integração em ambiente sandbox.
4. Produto CJ importado e revisado, com preço do item e frete separados, dados logísticos completos e estoque remoto confirmado.
5. Pedido de teste pago somente no Mercado Pago Sandbox; grupo de entrega CJ e fulfillment criados corretamente.
6. Pedido CJ criado com `isSandbox=1`, sem movimentação real de saldo/estoque; status e rastreio homologados.
7. CI verde, testes funcionais concluídos, plano de rollback e autorização explícita antes de qualquer promoção para produção.
