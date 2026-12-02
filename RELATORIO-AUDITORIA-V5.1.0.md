# Relatório de auditoria e revisão — WOG COMPUTER V5.1.0

## Escopo desta revisão
- Preservação do site institucional, loja, painel administrativo, API, catálogo e banco D1 existente.
- Regra de carrinho com persistência de até 24 horas.
- Separação explícita entre permanência no carrinho, reserva técnica de checkout e baixa definitiva de estoque.

## Regra de estoque validada no código
1. Adicionar produto ao carrinho: não altera `stock_quantity` nem `reserved_quantity`.
2. Carrinho: permanece no navegador por até 24 horas após a última alteração.
3. Iniciar checkout: servidor valida estoque/preço e cria reserva técnica condicionada à disponibilidade.
4. Pagamento aprovado: baixa `stock_quantity` e libera `reserved_quantity`.
5. Outro cliente que tentar finalizar depois da última unidade ser vendida recebe conflito de estoque; o pedido não deve seguir para pagamento.
6. Falha/cancelamento: a reserva técnica é liberada pelo fluxo de webhook.
7. Pedido pendente: expiração técnica configurada em 30 minutos, independente das 24 horas do carrinho. A rotina é acionada no checkout, no webhook e nas consultas públicas de catálogo/detalhe, para que reservas técnicas vencidas não continuem ocultando disponibilidade quando a loja é consultada.

## Alterações desta revisão
- `loja/index.html`: TTL de 24 horas para o carrinho após inclusão/alteração; carrinho não reserva estoque.
- `loja/checkout/index.html`: expiração de itens vencidos, migração compatível de carrinhos antigos, aviso de regra comercial e indicação de indisponibilidade observada no catálogo.
- `README-V5.1.0.md`: documentação da regra.
- Este relatório.

## Limites da validação
A revisão estática e os testes locais não comprovam funcionamento real do Mercado Pago, webhooks, credenciais, Cloudflare Pages/Workers ou banco remoto. Esses pontos exigem publicação na branch de homologação e teste real controlado.
