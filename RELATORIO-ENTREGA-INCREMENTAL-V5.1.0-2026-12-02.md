# Relatório de entrega incremental — WOG COMPUTER V5.1.0
**Data:** 02/12/2026  
**Branch-alvo:** `wog-5.1.0-homologacao`  
**Ambiente:** Cloudflare Pages Preview / D1 homologação

## Arquivos atualizados
- `functions/api/[[path]].js`: OAuth2 Melhor Envio Sandbox, state de uso único, troca de authorization code, criptografia AES-GCM dos tokens em D1, renovação transparente e preferência OAuth nas consultas de frete/checkout.
- `admin/index.html`: painel de conexão do Melhor Envio dentro da área Envios; ajuste visual e semântico da coluna Ação dos produtos; botão de edição em formato de lápis alinhado na coluna correta; correção do retorno ao topo absoluto.
- `database/migrations-v5/0005_melhor_envio_oauth_shipments.sql`: tabelas para credenciais OAuth e state, além de metadados adicionais para o ciclo de etiquetas.
- `MATRIZ-VARIAVEIS-V5.1.0.md`: branch e Secrets OAuth atualizados.
- `IMPLEMENTACAO-MELHOR-ENVIO-V5.1.0.md`: runbook de cadastro, callback, permissões, Secrets, fluxo e limites.

## Preservação
- `wrangler.toml` mantém o mesmo binding e ID do D1 de homologação.
- Não foi alterado o D1 remoto.
- Não foram removidos ou recriados produtos, variantes, categorias, clientes, pedidos, pagamentos ou histórico.
- Seeds existentes mantêm os 119 produtos.
- Cotação existente do Melhor Envio foi preservada; o backend agora pode usar OAuth quando conectado e mantém fallback temporário para `MELHORENVIO_TOKEN`.
- Mercado Pago, Cloudinary, site institucional, loja e checkout foram preservados.
- Regra do carrinho de 24 horas e baixa de estoque após pagamento permanece inalterada.

## Testes executados localmente
Execução de `bash scripts/validate-v5.sh`:
- `node --check` do backend: aprovado.
- JavaScript inline do painel, loja e checkout: aprovado.
- Migrations e seeds em SQLite isolado: aprovados.
- Integridade referencial: aprovada.
- Contagem de categorias: 172 (27 principais + 145 subcategorias).
- Produtos: 119.
- Variantes: 119.
- Trigger de disponibilidade por estoque: aprovado.
- Regra de carrinho/reserva/baixa de estoque: aprovada.
- Schema OAuth e metadados de etiquetas: aprovado.
- Referências estáticas Mercado Pago Orders API e isolamento Cloudinary/Sandbox: aprovadas.

## O que ainda depende do ambiente remoto
Esta entrega não foi publicada no GitHub nem implantada no Cloudflare. Também não foi possível autenticar no Melhor Envio porque o aplicativo ainda não foi cadastrado e não há Client ID/Secret OAuth disponíveis.

Depois de enviar o ZIP para a branch:
1. Aplicar a migration `0005_melhor_envio_oauth_shipments.sql` no D1 de homologação.
2. Obter a URL Preview real da branch no Cloudflare Pages.
3. Cadastrar o aplicativo Sandbox usando o callback exato exibido pelo painel.
4. Cadastrar os Secrets indicados na matriz.
5. Autorizar pelo painel administrativo.
6. Repetir o teste de cotação já conhecido (CEP e opções de transportadoras).
7. Em seguida, concluir e testar inserção no carrinho do Melhor Envio, compra, geração, impressão e rastreamento.

## Limite fiscal/logístico das etiquetas
O ciclo de etiquetas exige informações completas de remetente e destinatário, volumes e declaração fiscal. Para envios comerciais, a documentação do Melhor Envio exige a chave da NF-e na inserção no carrinho. O checkout atual não coleta todos esses dados fiscais/documentais; por isso, esta entrega prepara a autenticação e a estrutura de banco, mas não declara a compra de etiquetas como funcionalidade pronta para produção.

**Conclusão:** pacote atualizado e validado estaticamente para continuar a homologação. Não é autorização para publicar em produção.
