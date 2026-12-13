# WOG COMPUTER V5.2.3 — Dados fiscais e Melhor Envio (homologação)

## Objetivo
Corrigir a falha identificada no pedido de homologação WOG-261202-93606A: o checkout permitiu pagamento com frete Melhor Envio sem coletar e persistir CPF/CNPJ do destinatário.

## Alterações
- Checkout solicita CPF/CNPJ do destinatário e torna o campo obrigatório quando a modalidade Melhor Envio é selecionada.
- Backend valida dígitos verificadores de CPF/CNPJ antes de criar o pedido.
- O documento é criptografado com AES-GCM antes de ser gravado em `orders.recipient_document_enc`.
- O tipo do documento (`cpf` ou `cnpj`) é armazenado separadamente.
- A chave de criptografia é dedicada: Secret `WOG_PII_ENCRYPTION_KEY`, em Base64URL, contendo exatamente 32 bytes.
- A ficha administrativa exibe apenas o documento mascarado; o texto cifrado nunca é devolvido ao navegador.
- A criação da etiqueta usa o documento armazenado e descriptografa somente no servidor. Para pedidos legados sem documento, continua aceitando preenchimento manual, sujeito à validação.
- Não há integração Mercado Livre neste fluxo: a compra é originada diretamente no checkout WOG.

## Implantação em homologação
1. Criar o Secret `WOG_PII_ENCRYPTION_KEY` exclusivamente no ambiente Preview da branch de homologação. Gerar 32 bytes aleatórios e codificar em Base64URL. Não reutilizar a chave do Melhor Envio.
2. Aplicar a migration `0009_recipient_fiscal_data.sql` somente no D1 `wogcomputer-v5-homologacao`.
3. Confirmar que a aplicação Preview está vinculada ao D1 de homologação e aos Secrets Sandbox do Melhor Envio e Mercado Pago.
4. Não aplicar a migration no D1 de produção nesta etapa.

## Testes obrigatórios
- Checkout Melhor Envio sem documento: deve bloquear antes de criar pedido/pagamento.
- CPF válido e CNPJ válido: deve aceitar e gravar somente o valor cifrado.
- CPF/CNPJ inválido ou sequência repetida: deve rejeitar.
- Checkout com retirada: documento não é obrigatório.
- Ficha do pedido: exibe somente máscara; confirmar que não há campo cifrado na resposta HTTP.
- Pedido novo pago com Melhor Envio: criação da etiqueta deve usar documento salvo sem redigitação.
- Pedido legado sem documento: criação da etiqueta deve bloquear até operador informar documento verdadeiro.
- Sem Secret ou com chave inválida: checkout com Melhor Envio deve falhar fechado, sem criar pedido.
- Conferir no D1 que `recipient_document_enc` não contém CPF/CNPJ em texto puro.
- Prosseguir para carrinho Sandbox, compra Sandbox, geração, PDF e rastreamento somente após aprovação desses testes.

## Limites e proteção
- Esta versão não consulta CPF/CNPJ automaticamente em serviços externos.
- Não inventar documento, chave NF-e ou enquadramento DC-e.
- A chave de criptografia é crítica: backup seguro e restrição de acesso; perder a chave impede a leitura dos documentos já gravados.
- A migration e os testes são restritos à homologação. Nenhum pedido ou pagamento existente deve ser alterado.
