# Histórico de evolução — WOG COMPUTER

Este documento consolida a trilha de versões e os registros técnicos mantidos no repositório. Não substitui relatórios específicos de cada versão.

## V2.3.x — Base institucional e SEO
- Evolução do site institucional, SEO técnico, sitemap, robots, desempenho e mensuração.
- Relatórios técnicos V2.3.3, V2.3.4 e V2.3.5 preservados no repositório.

## V3.0.0 — Modernização institucional
- Relatório técnico e relatório de SEO/performance preservados.
- Preparação da estrutura para evolução da presença institucional.

## V4.0.0 — Evolução da loja
- Planos de implantação, configuração, catálogo, checklist, revisão técnica de segurança e relatórios de homologação preservados.
- Documentos originais V4.0.0 mantidos como histórico.

## V5.0.0 — Plataforma de comércio eletrônico
- Estrutura D1 para produtos, categorias, variantes, estoque, clientes, endereços, carrinhos, pedidos, pagamentos, envios, rastreamento, usuários, perfis, permissões e auditoria.
- Catálogo inicial de 119 produtos e expansão de categorias.
- Painel administrativo, autenticação com sessões persistidas, controle de permissões, Cloudinary e integração Mercado Pago.
- Regras de estoque: carrinho não reserva; reserva técnica no checkout; baixa definitiva após confirmação de pagamento.
- Documentação e relatórios V5.0.0 mantidos.

## V5.1.0 — Gestão e logística
- Evolução da Central de Gestão, pesquisa, filtros, fichas detalhadas e indicadores.
- Integração Melhor Envio OAuth2 Sandbox, recuperação de serviço de frete, fluxo de etiquetas, impressão e rastreamento.
- Correções incrementais de checkout, CEP, recuperação de frete e experiência do painel registradas nos commits e relatórios V5.1.0.
- D1 de homologação preservado; histórico de implantação alerta para divergência entre arquivos de migration 0005 e estado remoto, que deve ser reconciliada antes de qualquer nova migration.

## V5.2.0 — Gestão empresarial integrada (em implantação/homologação)
- Planejamento de CRM, fornecedores, transportadoras, parceiros, prestadores locais, veículos e credenciais.
- Portal público de cadastro de parceiros com validação e aprovação administrativa.
- Frete local automático com ajuste administrativo auditável; mínimo inicial de R$ 20,00 em Vitória/ES.
- Documentos de despacho e transporte, gestão financeira, permissões em Português Brasil e auditoria.
- Migration incremental 0007 preparada na branch de homologação; sua aplicação remota e a integração completa dependem da reconciliação do histórico D1 e da conclusão das telas/APIs.

## Regras permanentes de continuidade
- Manter versões anteriores e branches de referência.
- Não alterar Production nem `main` durante homologação.
- Nunca versionar segredos ou documentos pessoais.
- Nunca reaplicar migrations/seeds já executadas.
- Homologação local não equivale a teste remoto integrado.
