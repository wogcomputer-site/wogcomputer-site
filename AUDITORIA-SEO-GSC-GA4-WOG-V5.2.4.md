# Auditoria SEO, Google Search Console e GA4 — WOG COMPUTER

**Data da auditoria:** 17/12/2026  
**Branch de trabalho:** `wog-v5.2.4`  
**Produção consultada no Git:** `main`  
**Escopo:** auditoria estática do código e da configuração versionada. Não representa acesso autenticado ao Search Console, GA4 ou Cloudflare.

## 1. Resultado executivo

A produção já contém uma base técnica de SEO e GA4. Entretanto, a auditoria encontrou um bloqueio que precisa ser corrigido: o `robots.txt` da produção desautoriza o rastreamento de `/loja/`, embora a página da loja esteja marcada como indexável. O sitemap publicado no repositório contém somente a página inicial.

As correções de rastreamento foram preparadas exclusivamente em `wog-v5.2.4`. Não foram publicadas em `main`.

## 2. O que já existe na produção (`main`)

### SEO on-page da página inicial

- Title: `WOG COMPUTER | TI, Segurança e Suporte em Vitória-ES`.
- Meta description presente.
- `robots` e `googlebot` com `index, follow`.
- URL canonical para `https://wogcomputer.com.br/`.
- Open Graph e Twitter Cards.
- Imagem de compartilhamento declarada.
- Conteúdo em português brasileiro, com seções de infraestrutura de TI, segurança da informação, backup em nuvem, suporte, redes e conectividade, contratos de TI, marketing e presença digital.

### Dados estruturados

O HTML inclui JSON-LD com `ComputerStore` e `WebSite`, endereço, telefone, e-mail, área atendida e perfis sociais. Os dados devem ser revisados para refletir somente informações atuais e verificáveis. Validar no Rich Results Test e na inspeção de URL depois da publicação.

### GA4

- Medição configurada no HTML com o ID `G-Y3W56JDHZ1`.
- O JavaScript inclui rastreamento de cliques no WhatsApp, interesse em serviços, CTAs de orçamento, navegação, redes sociais, e-mail e abertura do fluxo de orçamento.
- O código envia `generate_lead` quando o formulário válido é encaminhado para abertura do WhatsApp. Esse evento significa intenção/encaminhamento, não comprova que a mensagem foi enviada nem que o lead foi atendido.
- O código inclui parâmetros UTM e monitoramento de seções.
- A presença do código não comprova recebimento de eventos na propriedade GA4. Confirmar no DebugView e Tempo real; revisar eventos principais e exclusões de tráfego interno.

## 3. Problemas e limites identificados

1. `robots.txt` em `main` contém `Disallow: /loja/`. Isso impede o rastreamento normal da loja pelo Googlebot. A loja, por outro lado, contém `index,follow` e canonical própria.
2. `sitemap.xml` em `main` lista apenas a raiz do domínio. A página pública `/loja/` não está listada.
3. A página institucional usa navegação de views via JavaScript e mantém várias seções no mesmo documento. Para ampliar a relevância em pesquisas específicas, é recomendável criar páginas HTML indexáveis, cada uma com URL, title, description, H1, canonical e conteúdo original próprios.
4. A loja monta produtos dinamicamente a partir da API. Não presumir que URLs de produto estejam indexáveis; confirmar se cada produto possui URL pública estável, HTML renderizável e metadados próprios antes de incluí-lo no sitemap.
5. A existência do código GA4 não comprova configuração de Search Console.
6. Não foi encontrada prova de verificação do Search Console no HTML versionado. Isso não significa que a propriedade não esteja verificada: a verificação pode estar feita por registro DNS TXT ou por outro método fora do repositório.
7. A busca pública realizada nesta auditoria não apresentou o domínio como resultado direto para as consultas exatas testadas. Isso não substitui o relatório de indexação do Search Console nem confirma ausência total do índice.

## 4. Correções preparadas nesta branch

- Remover o bloqueio indevido de `/loja/` no `robots.txt`.
- Manter bloqueados diretórios administrativos, APIs e protótipos.
- Incluir a página inicial e a página pública da loja no sitemap.
- Manter canonical HTTPS sem www, consistente com a URL oficial usada no site.

Essas alterações só entram em vigor após homologação e publicação autorizada.

## 5. Verificações externas ainda necessárias

### Google Search Console

- Confirmar propriedade de domínio `wogcomputer.com.br` e validação DNS TXT.
- Confirmar se `www.wogcomputer.com.br` redireciona para o domínio canônico e se ambas as variantes estão cobertas pela propriedade.
- Conferir relatório de indexação, ações manuais, problemas de segurança e experiência da página.
- Enviar/confirmar `https://wogcomputer.com.br/sitemap.xml`.
- Inspecionar a página inicial e `/loja/`; solicitar indexação após publicação.
- Avaliar consultas, impressões, cliques, CTR e posição por página e consulta.

### Google Analytics 4

- Confirmar que o fluxo Web associado ao ID `G-Y3W56JDHZ1` recebe dados do domínio correto.
- Validar `page_view`, `whatsapp_click`, `service_interest_click`, `quote_cta_click` e `generate_lead`.
- Marcar como evento principal somente os eventos que representem a conversão definida pela empresa.
- Não enviar nome, telefone, e-mail, empresa ou texto livre de formulários como parâmetros do GA4.
- Verificar consentimento de cookies e configuração de privacidade aplicável.

### Google Business Profile

- Confirmar que o perfil da empresa está reivindicado e verificado.
- Padronizar nome, endereço, telefone, horário e categoria com o site.
- Cadastrar serviços reais, fotos próprias e área de atendimento correta.
- Solicitar avaliações genuínas de clientes, sem incentivos proibidos.

## 6. Próxima evolução de SEO de conteúdo

Priorizar páginas próprias e úteis, sem criar páginas repetitivas ou recheadas artificialmente de palavras-chave:

- Infraestrutura de TI para empresas em Vitória e Grande Vitória.
- Suporte e manutenção de TI para empresas.
- Segurança da informação e proteção de dados.
- Backup em nuvem e recuperação de dados.
- Redes corporativas, Wi-Fi, servidores e Microsoft 365.
- Contratos de suporte, SLA e gestão de TI.

Cada página deve explicar serviços, escopo, processo de atendimento, público atendido, limites, perguntas frequentes e formas de contato. Usar casos reais autorizados e resultados comprováveis.

## 7. Segurança de implantação

- Esta auditoria e as correções foram preparadas em `wog-v5.2.4`.
- Nenhuma alteração foi feita em `main`.
- Nenhuma alteração foi feita no Cloudflare, DNS, Search Console ou GA4.
- Nenhum banco D1 foi consultado ou alterado.
- Não há garantia de posição ou prazo de indexação. Sitemap e dados estruturados ajudam descoberta e compreensão, mas não garantem indexação ou ranking.
