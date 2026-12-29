# WOG COMPUTER — Plataforma V5.1.0
## Pacote de homologação e evolução da plataforma

**Empresa:** WOG COMPUTER — Comércio e Serviços de Informática  
**Site oficial:** https://wogcomputer.com.br/  
**Versão do projeto:** V5.1.0  
**Branch de desenvolvimento:** `wog-5.1.0-homologacao`  
**Ambiente:** Homologação  
**Arquitetura institucional:** HTML5, CSS3 e JavaScript  
**Backend:** Cloudflare Pages Functions  
**Banco de dados:** Cloudflare D1  
**Hospedagem e publicação:** GitHub / Cloudflare Pages  

---

## 1. APRESENTAÇÃO DO PROJETO

A WOG COMPUTER V5.1.0 representa a evolução da plataforma institucional e comercial da WOG COMPUTER, com continuidade do desenvolvimento da loja virtual, painel administrativo, gerenciamento de produtos, controle de estoque e integrações externas.

O projeto tem como objetivo consolidar uma plataforma própria de comércio eletrônico, inspirada em funcionalidades e experiências de marketplaces como Mercado Livre, Magazine Luiza e Amazon, mantendo a identidade visual e comercial da WOG COMPUTER.

Esta versão é desenvolvida em ambiente independente de homologação, permitindo implementar, corrigir, testar e validar os recursos antes de qualquer disponibilização em produção.

A evolução deve preservar as funcionalidades já aprovadas, evitando alterações desnecessárias na estrutura institucional e nos recursos existentes.

## 2. CONTROLE DE VERSÕES

| Versão | Descrição |
|---|---|
| V2.3.5 | Base funcional institucional fornecida pelo responsável pelo projeto. |
| V3.0.0 | Modernização institucional, imagens otimizadas, SEO e melhorias de desempenho. |
| V4.0.0 | Desenvolvimento inicial do catálogo, banco de dados e painel administrativo. |
| V5.0.0 | Evolução da loja virtual, estrutura administrativa e preparação das integrações comerciais. |
| V5.1.0 | Nova etapa de evolução, organização, modernização e homologação da plataforma. |

**Regra de versionamento:** toda documentação, relatório, matriz de configuração e checklist referentes a esta etapa devem identificar corretamente a versão V5.1.0.

As referências às versões anteriores devem permanecer somente quando representarem histórico, documentação técnica ou funcionalidades herdadas.

## 3. BASE INSTITUCIONAL

A base institucional V3.0.0 deve permanecer preservada durante a evolução da plataforma.

### Funcionalidades institucionais

- Página institucional da WOG COMPUTER.
- Apresentação de nove soluções comerciais.
- Navegação responsiva e menu para dispositivos móveis.
- Formulário de orçamento integrado ao WhatsApp.
- Links para WhatsApp, Instagram, Facebook e LinkedIn.
- Integração com Google Analytics 4.
- Eventos de acompanhamento de conversões e interações.
- Metadados SEO.
- Open Graph e Twitter Cards.
- Dados estruturados JSON-LD.
- Arquivos robots.txt e sitemap.xml.
- Domínio personalizado wogcomputer.com.br.

### Regras de preservação

A evolução da loja não deve comprometer:

- Estrutura institucional existente.
- Identidade visual da empresa.
- Navegação e responsividade.
- Conteúdo comercial.
- Formulários e canais de atendimento.
- Rastreamento e métricas existentes.
- Configurações de SEO.

Qualquer alteração na estrutura institucional deve ter justificativa técnica e validação prévia.

## 4. LOJA VIRTUAL — ESTRUTURA COMERCIAL

A loja virtual é parte integrante do site institucional.

Sua arquitetura deve permitir a comercialização de produtos e equipamentos de informática, com gerenciamento centralizado pelo painel administrativo.

### 4.1. Catálogo de produtos

O catálogo deverá contemplar:

