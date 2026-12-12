# WOG COMPUTER V5.2.2 — Homologação Melhor Envio / NF-e e DC-e

## Escopo
Correção exclusiva do fluxo de preparação de etiquetas em **Transportadoras e Logística**. Base: `wog-5.2.1-homologacao`. Ambiente: Cloudflare Pages Preview + Melhor Envio Sandbox.

## Alterações
- Formulário administrativo passa a distinguir envio comercial com NF-e de envio não comercial com DC-e.
- CPF/CNPJ verdadeiro do destinatário continua obrigatório em ambos os fluxos. Não aceitar dados fictícios.
- Envio comercial exige chave de acesso verdadeira de NF-e com 44 dígitos.
- Envio não comercial omite completamente `options.invoice`; não enviar chave NF-e vazia ou fictícia.
- Produtos do pedido são enviados no campo `products` com nome, quantidade e valor unitário, necessários à geração integrada da DC-e.
- A API do Melhor Envio é responsável por comunicar a DC-e à SEFAZ quando a modalidade não comercial é selecionada; não se solicita ao operador uma chave DC-e previamente gerada nesse fluxo.
- A impressão do Documento Auxiliar de Conteúdo Eletrônico (DACE) foi adicionada como ação após a geração da etiqueta. No Sandbox, a documentação informa que a impressão de DACE em arquivo está disponível apenas para serviços Jadlog.
- Para envio DC-e de remetente pessoa jurídica, o backend bloqueia a operação até a confirmação cadastral de não contribuinte de ICMS, por meio da variável exclusiva do Preview `MELHORENVIO_FROM_NON_TAXPAYER_ICMS=true`. Essa variável só pode ser habilitada após validação fiscal/contábil do CNPJ. O payload utiliza `from.state_register='ISENTO'` no fluxo DC-e.
- Nenhuma migration, alteração de D1, pedido, pagamento, estoque ou configuração de Production é necessária nesta etapa.

## Regras fiscais e operacionais
- DC-e é somente para operação genuinamente não comercial. Não pode substituir NF-e de uma venda comercial.
- A existência de um pedido pago em ambiente de testes não autoriza usar DC-e em uma operação comercial real.
- Para qualquer teste, utilizar somente dados válidos e autorizados para o ambiente Sandbox. Não gerar documento fiscal fictício.
- O destinatário deve fornecer CPF/CNPJ verdadeiro. Se o pedido de teste não possui esse dado, interromper e obter dado válido autorizado para teste; não inferir nem fabricar.
- A elegibilidade de DC-e de pessoa jurídica depende da situação cadastral real perante a SEFAZ/CCC/Sintegra e das regras da transportadora/UF. A confirmação no painel não substitui essa validação.
- Restrições de transportadoras para DC-e devem ser observadas; nem todos os serviços aceitam DC-e em todos os estados/cidades.

## Validação obrigatória
1. Executar `bash scripts/validate-v5.sh` e exigir sucesso.
2. Conferir Preview e D1 de homologação; não alterar Production.
3. Testar validação backend: sem CPF/CNPJ, sem NF-e em fluxo comercial, chave NF-e em fluxo DC-e, confirmação DC-e ausente e flag fiscal ausente devem ser bloqueados.
4. Testar criação no carrinho Sandbox com payload comercial e, em operação separada genuinamente não comercial e fiscalmente elegível, com payload DC-e.
5. Confirmar que o payload DC-e não contém `options.invoice` e inclui `products` completos.
6. Comprar somente no Sandbox; aguardar confirmação, gerar etiqueta e solicitar impressão.
7. Para Jadlog Sandbox, testar impressão DACE; para outros serviços, registrar indisponibilidade conforme documentação.
8. Confirmar tracking/webhooks e regressão do painel.
9. Retomar o teste do pedido `WOG-261202-93606A` somente após obter o documento verdadeiro adequado à natureza fiscal da operação. Como se trata de pedido de loja/venda, o caminho comercial requer NF-e verdadeira; não selecionar DC-e para contornar ausência de NF-e.

## Fontes técnicas oficiais consultadas
- Inserir fretes no carrinho: https://docs.melhorenvio.com.br/reference/inserir-fretes-no-carrinho
- Impressão de DACE: https://docs.melhorenvio.com.br/reference/impressao-dace
- Compra de fretes: https://docs.melhorenvio.com.br/docs/compra-de-fretes

## Estado
Código atualizado na branch de homologação. Ainda depende de validação estática/CI, implantação Preview e testes reais controlados no Sandbox. Não está aprovado para Production.
