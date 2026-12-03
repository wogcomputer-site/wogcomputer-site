# WOG COMPUTER V5.1.0 — Relatório de fechamento técnico do bloco Melhor Envio

**Branch:** `wog-5.1.0-homologacao`  
**Ambiente-alvo:** Cloudflare Pages Preview + D1 `wogcomputer-v5-homologacao`  
**Escopo:** Melhor Envio / etiquetas e navegação da área de produtos.

## Alterações realizadas

### 1. Fluxo Melhor Envio
- Mantida a autenticação OAuth2 Sandbox, a criptografia dos tokens no D1, a renovação OAuth e o webhook HMAC-SHA256 existentes.
- Mantidas as rotas existentes de inserção no carrinho, compra, geração, impressão e rastreamento.
- A criação da etiqueta agora valida que o `serviceId` enviado corresponde ao `shipping_service_id` gravado no pedido no momento do checkout. Isso impede gerar a etiqueta com um serviço diferente daquele que foi cotado e pago.
- A ação de geração passa a aceitar somente o estado `purchased`. Enquanto a geração estiver em andamento ou já tiver sido concluída, uma nova solicitação é recusada para evitar chamadas repetidas.
- O botão **Gerar** no painel acompanha a mesma regra e só fica habilitado quando o envio está no estado `purchased`.

### 2. Painel administrativo — Produtos
- O botão **Produtos** da Central de operações agora abre a página administrativa de Produtos e posiciona a tela na lista visível. Antes, tentava rolar até o formulário de cadastro que estava dentro de uma seção oculta, resultando na tela aparentemente vazia.
- A coluna **Ação**, com o botão de lápis, foi movida para a primeira coluna.
- A coluna **Status** permanece como a última coluna.
- O evento de edição existente foi preservado: clicar no lápis carrega os dados do produto no formulário e utiliza a rota de atualização já existente.

## Preservação

Não foram alterados:
- Mercado Pago / Orders API / webhooks de pagamento;
- checkout e confirmação de pagamento já validados;
- catálogo de 119 produtos e suas variantes;
- regras de estoque, reserva e baixa após pagamento;
- Cloudinary e separação de pastas por ambiente;
- GA4, eventos de analytics, Google Search Console, sitemap, robots.txt, SEO, CNAME e configurações de domínio;
- configuração do D1 e binding no `wrangler.toml`;
- migrations já existentes e dados remotos.

Nenhum Secret, token, Client Secret, chave de criptografia ou dado fiscal foi incluído no código ou no relatório.

## Validações locais executadas

Comando: `bash scripts/validate-v5.sh`

Resultado: **aprovado**.
- Sintaxe do backend JavaScript: aprovada.
- JavaScript inline do painel, loja e checkout: aprovado.
- Migrations e seeds em SQLite isolado: aprovadas.
- Integridade referencial: aprovada.
- Catálogo: 119 produtos e 119 variantes.
- Categorias: 172 (27 principais e 145 subcategorias).
- Trigger de disponibilidade por estoque: aprovado.
- Reserva e baixa de estoque após pagamento: aprovadas.
- Estrutura OAuth e metadados de etiquetas: aprovados.
- Referências do Mercado Pago, Cloudinary e isolamento Sandbox: aprovadas.
- Regra de serviço cotado, bloqueio de geração repetida e navegação/ordem das colunas de Produtos: aprovados.

O ambiente de execução apresentou uma mensagem de aquecimento de um componente auxiliar de planilhas durante a inicialização do Python. Isso não interrompeu o script: ele terminou com código de saída zero e todas as verificações acima foram concluídas.

## Limite dos testes

Os testes locais não autenticam na conta Melhor Envio nem compram uma etiqueta remota. A validação ponta a ponta depende do deploy Preview, OAuth autorizado, variáveis do remetente completas, pedido pago com serviço de frete persistido, documento do destinatário, chave NF-e, dimensões/peso reais e saldo Sandbox.

