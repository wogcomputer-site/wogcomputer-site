# Checklist de homologação — WOG COMPUTER V5.2.0

## 0. Segurança do ambiente
- [ ] Confirmar branch `wog-5.2.0-homologacao`.
- [ ] Confirmar Cloudflare Pages Preview e URL do deploy.
- [ ] Confirmar binding D1 `wogcomputer-v5-homologacao` e ID `363c0948-8132-4b75-922c-ae8cd9980610`.
- [ ] Confirmar que Production e `main` não receberam alterações.
- [ ] Conferir histórico remoto de migrations antes de aplicar qualquer arquivo.
- [ ] Conferir MIGRATIONS-D1-V5.2.0.md; aplicar somente a migration 0008 após confirmar o Preview, a branch e o resultado de CI.
- [ ] Confirmar Secrets apenas no Preview.

## 1. Interface e permissões
- [ ] Todos os módulos, grupos, ações, estados e mensagens em Português Brasil.
- [ ] Novas permissões V5.2.0 atribuídas somente ao Superadministrador.
- [ ] Chaves internas de permissões preservadas.
- [ ] Superadministrador mantém acesso integral.
- [ ] Perfis existentes não perdem permissões.
- [ ] Usuário sem permissão não acessa API diretamente.
- [ ] Auditoria registra ator, data, ação e entidade.

## 2. Clientes / CRM
- [ ] Compra com e-mail já existente atualiza a ficha, sem duplicar cliente.
- [ ] Compra nova cria ficha de cliente.
- [ ] Endereço de entrega contém CEP, logradouro, número, bairro, cidade e UF.
- [ ] Checkout de entrega não permite avançar sem endereço completo.
- [ ] Retirada na loja não exige endereço de entrega.
- [ ] Ficha do pedido apresenta CEP de destino, não apenas CEP de origem do remetente.
- [ ] Histórico de compras e pagamentos permanece consistente.

## 3. Portal público de parceiros
- [ ] Página "Seja um parceiro WOG" disponível no institucional.
- [ ] Categorias: transportadora, motoboy, taxista, motorista particular, fornecedor e prestador.
- [ ] Cadastro público exige consentimentos versionados e informa finalidade/retensão.
- [ ] Honeypot, limitação de requisições e validação no servidor.
- [ ] Upload limitado por tipo/tamanho, verificação de conteúdo e armazenamento privado.
- [ ] Nenhum documento fica acessível por URL pública permanente.
- [ ] Candidatura inicia como pendente.
- [ ] Protocolo de candidatura e consulta segura de status.

## 4. Validação profissional
- [ ] Taxista: credencial/permissão, titularidade e vínculo de condutor auxiliar conferidos conforme regra municipal aplicável.
- [ ] Motofrete: CNH, EAR, curso, veículo e autorizações aplicáveis conferidos.
- [ ] Motorista particular: requisitos da modalidade e legislação local conferidos.
- [ ] Transportadora: CNPJ, representante, regularidade e documentos contratuais conferidos.
- [ ] Documentos vencidos geram bloqueio operacional conforme regra.
- [ ] Aprovação/reprovação exige usuário responsável e motivo.
- [ ] Revisão jurídica dos termos e contratos concluída.

## 5. Estoque e compras
- [ ] Movimentação de entrada, saída, devolução, perda e ajuste registra motivo e auditoria.
- [ ] Saídas nunca reduzem estoque abaixo do saldo reservado.
- [ ] Ordem de compra somente pode ser enviada após criada.
- [ ] Recebimento parcial/total atualiza estoque e histórico sem exceder quantidade pedida.
- [ ] Fornecedor inativo não pode receber nova ordem.

## 6. Frete e entregas
- [ ] Cotação automática usa origem/destino, modalidade, peso, dimensões e regra vigente.
- [ ] Vitória/ES aplica mínimo de R$ 20,00.
- [ ] Vila Velha, Cariacica e Serra têm tabelas próprias aprovadas antes de ativação.
- [ ] Ajuste administrativo exige justificativa e gera auditoria.
- [ ] Pedido pago não tem frete alterado silenciosamente.
- [ ] Prestador selecionado está aprovado, ativo, dentro da região e com veículo válido.
- [ ] Ordem de entrega, coleta, rastreio e comprovante registrados.

## 7. Documentos de transporte
- [ ] Distinguir NF-e, CT-e, MDF-e, ordem interna, recibo e comprovante.
- [ ] Exigir documento fiscal quando a operação exigir.
- [ ] Documento interno não substitui documento fiscal obrigatório.
- [ ] Identificador, emitente, data, pedido e arquivo registrados.

## 8. Financeiro
- [ ] Contas a pagar/receber não duplicam pagamentos do gateway.
- [ ] Conciliação por transação externa.
- [ ] Estornos e cancelamentos preservam trilha de auditoria.
- [ ] Margem considera custo do produto, taxas, frete e despesas registradas.
- [ ] Relatórios conferidos com pedidos e extratos de teste.

## 9. Regressão V5.1.0
- [ ] Login, sessões, perfis e bloqueio de usuários.
- [ ] Catálogo, categorias, produtos, estoque e carrinho.
- [ ] Reserva técnica somente no checkout; baixa somente após pagamento.
- [ ] Mercado Pago Sandbox e webhooks.
- [ ] Melhor Envio Sandbox: OAuth, cotação, etiqueta, impressão e rastreamento.
- [ ] Busca nas abas e fichas detalhadas.
- [ ] Site institucional e loja sem regressões.

## Critério de liberação
A homologação integrada só pode ser declarada aberta após migration aplicada no D1 correto, deploy Preview verificado, testes críticos aprovados e pendências de segurança/documentos resolvidas. Não promover para Production nesta etapa.