- Cadastro de produtos.
- Edição individual de produtos.
- Exclusão controlada de produtos.
- Organização por categorias.
- Cadastro de imagens.
- Nome e descrição comercial.
- Preços de venda.
- Controle de estoque.
- Referências ilustrativas quando aplicável.
- Disponibilidade automática conforme estoque.
- Consulta de informações dos produtos.
- Exibição de produtos na vitrine.

### 4.2. Catálogo inicial

O projeto possui histórico de importação de 119 produtos.

A preservação desse catálogo é requisito importante da evolução da plataforma.

Regras:

- Preservar os nomes e preços originais do catálogo de referência.
- Não excluir produtos sem autorização.
- Não substituir informações comerciais sem aprovação.
- Não inserir descrições demonstrativas genéricas.
- Não apresentar preços ou estoques fictícios como ofertas reais.
- Manter os produtos individualmente editáveis.

### 4.3. Controle automático de estoque

A disponibilidade comercial deve acompanhar a quantidade efetiva em estoque.

| Quantidade | Situação esperada |
|---|---|
| 0 | Indisponível |
| 1 ou mais | Ativo / Disponível |

O sistema deve atualizar automaticamente a disponibilidade quando houver alteração do estoque.

Não deve ser necessário alterar manualmente o status do produto para disponibilizá-lo após a atualização da quantidade.

A implementação deve considerar a relação entre produtos e suas variantes, respeitando a estrutura efetiva do banco de dados.

### 4.4. Carrinho de compras

O carrinho deverá contemplar:

- Inclusão de produtos disponíveis.
- Alteração de quantidades.
- Remoção de itens.
- Atualização dos valores.
- Validação de estoque.
- Bloqueio de compra de produtos indisponíveis.
- Persistência adequada dos itens.
- Reserva temporária de estoque, quando implementada.

Existe como requisito de evolução a possibilidade de reserva de carrinho por 24 ou 48 horas.

A reserva deverá possuir controle de expiração e liberação automática de estoque, evitando retenções indevidas.

## 5. PAINEL ADMINISTRATIVO

O painel administrativo está localizado em:

`/admin/`

O acesso é restrito a usuários autorizados.

### 5.1. Recursos administrativos

A estrutura administrativa contempla:

- Login administrativo.
- Autenticação por sessão.
- Cookie de sessão com configuração segura.
- Limitação de tentativas de login.
- Consulta de categorias.
- Listagem de produtos.
- Cadastro de produtos.
- Gerenciamento de imagens.
- Upload de imagens com assinatura gerada pelo backend.
- Gerenciamento de estoque.
- Controle de disponibilidade.
- Área administrativa protegida.

### 5.2. Gerenciamento de usuários

A evolução administrativa deverá contemplar:

- Cadastro de usuários administrativos.
- Edição de usuários.
- Ativação e desativação de contas.
- Definição de permissões.
- Controle de acesso por perfil.
- Identificação do superadministrador.

### 5.3. Superadministrador

O projeto possui uma conta de superadministrador criada para gerenciamento administrativo.

A conta deverá manter privilégios compatíveis com as responsabilidades de administração geral da plataforma.

A gestão de usuários e permissões deve respeitar as regras de segurança e autenticação.

Nenhuma credencial deverá ser registrada diretamente nos arquivos públicos do repositório.

### 5.4. Regras de administração

- Não permitir acesso administrativo sem autenticação.
- Não permitir alteração de produtos por usuários sem autorização.
- Validar os dados no frontend e no backend.
- Registrar adequadamente operações comerciais relevantes.
- Preservar a integridade dos dados.
- Não permitir que a edição de estoque comprometa a disponibilidade de outros produtos.

## 6. BACKEND E API

A API está organizada em:

`/functions/api/`

A aplicação utiliza Cloudflare Pages Functions para processar as operações do backend.

As funcionalidades devem respeitar a separação entre frontend, backend, banco de dados e serviços externos.

### Responsabilidades da API

