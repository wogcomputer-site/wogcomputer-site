# WOG COMPUTER V5.2.3 — Correção e homologação fiscal/logística

**Branch:** `wog-5.2.3-homologacao`  
**Banco:** `wogcomputer-v5-homologacao`  
**Escopo:** corrigir e validar o ciclo de dados fiscais do destinatário e etiquetas Melhor Envio, sem alterar Production.

## Correções aplicadas nesta revisão

1. O script `scripts/validate-v5.sh` agora inclui `0009_recipient_fiscal_data.sql` na execução isolada de migrations.
2. O validador confere explicitamente a presença de `orders.recipient_document_enc` e `orders.recipient_document_type`.
3. O GitHub Actions agora executa validação em push e pull request da branch `wog-5.2.3-homologacao`; anteriormente essa branch não estava listada nos gatilhos.
4. A documentação do histórico D1 foi atualizada com os nove registros vistos no Cloudflare em 13/12/2026, incluindo a ocorrência histórica dos dois nomes com prefixo 0005.

## Diagnóstico técnico confirmado

- O checkout exige CPF/CNPJ válido para pedidos com Melhor Envio e criptografa o documento antes de persistir.
- O pedido grava o documento criptografado e o tipo do documento.
- A ficha administrativa mascara o documento e não devolve o conteúdo criptografado ao navegador.
- A rota de criação da etiqueta exige documento válido, serviço de frete correspondente ao serviço gravado no pedido, endereço completo e dimensões/peso válidos.
- O código consulta os campos fiscais na tabela `orders`; portanto, a migration 0009 é necessária para instalação limpa e para produção.
- O arquivo `0009_recipient_fiscal_data.sql` adiciona os dois campos. A validação anterior não executava essa migration — lacuna corrigida nesta revisão.

## Reconciliação pendente no D1 de homologação

Os campos da migration 0009 foram adicionados manualmente no D1 Studio, mas a tabela `d1_migrations` ainda não registra a migration. Não aplicar o arquivo 0009 enquanto as colunas existirem, pois ocorrerá erro de coluna duplicada.

Seguir exatamente o procedimento em `MIGRATIONS-D1-V5.2.0.md`:
1. Consultar se há valores preenchidos nas duas colunas.
2. Somente se ambos os contadores forem zero, remover as duas colunas manuais.
3. Aplicar a migration 0009 pelo Wrangler na configuração de homologação.
4. Conferir schema e histórico remoto.

Se houver qualquer dado preenchido, preservar as colunas e os valores e interromper a remoção.

## Histórico de prefixos duplicados

O D1 tem dois registros históricos diferentes com prefixo `0005_`:
- ID interno 5: `0005_fix_payment_methods.sql`;
- ID interno 7: `0005_melhor_envio_oauth_shipments.sql`.

São nomes distintos. Os IDs internos representam a ordem em que o Wrangler registrou as aplicações; os prefixos fazem parte dos nomes dos arquivos. Não renomear nem editar o histórico remoto. A partir da migration 0010, usar prefixos novos e únicos.

## Testes obrigatórios após o deploy Preview

### Estrutura e CI
- [ ] GitHub Actions da branch V5.2.3 aprovado.
- [ ] D1 Preview vinculado ao banco de homologação correto.
- [ ] Migration 0009 registrada no histórico e as duas colunas presentes.
- [ ] Nenhuma migration aplicada em Production.

### Dados fiscais e checkout
- [ ] Pedido com Melhor Envio exige CPF/CNPJ válido.
- [ ] Documento é criptografado no backend.
- [ ] Documento não aparece em texto puro em respostas, logs ou interface.
- [ ] Tipo CPF/CNPJ é preservado na ficha do pedido.
- [ ] Pedido sem documento válido não pode avançar para etiqueta.

### Melhor Envio Sandbox
- [ ] OAuth Sandbox ativo no Preview.
- [ ] Remetente completo e validado.
- [ ] Pedido pago de teste com `shipping_service_id` persistido.
- [ ] Documento fiscal correto conforme natureza da operação.
- [ ] Peso e dimensões reais da embalagem de teste.
- [ ] Inserir no carrinho uma única vez.
- [ ] Comprar no Sandbox e confirmar a compra.
- [ ] Gerar etiqueta somente após compra confirmada.
- [ ] Abrir/baixar PDF da etiqueta.
- [ ] Imprimir e conferir legibilidade.
- [ ] Acompanhar webhook e rastreamento.
- [ ] Confirmar que clique repetido ou estado remoto ambíguo não duplica compra/etiqueta.

## Critério de liberação

A V5.2.3 ainda não está liberada para Production até que a reconciliação da migration 0009, o CI, o deploy Preview e o teste real Sandbox de compra, geração, impressão e rastreamento estejam comprovados.

**Nunca comprar etiqueta real durante homologação.** Credenciais Sandbox e Production, bindings D1 e webhooks devem permanecer separados.
