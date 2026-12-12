# WOG COMPUTER V5.2.1 — Homologação

## Objetivo
Reunir correções de apresentação administrativa e de experiência operacional sem alterar produção, dados financeiros, pedidos existentes ou contratos das APIs.

## Base
- Branch de origem: `wog-5.2.0-homologacao`
- Branch desta etapa: `wog-5.2.1-homologacao`
- Ambiente: Cloudflare Pages de homologação / Melhor Envio Sandbox.

## Correções implementadas nesta etapa
1. Tradução de estados comuns de pedidos, pagamentos, entregas, métodos e provedores na ficha detalhada.
2. Tradução dos mesmos estados nas tabelas administrativas de pedidos e pagamentos.
3. Correção do cursor de botões desabilitados: deixa de indicar carregamento e passa a indicar indisponibilidade.
4. Indicador visual de processamento aplicado somente durante a chamada de recuperação do serviço.
5. Proteção contra clique duplicado durante a recuperação.
6. Mensagem de orientação quando a recuperação não for necessária ou já tiver sido concluída.
7. Tratamento de sucesso e falha preservado, sem alterar a lógica da API de conciliação.

## Regras de segurança
- Não alterar a branch de produção.
- Não aplicar migrations nem modificar D1 nesta etapa.
- Não comprar etiquetas reais; manter os testes no Melhor Envio Sandbox.
- Não repetir a recuperação se o serviço já estiver vinculado.
- Não modificar pedidos, pagamentos ou valores históricos para traduzir a interface.
- Códigos internos e payloads das integrações permanecem inalterados.

## Validação obrigatória antes de considerar a etapa concluída
- [ ] Conferir a ficha de um pedido pago e verificar Status = Pago e Pagamento = Pago.
- [ ] Conferir métodos PIX, cartão de crédito, cartão de débito e boleto.
- [ ] Conferir status pendente, aprovado, recusado, cancelado, enviado e entregue.
- [ ] Selecionar pedido com recuperação pendente e confirmar que o botão habilita.
- [ ] Passar o mouse sobre botão desabilitado: cursor não deve indicar carregamento.
- [ ] Clicar uma vez em Recuperar serviço: mostrar "Consultando cotações…".
- [ ] Tentar clique repetido durante a consulta: nenhuma segunda chamada deve ocorrer.
- [ ] Confirmar mensagem de sucesso e preenchimento do ID do serviço.
- [ ] Simular falha controlada e confirmar mensagem de erro e possibilidade de nova tentativa.
- [ ] Inserir envio no carrinho Sandbox, comprar somente no Sandbox, gerar e imprimir etiqueta de teste.
- [ ] Confirmar rastreamento e atualização dos estados sem alterar dados do pedido original.

## Pendências para o próximo lote
- Auditar os demais módulos para localizar valores de enumeração ainda apresentados sem tradução.
- Validar os estados e mensagens diretamente no navegador, com respostas reais do Sandbox.
- Confirmar comportamento de etiqueta e impressão em fluxo ponta a ponta.
- Somente após aprovação dos testes, preparar promoção controlada.
