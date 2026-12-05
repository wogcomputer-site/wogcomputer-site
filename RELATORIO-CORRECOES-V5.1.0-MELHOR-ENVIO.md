# WOG COMPUTER V5.1.0 — Correção de diagnóstico Melhor Envio

**Branch:** `wog-5.1.0-homologacao`  
**Escopo:** homologação; sem alterações no banco D1 ou em Secrets.

## Correções aplicadas

1. O painel protege os listeners de filtros, pesquisa, período do dashboard e formulário/lista de produtos quando os elementos ainda não estão montados no DOM. Isso evita erros `Cannot read properties of null (reading 'addEventListener')` em transições da interface SPA.
2. A recuperação de serviço valida separadamente OAuth, CEP de origem, CEP de destino e endpoint do Sandbox.
3. A resposta HTTP 503 informa quais pré-requisitos estão ausentes ou inválidos, sem revelar tokens, Client Secret ou chaves criptográficas.
4. O endereço salvo do pedido aceita `postalCode`, `postal_code`, `zipCode`, `zip_code` e `cep`; JSON inválido é tratado com resposta segura.
5. Falhas na resposta de cotação registram status HTTP e mensagem do provedor sanitizada nos logs do Worker; a resposta administrativa informa o status sem expor credenciais.
6. A regra de segurança permanece: o serviço só é gravado quando existe uma única cotação com valor exatamente igual ao frete já pago. Nenhum valor, pagamento, estoque ou status do pedido é alterado pela recuperação.

## Validação e próximo teste

- Código preparado para a branch de homologação.
- A execução no Preview depende do deploy do commit pelo Cloudflare Pages.
- Após o deploy, repetir **Recuperar serviço da compra aprovada** no mesmo pedido de teste.
- Se houver novo 503, a resposta listará o pré-requisito faltante; conferir o valor correspondente somente no ambiente Preview do Cloudflare.
- Não aplicar migrations, não trocar o binding D1 e não alterar Production para este diagnóstico.

## Correção incremental — recuperação de CEP e painel administrativo

- A recuperação agora procura o CEP em campos planos e estruturas aninhadas do endereço salvo (postalCode, postal_code, zipCode, zip_code, cep, zip e variações de address, destination e shipping).
- Quando o endereço antigo não contém CEP válido, o painel permite informar o CEP confirmado na ficha do pedido. O backend valida os oito dígitos antes de consultar o Melhor Envio.
- Após uma correspondência única com o valor de frete já pago, o serviço é gravado e o CEP é normalizado em shipping_address_json para a etapa posterior de etiqueta. O pagamento, o total, o status e o estoque não são alterados.
- A origem do CEP usado na recuperação é registrada na auditoria administrativa.
- Os listeners diretos do painel passaram a tolerar elementos ausentes em módulos condicionais, evitando falha de inicialização da SPA por addEventListener em elemento nulo.
- Alterações feitas exclusivamente na branch wog-5.1.0-homologacao; nenhuma migration, binding D1 ou Secret foi alterado.
- Validação automatizada do GitHub Actions: workflow Validacao WOG COMPUTER V5.1.0, execução 17, concluída com sucesso.

**Próximo teste de homologação:** abrir Envios, selecionar o pedido pago, conferir o CEP na ficha do pedido, executar a recuperação e confirmar que o ID do serviço foi preenchido. Depois, testar a preparação da etiqueta sem concluir compra/geração até validar os dados fiscais e logísticos.