O Sandbox é exclusivamente de simulação. Etiquetas geradas nele não servem para postagem real. A documentação oficial confirma o fluxo e as limitações do Sandbox.

## Próxima execução na homologação

1. Substituir os arquivos da branch `wog-5.1.0-homologacao` pelos arquivos deste pacote e conferir o diff no GitHub Desktop.
2. Fazer commit e push para a mesma branch.
3. Aguardar o deploy Preview.
4. No painel, abrir **Pedidos e operações → Envios** e conferir o estado da conexão Melhor Envio.
5. Selecionar um pedido de teste pago que tenha `shipping_service_id` salvo, informar os dados fiscais/logísticos reais e inserir no carrinho.
6. Comprar a etiqueta no Sandbox, aguardar o processamento, gerar, imprimir e acompanhar o rastreamento.
7. Confirmar a atualização automática pelo webhook.

**Não reaplicar migrations já executadas, não trocar o D1 e não alterar Production.** As verificações realizadas no D1 de homologação já confirmaram a presença de `shipping_service_id` e do índice de proteção contra etiquetas ativas duplicadas.


## Atualização técnica — auditoria do pacote ZIP e recuperação do pedido aprovado (03/12/2026)

### Divergência identificada
A captura do D1 do pedido `WOG-261202-93606A` mostra pagamento aprovado e frete Melhor Envio registrado, mas `orders.shipping_service_id` está `NULL`. O checkout atual já persiste esse campo; a divergência é compatível com pedido criado antes da inclusão/aplicação da migration 0006. Como o identificador do serviço não foi preservado no registro antigo, não se deve inventá-lo nem escolher um serviço arbitrariamente.

### Correções incorporadas ao pacote
- Diagnóstico explícito no endpoint `admin/shipments` para ausência das colunas adicionadas pela migration 0005.
- Diagnóstico explícito no endpoint `admin/shipping/eligible-orders` para ausência de `orders.shipping_service_id` da migration 0006.
- A tela Envios agora mostra o erro específico de conexão/estrutura em vez de ocultar falhas de consulta.
- Criada a recuperação controlada de serviço para pedidos pagos antigos: recotação no Melhor Envio Sandbox com os itens, CEPs e dimensões/peso disponíveis; gravação somente se uma única opção coincidir exatamente com `orders.shipping_cents`.
- Em caso de nenhuma correspondência ou múltiplas correspondências, a operação não grava nada e informa o motivo.
- A recuperação altera exclusivamente `orders.shipping_service_id` e gera auditoria; não modifica pagamento, valor, status, estoque ou itens.
- O botão de recuperação foi incluído no painel Envios e só é habilitado para pedido sem serviço registrado.

### Validação executada nesta atualização
`bash scripts/validate-v5.sh` terminou com código de saída 0:
- sintaxe do Worker e dos scripts JavaScript inline: aprovada;
- seis migrations e seeds em SQLite isolado: aprovados;
- 119 produtos, 119 variantes, 172 categorias e integridade referencial: aprovados;
- regra de reserva/baixa de estoque: aprovada;
- referências estáticas Mercado Pago Orders API e Webhook: aprovadas;
- Melhor Envio OAuth, workflow de etiquetas, diagnóstico de migrations e recuperação de pedido antigo: aprovados.

O ambiente Python exibiu avisos de inicialização de um componente auxiliar de planilhas; eles não afetaram o script, que concluiu com código zero. A validação é local/estática e não substitui a execução de chamadas autenticadas no Cloudflare Preview.

### Limite que permanece externo ao ZIP
A recuperação do serviço depende de OAuth e cotação acessíveis no Sandbox. Se a tarifa atual não coincidir de forma única com os R$ 11,85 já registrados no pedido, o backend interrompe a recuperação sem alterar o pedido. A compra, geração e impressão de etiqueta ainda exigem os dados fiscais/logísticos reais e saldo Sandbox.
