# Checklist de homologação — WOG COMPUTER V5.2.0

## 0. Segurança do ambiente
- [x] Branch de trabalho `wog-5.2.0-homologacao` confirmada no Git.
- [x] Binding D1 aponta para `wogcomputer-v5-homologacao`, ID `363c0948-8132-4b75-922c-ae8cd9980610`.
- [x] Preview da branch publicado com sucesso no commit `ccbdfe01eb190df209a3201d76ad31a719d0d562`: https://wog-5-2-0-homologacao.wogcomputer-site.pages.dev.
- [ ] Confirmar que Production, `main` e o domínio institucional de produção permanecem inalterados.
- [x] Histórico remoto reconciliado antes da aplicação.
- [x] Migration `0008_business_management_v5_2.sql` aplicada no D1 de homologação em 06/12/2026; 45 comandos executados em 16,18s.
- [x] Consulta posterior do Wrangler confirmou `No migrations to apply!`.
- [ ] Confirmar Secrets exclusivamente no ambiente Preview; nunca registrar valores no Git.

## 1. Interface e permissões
- [ ] Todos os módulos, grupos, ações, estados e mensagens em Português Brasil.
- [x] Novas permissões V5.2.0 concedidas somente ao Superadministrador pela migration.
- [ ] Superadministrador mantém acesso integral no painel real.
- [ ] Perfis existentes mantêm suas permissões.
- [ ] Usuário sem permissão não acessa API diretamente.
- [ ] Auditoria registra ator, data, ação e entidade nas operações críticas.

## 2. Clientes / CRM
- [ ] Compra com e-mail existente atualiza a ficha sem duplicar cliente.
- [ ] Compra nova cria ficha de cliente.
- [ ] Endereço de entrega contém CEP, logradouro, número, bairro, cidade e UF.
- [ ] Checkout de entrega não permite avançar sem endereço completo.
- [ ] Retirada na loja não exige endereço de entrega.
- [ ] Ficha do pedido apresenta CEP de destino, não apenas CEP de origem do remetente.
- [ ] Histórico de compras e pagamentos permanece consistente.
- [ ] Completar ficha detalhada, contatos, notas e acompanhamento comercial.

## 3. Portal público de parceiros e documentos
- [ ] Página pública "Seja um parceiro WOG" disponível no institucional.
- [ ] Categorias: transportadora, motoboy, taxista, motorista particular, fornecedor e prestador.
- [ ] Cadastro público exige consentimentos versionados e informa finalidade/retenção.
- [ ] Honeypot, limitação de requisições e validação no servidor.
- [ ] Upload limitado por tipo/tamanho, verificação de conteúdo e armazenamento privado.
- [ ] Nenhum documento fica acessível por URL pública permanente.
- [ ] Candidatura inicia como pendente e possui protocolo/consulta segura.
- [ ] Aprovação/reprovação exige usuário responsável e motivo.
- [ ] Revisão jurídica dos termos e contratos concluída.

## 4. Validação profissional
- [ ] Taxista: credencial/permissão, titularidade e vínculo de condutor auxiliar conferidos conforme regra municipal aplicável.
- [ ] Motofrete: CNH, EAR, curso, veículo e autorizações aplicáveis conferidos.
- [ ] Motorista particular: requisitos da modalidade e legislação local conferidos.
- [ ] Transportadora: CNPJ, representante, regularidade e documentos contratuais conferidos.
- [ ] Documentos vencidos geram bloqueio operacional conforme regra.

## 5. Estoque e compras
- [ ] Movimentação de entrada, saída, devolução, perda e ajuste registra motivo e auditoria.
- [ ] Saídas nunca reduzem estoque abaixo do saldo reservado.
- [ ] Ordem de compra somente pode ser enviada após criada.
- [ ] Recebimento parcial/total atualiza estoque e histórico sem exceder quantidade pedida.
- [ ] Fornecedor inativo não pode receber nova ordem.
- [ ] Testar fluxo real de compra/recebimento no painel.

## 6. Frete e entregas
- [ ] Cotação automática usa origem/destino, modalidade, peso, dimensões e regra vigente.
- [ ] Vitória/ES aplica mínimo de R$ 20,00.
- [ ] Vila Velha, Cariacica e Serra têm tabelas próprias aprovadas antes de ativação.
- [ ] Ajuste administrativo exige justificativa e gera auditoria.
- [ ] Pedido pago não tem frete alterado silenciosamente.
- [ ] Prestador selecionado está aprovado, ativo, dentro da região e com veículo válido.
- [ ] Ordem de entrega, coleta, rastreio e comprovante registrados.
- [ ] Fluxo Melhor Envio: cotação, compra, geração, impressão e rastreamento de etiqueta.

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

## 9. Regressão V5.1.0 e jornada de compra
- [ ] Login, sessões, perfis e bloqueio de usuários.
- [ ] Catálogo, categorias, produtos, estoque, carrinho e checkout.
- [ ] Reserva técnica somente no checkout; baixa somente após pagamento.
- [ ] Mercado Pago Sandbox e webhooks.
- [ ] Melhor Envio Sandbox: OAuth, cotação, etiqueta, impressão e rastreamento.
- [ ] Busca nas abas e fichas detalhadas.
- [ ] Site institucional e loja sem regressões.

## Critério de liberação
A migration 0008 está aplicada no D1 de homologação, mas a homologação integrada permanece aberta. O Preview do commit `ccbdfe01eb190df209a3201d76ad31a719d0d562` já foi publicado com sucesso. A homologação integrada permanece aberta: testar as jornadas críticas no Preview, conferir permissões/auditoria e concluir as pendências de segurança e documentos antes de declarar a V5.2.0 pronta. Não promover para Production nesta etapa.