- Autenticação administrativa.
- Controle de sessões.
- Consulta de produtos.
- Cadastro e atualização de produtos.
- Gerenciamento de categorias.
- Controle de estoque.
- Validação de disponibilidade.
- Operações relacionadas ao carrinho.
- Processamento de pedidos.
- Comunicação com o gateway de pagamento.
- Recepção e processamento de Webhooks.
- Integração com serviços externos.

Toda operação sensível deve ser validada no backend.

## 7. BANCO DE DADOS — CLOUDFLARE D1

O banco de dados utiliza Cloudflare D1.

A estrutura deverá preservar a integridade e o relacionamento entre as tabelas.

### Estruturas funcionais do projeto

- Produtos.
- Categorias.
- Variantes de produtos.
- Estoque.
- Usuários administrativos.
- Sessões.
- Pedidos.
- Itens dos pedidos.
- Pagamentos.
- Eventos de pagamento.

### Regras de banco de dados

- Utilizar migrations versionadas.
- Não executar migrations duplicadas.
- Não excluir histórico comercial sem autorização.
- Validar relacionamentos e restrições.
- Preservar a integridade referencial.
- Separar homologação e produção.
- Verificar o banco de destino antes de qualquer alteração.

### Controle de migrations

As migrations devem permanecer organizadas na estrutura definida para a V5.1.0.

Antes de executar qualquer migration:

1. Identificar o banco de dados de destino.
2. Conferir o histórico de migrations.
3. Verificar se a migration já foi aplicada.
4. Analisar possíveis conflitos.
5. Executar em homologação.
6. Validar o resultado antes de prosseguir.

**Não alterar o banco de produção durante os procedimentos de homologação.**

## 8. INTEGRAÇÃO MERCADO PAGO

A integração com Mercado Pago faz parte da evolução comercial da plataforma.

O projeto utiliza uma aplicação específica de testes:

**WOG COMPUTER - LOJA VIRTUAL V5**

A integração deverá permitir o processamento de pagamentos relacionados aos pedidos realizados na loja.

### 8.1. Recursos previstos

- Integração com a API de pagamentos.
- Criação de preferência ou operação de pagamento conforme o fluxo escolhido.
- Checkout.
- Identificação do pedido.
- Associação entre pedido e pagamento.
- Registro da forma de pagamento.
- Consulta do status.
- Tratamento de pagamentos aprovados.
- Tratamento de pagamentos pendentes.
- Tratamento de pagamentos recusados.
- Registro de eventos de pagamento.

### 8.2. Formas de pagamento previstas

- PIX.
- Cartão de crédito.
- Cartão de débito, conforme disponibilidade e modalidade da integração.
- Boleto bancário, conforme disponibilidade da modalidade contratada.

A disponibilidade efetiva depende da configuração e dos recursos habilitados na conta Mercado Pago.

### 8.3. Segurança

- Utilizar credenciais próprias de homologação.
- Manter Access Token exclusivamente em secrets.
- Não expor credenciais no JavaScript público.
- Não inserir tokens em arquivos versionados.
- Validar as respostas no backend.
- Não considerar o retorno visual do checkout como confirmação de pagamento.
- Registrar os eventos recebidos e processados.

### 8.4. Validação

A integração somente deverá ser considerada homologada após testes completos de criação, processamento, atualização e confirmação dos pagamentos.

## 9. WEBHOOKS — NOTIFICAÇÕES DE PAGAMENTO

Os Webhooks são responsáveis por receber notificações enviadas pelo Mercado Pago sobre alterações no estado dos pagamentos.

### Requisitos

- Configuração da URL de notificação.
- Recepção de notificações.
- Validação da autenticidade.
- Consulta do pagamento junto ao provedor.
- Identificação do pedido correspondente.
- Atualização do status do pagamento.
- Registro dos eventos recebidos.
- Tratamento de notificações repetidas.
- Proteção contra processamento duplicado.
- Tratamento de erros e tentativas de reprocessamento.

### Regra fundamental

A confirmação de pagamento não deve depender exclusivamente do redirecionamento do comprador após o checkout.

O backend deverá confirmar o estado do pagamento por meio da comunicação autenticada com o Mercado Pago.

Os
