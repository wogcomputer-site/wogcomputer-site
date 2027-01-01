/* WOG COMPUTER V5.2.0 — Estrutura modular administrativa.
   Integra apenas rotas já existentes. Módulos sem API operacional são identificados
   como pendentes, sem dados fictícios ou ações simuladas. */
(() => {
  "use strict";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
  const money = cents => (Number(cents || 0) / 100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
  const api = async (path, options={}) => {
    const response = await fetch("/api/" + path, {
      credentials:"same-origin",
      headers:{"Accept":"application/json",...(options.headers||{})},
      ...options
    });
    const data = await response.json().catch(()=>({}));
    if (!response.ok) throw new Error(data.error || "Não foi possível carregar os dados.");
    return data;
  };
  const waitForShell = () => {
    const shell = document.querySelector(".admin-shell");
    if (!shell || shell.dataset.v520Ready) return false;
    const nav = shell.querySelector(".admin-nav");
    const main = shell.querySelector(".admin-main");
    if (!nav || !main) return false;
    shell.dataset.v520Ready = "1";
    install(nav, main);
    return true;
  };
  const observer = new MutationObserver(() => waitForShell());
  observer.observe(document.documentElement,{childList:true,subtree:true});
  document.addEventListener("DOMContentLoaded",waitForShell);
  waitForShell();

  function install(nav, main) {
    let cjImportQueue=[];
    const oldButtons = [...nav.querySelectorAll("[data-module]")];
    const legacy = Object.fromEntries(oldButtons.map(b=>[b.dataset.module,b]));
    const definitions = [
      ["home","▦","Central de Operações","Dashboard"],
      ["products","▣","Produtos e Estoque","Catálogo e inventário"],
      ["crm","♙","Clientes e CRM","Relacionamento comercial"],
      ["logistics","⇄","Transportadoras e Logística","Fretes e expedição"],
      ["finance","＄","Financeiro","Contas e fluxo de caixa"],
      ["suppliers","▤","Fornecedores","Compras e parceiros"],
      ["orders","▧","Pedidos e Vendas","Ciclo de vendas"],
      ["security","⚙","Administração e Segurança","Acessos e auditoria"],
      ["v530-services","✚","Serviços e Contratos","Catálogo, orçamentos, contratos e ordens de serviço"],
      ["v530-proposals","▤","Catálogo e Propostas","Tabela comercial e documentos PDF"]
    ];
    const permissionModules={home:["dashboard"],products:["products"],crm:["customers"],logistics:["shipments"],finance:["finance"],suppliers:["suppliers"],orders:["orders"],security:["users","roles","audit","settings"],"v530-services":["services"],"v530-proposals":["services","service_quotes"]};
    const grants=window.__wogAdminPermissions||[];
    const canView=id=>!!window.__wogIsSuperAdmin||(permissionModules[id]||[]).some(module=>grants.some(p=>p.module===module&&p.action==="view"));
    const visibleDefinitions=definitions.filter(([id])=>canView(id));
    nav.innerHTML = visibleDefinitions.map(([id,icon,label]) =>
      '<button type="button" data-v520-module="'+id+'"><span class="nav-icon" aria-hidden="true">'+icon+'</span>'+label+'</button>'
    ).join("");
    const pages = {
      inventory: page("inventory","Produtos e Estoque","Consulta de saldos, estoque mínimo e movimentações auditadas.",'<div class="panel"><div class="ops-toolbar"><input id="v520InventorySearch" type="search" placeholder="Pesquisar produto ou SKU"><button type="button" id="v520InventoryReload">Atualizar estoque</button><button type="button" class="secondary" data-v520-legacy="products">Abrir cadastro de produtos</button></div><div id="v520Inventory" class="table-wrap"></div></div><div class="panel"><h2>Registrar movimentação</h2><form id="v520MovementForm"><div class="grid"><div class="field"><label>Variante / SKU</label><select name="variantId" id="v520MovementVariant" required><option value="">Carregue o estoque</option></select></div><div class="field"><label>Tipo</label><select name="movementType"><option value="entrada">Entrada</option><option value="venda">Saída / venda</option><option value="devolucao">Devolução</option><option value="perda">Perda</option><option value="cancelamento">Cancelamento</option><option value="ajuste">Ajuste para baixo</option></select></div><div class="field"><label>Quantidade</label><input name="quantity" type="number" min="1" step="1" required></div><div class="field"><label>Justificativa</label><input name="reason" maxlength="240" required></div></div><div class="actions"><button type="submit">Registrar movimentação</button></div><div id="v520MovementMsg" class="msg" hidden></div></form></div><div class="panel"><h2>Histórico recente</h2><div id="v520Movements" class="table-wrap"></div></div>'),
      crm: page("crm","Clientes e CRM","Cadastro, histórico de compras e relacionamento comercial.",
        '<div class="panel"><div class="ops-toolbar"><input id="v520CustomerSearch" type="search" placeholder="Pesquisar nome, e-mail ou telefone"><button id="v520CustomerReload" type="button">Pesquisar</button></div><div id="v520Customers" class="table-wrap"><p class="muted">Carregue os clientes para consultar a base atual.</p></div></div>'),
      logistics: page("logistics","Transportadoras e Logística","Gestão de transportadoras, regras locais de frete e acompanhamento de etiquetas e rastreamento.",
        '<div class="panel"><div class="bar"><h2>Envios e rastreamento</h2><div class="actions"><button id="v520OpenShipmentOps" type="button">Preparar nova etiqueta</button><button id="v520ShipmentReload" type="button" class="secondary">Atualizar envios</button></div></div><p class="muted">Use as ações abaixo para comprar, gerar, imprimir e consultar o rastreamento das etiquetas já inseridas no carrinho do Melhor Envio. Para preparar um novo envio, abra a gestão completa de etiquetas.</p><div id="v520Shipments" class="table-wrap"><p class="muted">Carregue os envios registrados.</p></div></div><div class="panel"><h2>Cadastrar transportadora</h2><form id="v520CarrierForm"><div class="grid"><div class="field"><label>Nome</label><input name="name" required maxlength="180"></div><div class="field"><label>Contato</label><input name="contactName" maxlength="160"></div><div class="field"><label>E-mail</label><input name="email" type="email"></div><div class="field"><label>Telefone</label><input name="phone" maxlength="40"></div><div class="field"><label>Regiões atendidas (separe por vírgula)</label><input name="serviceRegions" placeholder="Vitória/ES, Vila Velha/ES"></div><div class="field"><label>Referência do contrato</label><input name="contractReference" maxlength="120"></div></div><div class="actions"><button type="submit">Cadastrar transportadora</button></div><div id="v520CarrierMsg" class="msg" hidden></div></form><div class="ops-toolbar"><input id="v520CarrierSearch" type="search" placeholder="Pesquisar transportadora"><button id="v520CarrierReload" type="button">Pesquisar</button></div><div id="v520Carriers" class="table-wrap"></div></div><div class="panel"><h2>Tabela de frete local</h2><form id="v520RateForm"><div class="grid"><div class="field"><label>Nome da regra</label><input name="name" required maxlength="160"></div><div class="field"><label>Cidade</label><input name="city" required maxlength="100"></div><div class="field"><label>UF</label><input name="state" required maxlength="2" value="ES"></div><div class="field"><label>Modalidade</label><select name="deliveryMode"><option value="taxi">Táxi</option><option value="motoboy">Motoboy</option><option value="private_driver">Motorista particular</option><option value="carrier">Transportadora</option></select></div><div class="field"><label>Valor base (R$)</label><input name="base" type="number" min="0" step="0.01" value="20.00"></div><div class="field"><label>Valor por km (R$)</label><input name="perKm" type="number" min="0" step="0.01" value="0"></div><div class="field"><label>Valor mínimo (R$)</label><input name="minimum" type="number" min="0" step="0.01" value="20.00"></div><div class="field"><label>Valor por kg (R$)</label><input name="perKg" type="number" min="0" step="0.01" value="0"></div></div><div class="actions"><button type="submit">Cadastrar regra de frete</button></div><div id="v520RateMsg" class="msg" hidden></div></form><div id="v520Rates" class="table-wrap"></div></div><div class="panel"><h2>Cadastro e análise de parceiros</h2><form id="v520PartnerForm"><div class="grid"><div class="field"><label>Categoria</label><select name="partnerCategory"><option value="transport_company">Transportadora</option><option value="motoboy">Motoboy</option><option value="taxi">Táxi</option><option value="private_driver">Motorista particular</option><option value="supplier">Fornecedor</option><option value="service_provider">Prestador de serviços</option></select></div><div class="field"><label>Tipo</label><select name="personType"><option value="company">Pessoa jurídica</option><option value="individual">Pessoa física</option></select></div><div class="field"><label>Nome</label><input name="fullName" required maxlength="180"></div><div class="field"><label>Empresa</label><input name="companyName" maxlength="180"></div><div class="field"><label>E-mail</label><input name="email" type="email" required></div><div class="field"><label>Telefone</label><input name="phone" required></div><div class="field"><label>Cidade</label><input name="city"></div><div class="field"><label>UF</label><input name="state" maxlength="2" value="ES"></div></div><div class="actions"><button type="submit">Cadastrar parceiro pendente</button></div><div id="v520PartnerMsg" class="msg" hidden></div></form><div class="ops-toolbar"><input id="v520PartnerSearch" type="search" placeholder="Pesquisar parceiros"><button type="button" id="v520PartnerReload">Pesquisar</button></div><div id="v520Partners" class="table-wrap"></div></div><div class="panel"><h2>Integrações</h2><p class="muted">Mercado Envios e Melhor Envio continuam no fluxo de pedidos e etiquetas já existente. O cadastro de transportadoras e as tabelas locais são gerenciados separadamente.</p></div>'),
      finance: page("finance","Financeiro","Contas a pagar e receber com lançamentos administrativos auditados.",
        '<div class="panel"><h2>Contas financeiras</h2><form id="v520AccountForm"><div class="grid"><div class="field"><label>Nome da conta</label><input name="name" required maxlength="120"></div><div class="field"><label>Tipo</label><select name="accountType"><option value="bank">Banco</option><option value="cash">Caixa</option><option value="payment_gateway">Gateway</option><option value="wallet">Carteira</option><option value="other">Outro</option></select></div><div class="field"><label>Saldo inicial (R$)</label><input name="openingBalance" type="number" step="0.01" value="0"></div></div><div class="actions"><button type="submit">Cadastrar conta</button></div><div id="v520AccountMsg" class="msg" hidden></div></form></div><div class="panel"><h2>Novo lançamento</h2><form id="v520FinanceForm"><div class="grid"><div class="field"><label>Tipo</label><select name="transactionType" required><option value="payable">Conta a pagar</option><option value="receivable">Conta a receber</option></select></div><div class="field"><label>Categoria</label><input name="category" required maxlength="80" placeholder="Ex.: Fornecedor, serviço, venda"></div><div class="field"><label>Descrição</label><input name="description" required maxlength="240"></div><div class="field"><label>Valor (R$)</label><input name="amount" type="number" min="0.01" step="0.01" required></div><div class="field"><label>Vencimento</label><input name="dueDate" type="date" required></div><div class="field"><label>Conta financeira</label><select name="accountId"><option value="">Não vinculada</option></select></div><div class="field"><label>Referência externa (opcional)</label><input name="externalReference" maxlength="160"></div></div><div class="actions"><button type="submit">Registrar lançamento</button></div><div id="v520FinanceMsg" class="msg" hidden></div></form></div><div class="panel"><h2>Movimentações</h2><div class="ops-toolbar"><input id="v520FinanceSearch" type="search" placeholder="Pesquisar lançamento"><select id="v520FinanceType"><option value="">Todos</option><option value="payable">A pagar</option><option value="receivable">A receber</option></select><button id="v520FinanceReload" type="button">Atualizar</button></div><div id="v520FinanceTotals" class="stat-grid"></div><div id="v520Transactions" class="table-wrap">Carregue os lançamentos financeiros.</div></div>'),
      suppliers: page("suppliers","Fornecedores","Cadastro, contatos, produtos fornecidos, compras e histórico de aquisição.",
        '<div class="panel"><h2 id="v520SupplierHeading">Cadastrar fornecedor</h2><form id="v520SupplierForm" method="post"><input type="hidden" name="id"><div class="grid"><div class="field"><label>Tipo</label><select name="supplierType" required><option value="company">Pessoa jurídica</option><option value="individual">Pessoa física</option></select></div><div class="field"><label>Nome / Razão social</label><input name="name" required maxlength="180"></div><div class="field"><label>Nome fantasia</label><input name="tradeName" maxlength="180"></div><div class="field"><label>Razão social complementar</label><input name="legalName" maxlength="180"></div><div class="field"><label>Contato responsável</label><input name="contactName" maxlength="160"></div><div class="field"><label>E-mail</label><input name="email" type="email" maxlength="190"></div><div class="field"><label>Telefone</label><input name="phone" maxlength="40"></div><div class="field"><label>CEP</label><input name="postalCode" maxlength="9"></div><div class="field"><label>Logradouro</label><input name="street" maxlength="180"></div><div class="field"><label>Número</label><input name="number" maxlength="30"></div><div class="field"><label>Complemento</label><input name="complement" maxlength="100"></div><div class="field"><label>Bairro</label><input name="district" maxlength="100"></div><div class="field"><label>Cidade</label><input name="city" maxlength="100"></div><div class="field"><label>UF</label><input name="state" maxlength="2"></div><div class="field"><label>Status</label><select name="status"><option value="pending">Pendente</option><option value="active">Ativo</option><option value="inactive">Inativo</option><option value="blocked">Bloqueado</option></select></div><div class="field"><label>Modelo de fornecimento</label><select name="supplierKind"><option value="traditional">Tradicional</option><option value="dropshipping">Dropshipping</option><option value="hybrid">Híbrido</option></select></div><div class="field"><label>País (ISO)</label><input name="countryCode" value="BR" maxlength="2"></div><div class="field"><label>Moeda padrão</label><input name="defaultCurrency" value="BRL" maxlength="3"></div><div class="field"><label>Fulfillment</label><select name="fulfillmentMode"><option value="manual">Manual</option><option value="api">API</option></select></div><div class="field full"><label>Observações</label><textarea name="notes" maxlength="2000"></textarea></div></div><div class="actions"><button type="submit" id="v520SupplierSubmit">Cadastrar fornecedor</button><button type="button" class="secondary" id="v520SupplierCancel" hidden>Cancelar edição</button></div><div id="v520SupplierMsg" class="msg" hidden></div></form></div><div class="panel"><div class="ops-toolbar"><input id="v520SupplierSearch" type="search" placeholder="Pesquisar fornecedor, e-mail ou telefone"><button id="v520SupplierReload" type="button">Pesquisar</button></div><div id="v520Suppliers" class="table-wrap">Carregue os fornecedores cadastrados.</div></div><div class="panel"><h2>Integrações de fornecedores — V5.3.0</h2><p class="muted">Cadastre a intenção de integração. As credenciais permanecem nos Secrets do Cloudflare; uma integração só será considerada conectada após autenticação real.</p><form id="v530IntegrationForm"><div class="grid"><div class="field"><label>Fornecedor ativo</label><select name="supplierId" id="v530IntegrationSupplier" required><option value="">Carregue fornecedores</option></select></div><div class="field"><label>Conector</label><select name="connectorKey" required><option value="cj_dropshipping">CJ Dropshipping — internacional</option><option value="dslite">DSLite — rede nacional de fornecedores</option><option value="agis">Agis — distribuidora / WebService</option><option value="mirao">Mirão Distribuidora — integração a negociar</option><option value="dslite">Hayamax — via DSLite / cross-docking</option><option value="dslite">Oderço — via DSLite / cross-docking</option><option value="dslite">All Nations — via DSLite / integração a confirmar</option><option value="dropify">Dropify — aguardando acesso</option><option value="custom">Outro fornecedor / API própria</option></select></div><div class="field"><label>Ambiente</label><select name="environment"><option value="sandbox">Sandbox / homologação</option><option value="production">Produção (configuração)</option></select></div></div><div class="actions"><button type="submit">Preparar integração</button><button type="button" class="secondary" id="v530IntegrationReload">Atualizar integrações</button></div><div id="v530IntegrationMsg" class="msg" hidden></div></form><div id="v530Integrations" class="table-wrap">Nenhuma integração carregada.</div><div class="panel" style="margin-top:14px"><h3>WOG Supplier Hub — credenciamento e operação</h3><p class="muted">Registre a evolução comercial de cada fornecedor. Credenciamento, acesso ao catálogo e autorização logística são etapas distintas; nenhuma integração fica conectada por alteração manual.</p><form id="v530SupplierHubOnboardingForm"><div class="grid"><div class="field"><label>Integração</label><select name="integrationId" id="v530HubIntegration" required><option value="">Cadastre uma integração primeiro</option></select></div><div class="field"><label>Credenciamento comercial</label><select name="commercialStatus"><option value="not_requested">Não solicitado</option><option value="requested">Solicitado</option><option value="under_review">Em análise</option><option value="approved">Aprovado</option><option value="rejected">Recusado</option></select></div><div class="field"><label>Acesso ao catálogo</label><select name="catalogAccess"><option value="pending">Pendente</option><option value="granted">Liberado</option><option value="unavailable">Não disponível</option></select></div><div class="field"><label>Envio de pedidos</label><select name="orderSubmissionMode"><option value="manual">Manual / televendas</option><option value="portal">Portal do fornecedor</option><option value="api">API autorizada</option></select></div><div class="field"><label>Modalidade logística autorizada</label><select name="fulfillmentMode"><option value="manual">A definir / manual</option><option value="dropshipping">Dropshipping direto</option><option value="crossdocking">Cross-docking</option><option value="direct">Faturamento direto ao cliente</option></select></div><div class="field"><label>Referência do contrato / protocolo</label><input name="contractReference" maxlength="120" placeholder="Número do contrato ou protocolo"></div></div><div class="actions"><button type="submit">Atualizar credenciamento</button></div><div id="v530HubOnboardingMsg" class="msg" hidden></div></form></div><div class="panel" style="margin-top:14px"><h3>Rede nacional — contatos de credenciamento</h3><div class="table-wrap"><table><thead><tr><th>Parceiro</th><th>Modelo confirmado/publicado</th><th>Próxima ação comercial</th><th>Portal</th></tr></thead><tbody><tr><td><strong>Agis</strong></td><td>WebService de estoque/preço; dropshipping divulgado em programa próprio; intermediação possui regras específicas.</td><td>Cadastro CNPJ, análise de crédito, solicitar WebService e confirmar logística fracionada.</td><td><a href="https://vendas.agis.com.br/saiba-como-se-cadastrar" target="_blank" rel="noopener">Cadastro Agis</a> · <a href="https://vendas.agis.com.br/webservice" target="_blank" rel="noopener">WebService</a></td></tr><tr><td><strong>DSLite / B2Lite</strong></td><td>Hub de catálogos e integração; modalidades dependem de cada fornecedor e autorização.</td><td>Solicitar conta PJ, plano/API e credenciamento individual com os fornecedores.</td><td><a href="https://www.dslite.com.br/" target="_blank" rel="noopener">DSLite</a> · <a href="https://api.dslite.com.br/" target="_blank" rel="noopener">Documentação API</a></td></tr><tr><td><strong>Hayamax</strong></td><td>Cross-docking divulgado; confirmar modalidade e contrato vigentes.</td><td>Abrir cadastro e solicitar habilitação cross-docking/DSLite.</td><td><a href="https://origin.hayamax.com.br/crossdocking" target="_blank" rel="noopener">Programa</a></td></tr><tr><td><strong>Oderço</strong></td><td>Atacado B2B; dropshipping direto não presumido.</td><td>Abrir cadastro e solicitar condições de envio ao consumidor / DSLite.</td><td><a href="https://www.oderco.com.br/cadastro/" target="_blank" rel="noopener">Cadastro</a></td></tr><tr><td><strong>Mirão</strong></td><td>Revenda B2B; dropshipping/API ainda não confirmados.</td><td>Solicitar proposta formal de logística fracionada e feed/API.</td><td><a href="https://www.mirao.com.br/" target="_blank" rel="noopener">Site</a></td></tr></tbody></table></div><p class="muted">Os links são portais oficiais. A WOG deve obter aprovação, contrato, documentação técnica e autorização de revenda antes de publicar catálogo ou enviar pedidos automaticamente.</p></div><div class="ops-toolbar" style="margin-top:14px"><input id="v530CatalogSearch" type="search" maxlength="200" placeholder="Pesquisar produtos no catálogo CJ"><select id="v530CatalogCountry" aria-label="Filtrar estoque por país"><option value="">Todos os armazéns / catálogo global</option><option value="CN">China (CN)</option><option value="US">Estados Unidos (US)</option><option value="BR">Brasil (BR)</option></select><button type="button" id="v530CatalogSearchButton">Consultar catálogo CJ</button></div><div id="v530CatalogResults" class="table-wrap">O catálogo será consultado após autenticação da integração.</div><div class="panel" style="margin-top:16px"><h3>Histórico de sincronizações</h3><div id="v530SyncRuns" class="table-wrap">Nenhuma sincronização registrada.</div></div><div class="panel" style="margin-top:16px"><h3>Subpedidos e fulfillment</h3><div id="v530Fulfillments" class="table-wrap">Nenhum subpedido carregado.</div></div></div><div class="panel"><h2>Vincular produto a fornecedor</h2><form id="v520SupplierProductForm"><div class="grid"><div class="field"><label>Fornecedor</label><select name="supplierId" id="v520LinkSupplier" required><option value="">Carregue fornecedores</option></select></div><div class="field"><label>Produto / variante</label><select name="variantId" id="v520LinkVariant" required><option value="">Carregue produtos</option></select></div><div class="field"><label>Custo unitário (R$)</label><input name="unitCost" type="number" min="0" step="0.01" required></div><div class="field"><label>Prazo de entrega (dias)</label><input name="leadTimeDays" type="number" min="0" step="1" value="0"></div><div class="field"><label><input type="checkbox" name="isPreferred" value="1"> Fornecedor preferencial</label></div></div><div class="actions"><button type="submit">Vincular produto</button></div><div id="v520SupplierProductMsg" class="msg" hidden></div></form><div id="v520SupplierProducts" class="table-wrap"></div></div><div class="panel"><h2>Nova ordem de compra</h2><form id="v520PurchaseForm"><div class="grid"><div class="field"><label>Fornecedor ativo</label><select name="supplierId" id="v520PurchaseSupplier" required><option value="">Carregue fornecedores</option></select></div><div class="field"><label>Variante / SKU</label><select name="variantId" id="v520PurchaseVariant" required><option value="">Carregue produtos</option></select></div><div class="field"><label>Quantidade</label><input name="quantity" type="number" min="1" step="1" required></div><div class="field"><label>Custo unitário (R$)</label><input name="unitCost" type="number" min="0" step="0.01" required></div><div class="field"><label>Previsão de entrega</label><input name="expectedDate" type="date"></div><div class="field"><label>Observações</label><input name="notes" maxlength="1000"></div></div><div class="actions"><button type="submit">Criar ordem de compra</button></div><div id="v520PurchaseMsg" class="msg" hidden></div></form><div id="v520PurchaseOrders" class="table-wrap"></div></div>'),
      security: page("security","Administração e Segurança","Usuários, perfis, permissões, configurações e auditoria.",
        '<div class="panel"><div class="quick-actions"><button type="button" data-v520-legacy="users">Usuários e permissões</button><button type="button" class="secondary" data-v520-audit>Consultar auditoria</button><button type="button" class="secondary" data-v520-legacy="settings">Configurações</button></div><div id="v520Audit" class="table-wrap" style="margin-top:16px"></div></div>')
    };
    Object.values(pages).forEach(p=>main.append(p));
    main.querySelector("#v520SupplierForm")?.addEventListener("submit",submitSupplierForm);
    const navSet = id => {
      nav.querySelectorAll("[data-v520-module]").forEach(b=>{
        const active=b.dataset.v520Module===id;
        b.classList.toggle("active",active);
        if(active)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");
      });
    };
    const showLegacy = id => {
      navSet(id);
      const target=legacy[id];
      if(target) target.click();
    };
    const showNew = id => {
      document.querySelectorAll(".admin-page").forEach(p=>p.classList.toggle("active",p.dataset.page===id));
      navSet(id);
      window.scrollTo({top:0,behavior:"smooth"});
      if(id==="crm") loadCustomers();
      if(id==="inventory") loadInventory();
      if(id==="logistics"){loadShipments();loadCarriers();loadRates();loadPartners();}
      if(id==="suppliers"){loadSuppliers();loadPurchaseVariants();loadPurchases();loadSupplierProducts();loadSupplierIntegrations();loadSupplierSyncRuns();loadSupplierFulfillments();}
      if(id==="finance") loadFinance();
    };
    nav.addEventListener("click",event=>{
      const button=event.target.closest("[data-v520-module]");
      if(!button)return;
      const id=button.dataset.v520Module;
      if(["home","orders"].includes(id)) return showLegacy(id);
      if(id==="products") return showNew("inventory");
      if(id==="security") return showNew("security");
      if(id==="v530-services"){showNew(id);window.WOGOpenServicesCommercial?.("services");return;}
      if(id==="v530-proposals"){showNew(id);window.WOGOpenServiceProposals?.();return;}
      showNew(id);
    });
    main.addEventListener("change",async event=>{
      if(event.target?.id!=="v530CjImportCategory"||!event.target.value)return;
      const detailRoot=document.getElementById("v530CatalogProductDetail");
      const selected=[...(detailRoot?.querySelectorAll("[data-cj-variant-select]:checked")||[])];
      const hasFreight=selected.some(box=>Number.isFinite(Number(detailRoot.querySelector("[data-cj-freight-value='"+CSS.escape(box.dataset.cjVariantSelect)+"']")?.value))&&String(detailRoot.querySelector("[data-cj-freight-value='"+CSS.escape(box.dataset.cjVariantSelect)+"']")?.value||"").trim()!=="");
      const exchangeField=document.getElementById("v530CjExchangeRate");
      if(!hasFreight||!exchangeField||exchangeField.dataset.fxLoaded)return;
      exchangeField.placeholder="Consultando câmbio após frete e categoria...";
      try{
        const fx=await api("admin/exchange-rates/usd-brl");
        exchangeField.value=Number(fx.rate).toFixed(4);exchangeField.dataset.fxLoaded="1";
        const note=document.createElement("p");note.className="muted";note.dataset.cjFxNote="1";note.style.marginTop="6px";
        note.textContent="Câmbio de referência: R$ "+Number(fx.rate).toLocaleString("pt-BR",{minimumFractionDigits:4,maximumFractionDigits:4})+" por US$ 1 · Fonte: "+fx.source+(fx.quotedAt?" · Atualizado em "+fx.quotedAt:"")+". Valor editável pelo gestor.";
        exchangeField.parentElement.querySelector("[data-cj-fx-note]")?.remove();exchangeField.parentElement.appendChild(note);
      }catch(error){
        exchangeField.placeholder="Informe o câmbio manualmente";
        const note=document.createElement("p");note.className="msg error";note.dataset.cjFxNote="1";note.textContent="Câmbio automático indisponível nas fontes consultadas. Informe manualmente: "+error.message;
        exchangeField.parentElement.querySelector("[data-cj-fx-note]")?.remove();exchangeField.parentElement.appendChild(note);
      }
    });
    main.addEventListener("click",async event=>{
      const queueButton=event.target.closest("#v530CjBatchQueue");
      if(queueButton){
        const root=document.getElementById("v530CatalogResults");
        const ids=[...(root?.querySelectorAll("[data-cj-batch-select]:checked")||[])].map(x=>x.dataset.cjBatchSelect).filter(Boolean);
        if(!ids.length){msg("v530IntegrationMsg","Marque ao menos um produto para preparar a fila.",true);return;}
        cjImportQueue=[...new Set(ids)];
        const status=document.getElementById("v530CjBatchQueueStatus");
        if(status)status.textContent=cjImportQueue.length+" produto(s) na fila. Cada produto será conferido individualmente.";
        root?.querySelector("[data-cj-detail='"+CSS.escape(cjImportQueue[0])+"']")?.click();
        return;
      }
      const legacyButton=event.target.closest("[data-v520-legacy]");
      if(legacyButton){showLegacy(legacyButton.dataset.v520Legacy);return}
      if(event.target.closest("#v520CustomerReload"))loadCustomers();
      const customerButton=event.target.closest("[data-v520-open-customer]");
      if(customerButton){
        const customerId=customerButton.dataset.v520OpenCustomer;
        if(typeof window.WOGOpenRecordDetail==="function")window.WOGOpenRecordDetail("customer",customerId);
        else msg("v520CustomerMsg","A ficha detalhada não foi inicializada. Recarregue o painel e tente novamente.",true);
      }
      if(event.target.closest("#v520InventoryReload"))loadInventory();
      if(event.target.closest("#v520ShipmentReload"))loadShipments();
      if(event.target.closest("#v520OpenShipmentOps")){showLegacy("orders");requestAnimationFrame(()=>document.querySelector('#opsNav [data-view="shipments"]')?.click());}
      const shipmentAction=event.target.closest("[data-v520-shipment-action]");
      if(shipmentAction){shipmentAction.disabled=true;try{const result=await api("admin/shipments/"+shipmentAction.dataset.id+"/"+shipmentAction.dataset.v520ShipmentAction,{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});await loadShipments();msg("v520ShipmentMsg",result.message||"Ação de envio concluída.");}catch(e){msg("v520ShipmentMsg",e.message,true);shipmentAction.disabled=false}}
      if(event.target.closest("[data-v520-audit]"))loadAudit();
      if(event.target.closest("#v520SupplierReload"))loadSuppliers();
      const cjTest=event.target.closest("[data-cj-test]");
      if(cjTest){cjTest.disabled=true;cjTest.textContent="Testando...";try{const result=await api("admin/supplier-integrations/"+cjTest.dataset.cjTest+"/test",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});msg("v530IntegrationMsg","CJ autenticada com sucesso. Categorias consultadas: "+Number(result.categoryCount||0)+".");await loadSupplierIntegrations();await loadSupplierSyncRuns();}catch(e){msg("v530IntegrationMsg",e.message,true);cjTest.disabled=false;cjTest.textContent="Testar conexão"}}
      const cjStockSync=event.target.closest("[data-cj-sync-stock]");
      if(cjStockSync){
        cjStockSync.disabled=true;cjStockSync.textContent="Sincronizando...";
        try{
          const result=await api("admin/supplier-integrations/"+cjStockSync.dataset.cjSyncStock+"/sync-inventory",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});
          msg("v530IntegrationMsg",result.message||"Sincronização de estoque remoto concluída.");
          await loadSupplierIntegrations();await loadSupplierSyncRuns();await loadSupplierProducts();
        }catch(e){msg("v530IntegrationMsg",e.message,true);cjStockSync.disabled=false;cjStockSync.textContent="Sincronizar estoque remoto";}
      }
      const dropshipToggle=event.target.closest("[data-dropship-toggle]");
      if(dropshipToggle){
        const enabled=dropshipToggle.dataset.enabled!=="1";
        dropshipToggle.disabled=true;
        try{
          const result=await api("admin/supplier-products/"+dropshipToggle.dataset.dropshipToggle+"/dropship",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled})});
          msg("v530IntegrationMsg",result.message||"Disponibilidade dropshipping atualizada.");
          await loadSupplierProducts();
        }catch(e){msg("v530IntegrationMsg",e.message,true);dropshipToggle.disabled=false;}
      }
      if(event.target.closest("#v530CatalogSearchButton"))searchSupplierCatalog();
      const cjFreight=event.target.closest("[data-cj-freight]");
      if(cjFreight){
        const detailRoot=document.getElementById("v530CatalogProductDetail");
        const integration=document.querySelector("#v530Integrations [data-cj-test]")?.dataset.cjTest;
        const variantId=cjFreight.dataset.cjFreight,origin=detailRoot?.querySelector("[data-cj-origin='"+CSS.escape(variantId)+"']")?.value;
        const resultRoot=document.getElementById("v530CjFreight-"+variantId),zip=String(document.getElementById("v530CjBrazilZip")?.value||"").replace(/\D/g,"");
        if(!integration||!origin||!resultRoot)return;
        if(zip&&zip.length!==8){msg("v530CjFreightMsg","CEP inválido. Informe 8 números ou deixe o campo vazio.",true);return;}
        cjFreight.disabled=true;resultRoot.textContent="Consultando frete e disponibilidade na CJ...";
        try{
          const productId=detailRoot.dataset.cjProductId;
          const data=await api("admin/supplier-integrations/"+integration+"/products/"+encodeURIComponent(productId)+"/freight",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({variantId,originCountryCode:origin,quantity:1,zip})});
          const options=data.options||[];
          resultRoot.innerHTML=options.length?"<strong>"+options.length+" opção(ões) de envio</strong><table><thead><tr><th>Transportadora</th><th>Frete USD</th><th>Impostos USD</th><th>Total estimado USD</th><th>Prazo</th><th>Usar</th></tr></thead><tbody>"+options.map(o=>"<tr><td>"+esc(o.logisticsName)+"</td><td>"+Number(o.shippingUsd||0).toFixed(2)+"</td><td>"+(Number(o.taxesUsd||0)+Number(o.customsClearanceUsd||0)).toFixed(2)+"</td><td><strong>"+Number(o.totalUsd||0).toFixed(2)+"</strong></td><td>"+esc(o.deliveryEstimate||"Não informado")+"</td><td><button type='button' data-cj-use-freight='"+esc(variantId)+"' data-cj-freight-usd='"+Number(o.totalUsd||0).toFixed(2)+"'>Selecionar</button></td></tr>").join("")+"</tbody></table><p class='muted'>Valores estimados em USD. Selecione a opção para registrar a referência logística; o frete será cobrado separadamente no checkout.</p>":"<span class='msg error'>"+esc(data.message||"Nenhum método de envio disponível para o Brasil nesta origem/variante.")+"</span>";
          msg("v530CjFreightMsg",data.message||"Cotação concluída.");
        }catch(e){resultRoot.innerHTML="<span class='msg error'>"+esc(e.message)+"</span>";}
        finally{cjFreight.disabled=false;}
      }
      const cjCalc=event.target.closest("[data-cj-calc]");
      if(cjCalc){
        const root=document.getElementById("v530CjPricePreview"),detailRoot=document.getElementById("v530CatalogProductDetail");
        const exchangeRate=Number(document.getElementById("v530CjExchangeRate")?.value),marginPercent=Number(document.getElementById("v530CjMargin")?.value);
        const chosen=[...(detailRoot?.querySelectorAll("[data-cj-variant-select]:checked")||[])];
        if(!Number.isFinite(exchangeRate)||exchangeRate<=0||!Number.isFinite(marginPercent)||marginPercent<1||marginPercent>85||!chosen.length){if(root)root.innerHTML="<p class='msg error'>Informe câmbio, margem entre 1% e 85% e selecione variantes com frete cotado.</p>";return;}
        const rows=chosen.map(box=>{const id=box.dataset.cjVariantSelect,price=Number(box.dataset.cjPriceUsd),freight=Number(detailRoot.querySelector("[data-cj-freight-value='"+CSS.escape(id)+"']")?.value);const productCost=price*exchangeRate,freightBrl=freight*exchangeRate;const sale=productCost/(1-marginPercent/100);return {id,price,freight,productCost,freightBrl,sale};});
        if(rows.some(x=>!Number.isFinite(x.freight)||x.freight<0)){root.innerHTML="<p class='msg error'>Selecione uma opção de frete para cada variante marcada.</p>";return;}
        root.innerHTML="<table><thead><tr><th>Variante ID</th><th>Produto USD</th><th>Frete USD</th><th>Custo do produto BRL</th><th>Frete estimado BRL</th><th>Preço sugerido do produto BRL</th></tr></thead><tbody>"+rows.map(x=>"<tr><td>"+esc(x.id)+"</td><td>"+x.price.toFixed(2)+"</td><td>"+x.freight.toFixed(2)+"</td><td>"+x.productCost.toLocaleString("pt-BR",{style:"currency",currency:"BRL"})+"</td><td>"+x.freightBrl.toLocaleString("pt-BR",{style:"currency",currency:"BRL"})+"</td><td><strong>"+x.sale.toLocaleString("pt-BR",{style:"currency",currency:"BRL"})+"</strong></td></tr>").join("")+"</tbody></table><p class='muted'>A margem é aplicada somente ao custo da mercadoria. O frete estimado será cotado novamente e cobrado separadamente no checkout. Não inclui tributos, tarifas de pagamento, despesas operacionais ou variação cambial futura.</p>";
      }
      const cjUseFreight=event.target.closest("[data-cj-use-freight]");
      if(cjUseFreight){
        const detailRoot=document.getElementById("v530CatalogProductDetail");
        const field=detailRoot?.querySelector("[data-cj-freight-value='"+CSS.escape(cjUseFreight.dataset.cjUseFreight)+"']");
        if(field)field.value=cjUseFreight.dataset.cjFreightUsd||"";
        cjUseFreight.textContent="Selecionado";cjUseFreight.disabled=true;
        const categorySelect=document.getElementById("v530CjImportCategory"),exchangeField=document.getElementById("v530CjExchangeRate");
        if(categorySelect?.value&&field?.value&&exchangeField&&!exchangeField.dataset.fxLoaded){
          exchangeField.placeholder="Consultando câmbio após frete e categoria...";
          try{
            const fx=await api("admin/exchange-rates/usd-brl");
            exchangeField.value=Number(fx.rate).toFixed(4);exchangeField.dataset.fxLoaded="1";
            const note=document.createElement("p");note.className="muted";note.style.marginTop="6px";
            note.textContent="Câmbio de referência: R$ "+Number(fx.rate).toLocaleString("pt-BR",{minimumFractionDigits:4,maximumFractionDigits:4})+" por US$ 1 · Fonte: "+fx.source+(fx.quotedAt?" · Atualizado em "+fx.quotedAt:"")+". Valor editável pelo gestor.";
            exchangeField.parentElement.querySelector("[data-cj-fx-note]")?.remove();note.dataset.cjFxNote="1";exchangeField.parentElement.appendChild(note);
          }catch(fxError){
            exchangeField.placeholder="Informe o câmbio manualmente";
            const note=document.createElement("p");note.className="msg error";note.dataset.cjFxNote="1";note.textContent="Câmbio automático indisponível nas fontes consultadas. Informe manualmente: "+fxError.message;
            exchangeField.parentElement.querySelector("[data-cj-fx-note]")?.remove();exchangeField.parentElement.appendChild(note);
          }
        }else if(!categorySelect?.value){
          msg("v530CjImportMsg","Frete selecionado. Escolha a categoria WOG para liberar a cotação cambial automática.");
        }
      }
      const cjImport=event.target.closest("[data-cj-import]");
      if(cjImport){
        const detailRoot=document.getElementById("v530CatalogProductDetail");
        const integration=document.querySelector("#v530Integrations [data-cj-test]")?.dataset.cjTest;
        const categoryId=document.getElementById("v530CjImportCategory")?.value||"";
        const exchangeRate=Number(document.getElementById("v530CjExchangeRate")?.value);
        const marginPercent=Number(document.getElementById("v530CjMargin")?.value);
        const chosen=[...(detailRoot?.querySelectorAll("[data-cj-variant-select]:checked")||[])];
        const variants=chosen.map(box=>({variantId:box.dataset.cjVariantSelect,selected:true,freightUsd:Number(detailRoot.querySelector("[data-cj-freight-value='"+CSS.escape(box.dataset.cjVariantSelect)+"']")?.value),originCountryCode:detailRoot.querySelector("[data-cj-origin='"+CSS.escape(box.dataset.cjVariantSelect)+"']")?.value||""}));
        const origin=variants[0]?.originCountryCode||"";
        if(!integration||!categoryId||!Number.isFinite(exchangeRate)||exchangeRate<=0||!Number.isFinite(marginPercent)||marginPercent<1||marginPercent>85||!variants.length||variants.some(v=>!Number.isFinite(v.freightUsd)||v.freightUsd<0||v.originCountryCode!==origin)){
          msg("v530CjImportMsg","Selecione categoria e variantes, informe câmbio e margem válidos e selecione o frete de cada variante. As variantes devem usar a mesma origem.",true);return;
        }
        cjImport.disabled=true;cjImport.textContent="Importando...";
        try{
          const data=await api("admin/supplier-integrations/"+integration+"/products/"+encodeURIComponent(detailRoot.dataset.cjProductId)+"/import",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({categoryId,exchangeRate,marginPercent,originCountryCode:origin,variants})});
          msg("v530CjImportMsg",data.message||("Importação concluída: "+Number(data.importedVariants||0)+" variante(s)."));
          await loadSupplierProducts();await loadSuppliers();
          if(cjImportQueue.length){
            const doneId=detailRoot.dataset.cjProductId;
            cjImportQueue=cjImportQueue.filter(id=>id!==doneId);
            const status=document.getElementById("v530CjBatchQueueStatus");
            if(cjImportQueue.length){
              if(status)status.textContent="Produto processado. Próximo da fila: "+cjImportQueue[0]+". Configure categoria, frete e margem deste produto.";
              document.querySelector("[data-cj-detail='"+CSS.escape(cjImportQueue[0])+"']")?.click();
            }else if(status){
              status.textContent="Fila concluída. Todos os produtos selecionados foram processados.";
              msg("v530CjImportMsg","Fila de importação concluída.");
            }
          }
        }catch(e){msg("v530CjImportMsg",e.message,true);}
        finally{cjImport.disabled=false;cjImport.textContent="Importar variantes selecionadas para a WOG";}
      }
      const cjDetail=event.target.closest("[data-cj-detail]");
      if(cjDetail){
        const detailRoot=document.getElementById("v530CatalogProductDetail");
        const integration=document.querySelector("#v530Integrations [data-cj-test]")?.dataset.cjTest;
        if(!detailRoot||!integration)return;
        detailRoot.hidden=false;detailRoot.innerHTML="<p class='muted'>Consultando detalhes e variantes na CJ...</p>";
        cjDetail.disabled=true;
        try{
          const data=await api("admin/supplier-integrations/"+integration+"/products/"+encodeURIComponent(cjDetail.dataset.cjDetail));
          const p=data.product||{},variants=p.variants||[],pack=p.packagingInfo||{};
          detailRoot.dataset.cjProductId=p.productId||cjDetail.dataset.cjDetail;
          detailRoot.innerHTML="<h3>"+esc(p.name||"Produto CJ")+"</h3>"+(p.imageUrl?"<img src='"+esc(p.imageUrl)+"' alt='' style='width:120px;height:120px;object-fit:contain'>":"")+
            "<p><strong>SKU:</strong> "+esc(p.sku||"—")+" · <strong>Modelo:</strong> "+esc(p.model||"Não informado")+" · <strong>Categoria CJ:</strong> "+esc(p.category||"—")+"</p>"+
            "<p><strong>Preço de referência CJ:</strong> "+Number(p.priceUsd||0).toLocaleString("en-US",{style:"currency",currency:"USD"})+" · <strong>Unidade comercial:</strong> "+esc(p.productUnit||"NÃO INFORMADA — preço por peça/caixa não confirmado")+"</p><p class='muted'>"+esc(p.unitPriceMeaning||"Confirme a unidade de venda antes de importar.")+" · Peso do produto informado pela CJ: "+(p.weightGrams||"Não informado")+" g · Peso da embalagem informado pela CJ: "+(p.packageWeightRaw||p.packageWeightGrams||"Não informado")+" g (campo separado, não substituir o peso da variante). · Embalagem: "+esc(p.packaging||"Não informada")+"</p>"+
            "<p><strong>Dados da embalagem de transporte:</strong> "+(pack.quantityPerCarton?pack.quantityPerCarton+" unidades por caixa · ":"")+(pack.cartonGrossWeightGrams?pack.cartonGrossWeightGrams+" g de peso bruto da caixa · ":"")+(pack.cartonDimensionsRaw?"caixa "+esc(pack.cartonDimensionsRaw)+" · ":"")+(pack.productDimensionsRaw?"produto (descrição) "+esc(pack.productDimensionsRaw)+" · ":"")+(pack.productPackagingDimensionsRaw?"embalagem do produto "+esc(pack.productPackagingDimensionsRaw)+" · ":"")+(pack.netWeightGrams?"peso líquido indicado na descrição "+pack.netWeightGrams+" g":"Sem dados adicionais de caixa/peso.")+"</p>"+
            "<p class='muted'>A quantidade por caixa e as dimensões externas não definem a unidade de venda nem substituem peso/dimensões da variante. O preço só será interpretado como preço por unidade quando a CJ informar a unidade comercial.</p>"+
            "<p><strong>Variantes:</strong> "+variants.length+" · <strong>Variantes consultadas individualmente:</strong> "+Number(p.variantLookupCount||0)+"</p>"+
            (p.sourceDescription?"<details style='margin:10px 0'><summary>Descrição original da CJ (referência para conferir caixa, quantidade, pesos e medidas)</summary><div style='white-space:pre-wrap;padding:10px;background:#f7f9fc;border-radius:8px'>"+esc(p.sourceDescription)+"</div></details>":"")+
            (p.description?"<details style='margin:10px 0'><summary>Descrição técnica com rótulos em português</summary><div style='white-space:pre-wrap;padding:10px;background:#f7f9fc;border-radius:8px'>"+esc(p.description)+"</div></details>":"")+
            "<p class='muted'>Os dados de variante abaixo são específicos do código de variante CJ. Peso e dimensões de produto/embalagem não substituem as medidas individuais.</p>"+
            "<div class='panel' style='margin:12px 0'><h4>Frete e disponibilidade para o Brasil</h4><label for='v530CjBrazilZip'>CEP de destino (opcional, recomendado para cotação mais precisa)</label><input id='v530CjBrazilZip' inputmode='numeric' maxlength='9' placeholder='Ex.: 29000-000'><p class='muted'>A cotação consulta a CJ em tempo real para o Brasil. Informe um CEP de teste; não é necessário salvar endereço de cliente.</p><div id='v530CjFreightMsg' class='muted' aria-live='polite'></div></div>"+
            "<table><thead><tr><th>Selecionar</th><th>Variante</th><th>SKU</th><th>Preço CJ (USD)</th><th>Peso da variante (g)</th><th>Dimensões da variante (cm)</th><th>Validação logística</th><th>Estoque por país</th><th>Origem</th><th>Frete total USD</th><th>Ação</th></tr></thead><tbody>"+
            variants.map(v=>{const origins=(v.inventory||[]).filter(x=>Number(x.quantity)>0);const dimensions=[v.lengthCm,v.widthCm,v.heightCm].every(Boolean)?v.lengthCm+" × "+v.widthCm+" × "+v.heightCm:"Não fornecidas pela CJ";const ready=v.dimensionsComplete?"Completo":"Revisar peso/dimensões";return "<tr><td><input type='checkbox' data-cj-variant-select='"+esc(v.variantId)+"' data-cj-price-usd='"+Number(v.priceUsd||0)+"' aria-label='Selecionar variante'></td><td>"+esc(v.name||"—")+"</td><td>"+esc(v.sku||"—")+"</td><td>"+Number(v.priceUsd||0).toLocaleString("en-US",{style:"currency",currency:"USD"})+(v.unit||p.productUnit?" / "+esc(v.unit||p.productUnit):" · unidade não confirmada")+"</td><td>"+(v.weightGrams||"Pendente")+"</td><td>"+dimensions+"</td><td>"+ready+"</td><td>"+(v.inventory||[]).map(x=>esc(x.countryCode)+": "+Number(x.quantity||0)+(Number(x.verifiedWarehouse)===1?" (verificado)":"")).join("<br>")+"</td><td><select data-cj-origin='"+esc(v.variantId)+"'>"+origins.map(x=>"<option value='"+esc(x.countryCode)+"'>"+esc(x.countryCode)+" ("+Number(x.quantity)+")</option>").join("")+"</select></td><td><input type='number' min='0' step='0.01' placeholder='Selecione frete' data-cj-freight-value='"+esc(v.variantId)+"' style='width:110px'></td><td><button type='button' data-cj-freight='"+esc(v.variantId)+"' "+(origins.length?"":"disabled")+">Consultar frete BR</button><div id='v530CjFreight-"+esc(v.variantId)+"' class='muted'></div></td></tr>"}).join("")+
            (variants.length?"":"<tr><td colspan='11'>A CJ não retornou variantes para este produto.</td></tr>")+"</tbody></table><div class='panel' style='margin-top:14px'><h4>Importação controlada e formação de preço</h4><div class='grid'><div class='field'><label for='v530CjImportCategory'>Categoria existente na WOG</label><select id='v530CjImportCategory'><option value=''>Carregando categorias...</option></select></div><div class='field'><label for='v530CjExchangeRate'>Câmbio USD/BRL (R$ por US$ 1)</label><input id='v530CjExchangeRate' type='number' min='0.0001' max='100' step='0.0001' placeholder='Informe o câmbio utilizado'></div><div class='field'><label for='v530CjMargin'>Margem bruta desejada (%)</label><input id='v530CjMargin' type='number' min='1' max='85' step='0.1' placeholder='Ex.: 35'></div></div><p class='muted'>O custo estimado considera produto + frete total selecionado, convertido pelo câmbio informado. O preço sugerido é calculado pela margem bruta desejada. O produto será criado como indisponível, com estoque local zero e sem publicação automática.</p><button type='button' class='secondary' data-cj-calc>Calcular preço de venda</button><div id='v530CjPricePreview' class='table-wrap' style='margin-top:10px'></div><button type='button' data-cj-import>Importar variantes selecionadas para a WOG</button><div id='v530CjImportMsg' class='msg' hidden></div></div><p class='muted'>A consulta não altera produtos. Somente ao confirmar a importação as variantes selecionadas serão cadastradas e vinculadas ao fornecedor CJ.</p>";
          const categorySelect=document.getElementById("v530CjImportCategory");
          if(categorySelect){
            try{
              const cats=await api("store/categories");
              const categories=Array.isArray(cats.categories)?cats.categories:[];
              categorySelect.innerHTML="<option value=''>Selecione a categoria</option>"+categories.map(c=>"<option value='"+esc(c.id)+"'>"+esc(c.name)+"</option>").join("");
              const normalize=value=>String(value||"").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLocaleLowerCase("pt-BR");
              const productText=normalize(String(p.category||"")+" "+String(p.name||""));
              const exact=categories.find(c=>normalize(c.name)==="kit teclado e mouse");
              const internal=categories.find(c=>normalize(c.name)==="kit interno");
              const keyboard=categories.find(c=>normalize(c.name)==="teclados");
              const hasKeyboard=/\\b(keyboard|teclado|teclados)\\b/.test(productText);
              const hasMouse=/\\b(mouse|mice|mouses)\\b/.test(productText);
              const isCombo=hasKeyboard&&hasMouse||/\\b(combo|kit|set)\\b/.test(productText)&&hasKeyboard;
              const isInternalKit=/\\b(kit interno|internal kit|pc internal components|computer components kit)\\b/.test(productText);
              let best=null;
              if(isInternalKit&&internal)best=internal;
              else if(isCombo&&exact)best=exact;
              else if(hasKeyboard&&keyboard)best=keyboard;
              else if(hasMouse)best=categories.find(c=>normalize(c.name)==="mouses")||null;
              if(!best){
                const candidates=categories.filter(c=>["computadores","notebooks","perifericos","teclados","mouses","componentes"].includes(normalize(c.name)));
                const token=productText.includes("notebook")||productText.includes("laptop")?"notebooks":productText.includes("computer")||productText.includes("desktop")?"computadores":productText.includes("phone")?"telefonia":null;
                best=candidates.find(c=>normalize(c.name)===token)||null;
              }
              if(best)categorySelect.value=best.id;
              const note=document.createElement("p");note.className="muted";note.style.marginTop="6px";
              note.textContent=best?"Sugestão automática: "+best.name+". Revise ou altere para outra categoria antes de importar.":"Categoria CJ: "+(p.category||"não informada")+". Não foi encontrada uma correspondência segura; selecione a categoria manualmente.";
              categorySelect.parentElement.appendChild(note);
              if(!categories.length)categorySelect.innerHTML="<option value=''>Nenhuma categoria disponível</option>";
            }catch(categoryError){
              categorySelect.innerHTML="<option value=''>Falha ao carregar categorias</option>";
              const note=document.createElement("p");note.className="msg error";note.textContent="Não foi possível carregar as categorias da WOG: "+categoryError.message;
              categorySelect.parentElement.appendChild(note);
            }
          }
          const exchangeField=document.getElementById("v530CjExchangeRate");
          if(exchangeField)exchangeField.placeholder="Será preenchido após selecionar frete e categoria";
        }catch(e){detailRoot.innerHTML="<div class='msg error'>"+esc(e.message)+"</div>";}
        finally{cjDetail.disabled=false;}
      }
      if(event.target.closest("#v530IntegrationReload")){loadSupplierIntegrations();loadSupplierSyncRuns();loadSupplierFulfillments();}
      if(event.target.closest("#v520FinanceReload"))loadFinance();
      if(event.target.closest("#v520CarrierReload"))loadCarriers();
      if(event.target.closest("#v520PartnerReload"))loadPartners();
      const supplierEdit=event.target.closest("[data-supplier-edit]");
      if(supplierEdit){try{const data=await api("admin/suppliers/"+supplierEdit.dataset.supplierEdit);const s=data.supplier,form=document.getElementById("v520SupplierForm");for(const [key,value] of Object.entries({id:s.id,supplierType:s.supplier_type,supplierKind:s.supplier_kind||"traditional",countryCode:s.country_code||"BR",defaultCurrency:s.default_currency||"BRL",fulfillmentMode:s.fulfillment_mode||"manual",name:s.name,legalName:s.legal_name,tradeName:s.trade_name,contactName:s.contact_name,email:s.email,phone:s.phone,postalCode:s.postal_code,street:s.street,number:s.number,complement:s.complement,district:s.district,city:s.city,state:s.state,status:s.status,notes:s.notes})){if(form.elements[key])form.elements[key].value=value||"";}document.getElementById("v520SupplierHeading").textContent="Editar fornecedor";document.getElementById("v520SupplierSubmit").textContent="Salvar alterações";document.getElementById("v520SupplierCancel").hidden=false;form.scrollIntoView({behavior:"smooth",block:"start"});}catch(e){msg("v520SupplierMsg",e.message,true)}}
      const supplierDisable=event.target.closest("[data-supplier-disable]");
      if(supplierDisable){if(confirm("Deseja desativar este fornecedor? O histórico será preservado.")){try{await api("admin/suppliers/"+supplierDisable.dataset.supplierDisable,{method:"DELETE"});loadSuppliers();}catch(e){msg("v520SupplierMsg",e.message,true)}}}
      if(event.target.closest("#v520SupplierCancel"))resetSupplierForm();
      const partnerAction=event.target.closest("[data-partner-action]");
      if(partnerAction){const action=partnerAction.dataset.partnerAction,reason=action==="reject"?prompt("Informe o motivo da reprovação:"):"";if(action!=="reject"||reason){try{await api("admin/partners/"+partnerAction.dataset.id+"/"+action,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({reason})});loadPartners();}catch(e){msg("v520PartnerMsg",e.message,true)}}}
      const purchaseAction=event.target.closest("[data-purchase-action]");
      if(purchaseAction){purchaseAction.disabled=true;try{if(purchaseAction.dataset.purchaseAction==="order"){await api("admin/purchase-orders/"+purchaseAction.dataset.id+"/order",{method:"POST"});}else{const detail=await api("admin/purchase-orders/"+purchaseAction.dataset.id),items=(detail.items||[]).map(x=>({itemId:x.id,quantity:Number(x.quantity_ordered)-Number(x.quantity_received)})).filter(x=>x.quantity>0);if(!items.length)throw new Error("Não há saldo pendente para receber.");await api("admin/purchase-orders/"+purchaseAction.dataset.id+"/receive",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({items})});}await loadPurchases();await loadInventory();}catch(e){msg("v520PurchaseMsg",e.message,true);purchaseAction.disabled=false}}
      const paid=event.target.closest("[data-finance-paid]");
      if(paid){try{await api("admin/finance/transactions/"+paid.dataset.financePaid,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status:"paid"})});loadFinance()}catch(e){msg("v520FinanceMsg",e.message,true)}}
      const cjSubmitAction=event.target.closest("[data-cj-fulfillment-submit]");
      if(cjSubmitAction){
        cjSubmitAction.disabled=true;
        try{const result=await api("admin/supplier-fulfillments/"+encodeURIComponent(cjSubmitAction.dataset.cjFulfillmentSubmit)+"/submit-cj",{method:"POST"});msg("v530IntegrationMsg",result.skipped?"Automação CJ ainda não está habilitada neste ambiente.":("Pedido enviado à CJ: "+(result.providerOrderId||"confirmado")));await loadSupplierFulfillments();}
        catch(e){msg("v530IntegrationMsg",e.message,true);cjSubmitAction.disabled=false;}
      }
      const fulfillmentAction=event.target.closest("[data-fulfillment-action]");
      if(fulfillmentAction){
        const id=fulfillmentAction.dataset.id,status=fulfillmentAction.dataset.fulfillmentAction,body={status};
        if(status==="submitted"){body.providerOrderId=prompt("Informe o número do pedido gerado no portal CJ:")||"";if(!body.providerOrderId.trim())return;}
        if(status==="shipped"){body.trackingCode=prompt("Informe o código de rastreamento (obrigatório):")||"";if(!body.trackingCode.trim())return;body.trackingUrl=prompt("Informe o link de rastreamento (opcional):")||"";}
        if(status==="delivered"&&!confirm("Confirma que o fornecedor registrou a entrega ao cliente?"))return;
        if(status==="queued"&&!confirm("Confirma que o pagamento está aprovado e que o pedido pode ser enviado manualmente ao fornecedor?"))return;
        fulfillmentAction.disabled=true;
        try{await api("admin/supplier-fulfillments/"+encodeURIComponent(id),{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});await loadSupplierFulfillments();}
        catch(e){msg("v530IntegrationMsg",e.message,true);fulfillmentAction.disabled=false;}
      }


    });
    main.addEventListener("keydown",event=>{
      if(event.key==="Enter"&&event.target.id==="v520CustomerSearch")loadCustomers();
      if(event.key==="Enter"&&event.target.id==="v520InventorySearch")loadInventory();
      if(event.key==="Enter"&&event.target.id==="v520SupplierSearch")loadSuppliers();
      if(event.key==="Enter"&&event.target.id==="v530CatalogSearch")searchSupplierCatalog();
      if(event.key==="Enter"&&event.target.id==="v520FinanceSearch")loadFinance();
      if(event.key==="Enter"&&event.target.id==="v520CarrierSearch")loadCarriers();

    });
    function page(id,title,description,body){
      const section=document.createElement("section");
      section.className="admin-page";
      section.dataset.page=id;
      section.innerHTML='<div class="page-heading"><div><h1>'+title+'</h1><p class="muted">'+description+'</p></div><span class="category-count">V5.3.0 · HOMOLOGAÇÃO</span></div>'+body;
      return section;
    }
    async function loadInventory(){
      const root=document.getElementById("v520Inventory");if(!root)return;root.innerHTML="<p class='muted'>Consultando estoque...</p>";
      try{
        const q=document.getElementById("v520InventorySearch")?.value||"",data=await api("admin/inventory?q="+encodeURIComponent(q)),rows=data.items||[];
        const select=document.getElementById("v520MovementVariant");
        if(select){const current=select.value;select.innerHTML='<option value="">Selecione a variante</option>'+rows.map(r=>'<option value="'+esc(r.variant_id)+'">'+esc(r.product_name+" · "+r.sku+" · saldo "+(Number(r.stock_quantity)-Number(r.reserved_quantity)))+'</option>').join("");if(current)select.value=current;}
        root.innerHTML="<table><thead><tr><th>Produto</th><th>SKU</th><th>Físico</th><th>Reservado</th><th>Disponível</th><th>Mínimo</th><th>Alerta</th></tr></thead><tbody>"+rows.map(r=>{const available=Number(r.stock_quantity)-Number(r.reserved_quantity),low=available<=Number(r.minimum_stock);return "<tr><td>"+esc(r.product_name)+"</td><td>"+esc(r.sku)+"</td><td>"+Number(r.stock_quantity)+"</td><td>"+Number(r.reserved_quantity)+"</td><td>"+available+"</td><td>"+Number(r.minimum_stock)+"</td><td>"+(low?"Estoque baixo":"Normal")+"</td></tr>"}).join("")+(rows.length?"":"<tr><td colspan='7'>Nenhuma variante encontrada.</td></tr>")+"</tbody></table>";
        const history=await api("admin/inventory/movements"),movements=history.movements||[];
        document.getElementById("v520Movements").innerHTML="<table><thead><tr><th>Data</th><th>Produto</th><th>SKU</th><th>Movimento</th><th>Quantidade</th><th>Motivo</th></tr></thead><tbody>"+movements.slice(0,100).map(x=>"<tr><td>"+esc(x.created_at)+"</td><td>"+esc(x.product_name)+"</td><td>"+esc(x.sku)+"</td><td>"+esc(x.movement_type)+"</td><td>"+Number(x.quantity)+"</td><td>"+esc(x.reason)+"</td></tr>").join("")+(movements.length?"":"<tr><td colspan='6'>Sem movimentações.</td></tr>")+"</tbody></table>";
      }catch(e){root.innerHTML='<div class="msg error">'+esc(e.message)+'</div>'}
    }
    async function loadCustomers(){
      const root=document.getElementById("v520Customers");if(!root)return;
      root.innerHTML='<p class="muted">Consultando clientes...</p>';
      try{
        const q=document.getElementById("v520CustomerSearch")?.value||"";
        const data=await api("admin/customers?q="+encodeURIComponent(q));
        const rows=data.customers||[];
        root.innerHTML='<table><thead><tr><th>Cliente</th><th>E-mail</th><th>Telefone</th><th>Pedidos</th><th>Total pago</th><th>Status</th><th>Ficha</th></tr></thead><tbody>'+
          rows.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+esc(r.email)+'</td><td>'+esc(r.phone)+'</td><td>'+Number(r.orders_count||0)+'</td><td>'+money(r.paid_total_cents)+'</td><td>'+esc(r.status)+'</td><td><button type="button" class="secondary" data-v520-open-customer="'+esc(r.id)+'">Abrir ficha</button></td></tr>').join("")+
          (rows.length?"":'<tr><td colspan="7">Nenhum cliente encontrado.</td></tr>')+'</tbody></table>';
      }catch(error){root.innerHTML='<div class="msg error">'+esc(error.message)+'</div>'}
    }
    async function loadShipments(){
      const root=document.getElementById("v520Shipments");if(!root)return;
      root.innerHTML='<p class="muted">Consultando envios...</p>';
      try{
        const data=await api("admin/shipments");
        const rows=data.shipments||[];
        root.innerHTML='<div id="v520ShipmentMsg" class="msg" hidden></div><table><thead><tr><th>Pedido</th><th>Cliente</th><th>Transportadora</th><th>Rastreio</th><th>Status</th><th>Etiqueta</th><th>Ações</th></tr></thead><tbody>'+
          rows.map(r=>{const actions=[];if(r.provider_order_id&&["in_cart","checkout_error"].includes(r.status))actions.push('<button type="button" data-v520-shipment-action="checkout" data-id="'+esc(r.id)+'">'+(r.status==="checkout_error"?"Tentar novamente":"Comprar")+'</button>');if(r.provider_order_id&&r.status==="purchased")actions.push('<button type="button" data-v520-shipment-action="generate" data-id="'+esc(r.id)+'">Gerar</button>');if(r.provider_order_id&&["generated","printed","received","posted","delivered"].includes(r.status))actions.push('<button type="button" data-v520-shipment-action="print" data-id="'+esc(r.id)+'">Imprimir</button>');if(r.provider_order_id&&["checkout_processing","checkout_pending_confirmation","checkout_unknown","purchased","generating","generated","printed","received","posted","delivered"].includes(r.status))actions.push('<button type="button" class="secondary" data-v520-shipment-action="tracking" data-id="'+esc(r.id)+'">'+(["checkout_processing","checkout_pending_confirmation","checkout_unknown"].includes(r.status)?"Verificar status":"Rastrear")+'</button>');return '<tr><td>'+esc(r.order_number)+'</td><td>'+esc(r.customer_name)+'</td><td>'+esc(r.carrier||"Melhor Envio")+'</td><td>'+(r.tracking_url?'<a href="'+esc(r.tracking_url)+'" target="_blank" rel="noopener noreferrer">'+esc(r.tracking_code||"Consultar")+'</a>':esc(r.tracking_code||"—"))+'</td><td>'+esc(({creating:"Preparando etiqueta",creation_error:"Criação recusada — pode corrigir e tentar",creation_unknown:"Criação sem confirmação — verificar carrinho",in_cart:"No carrinho do Melhor Envio",checkout_processing:"Compra em processamento",checkout_pending_confirmation:"Aguardando confirmação do Melhor Envio",checkout_unknown:"Compra sem confirmação — verificar",checkout_error:"Compra recusada — pode tentar novamente",purchased:"Etiqueta comprada",generating:"Aguardando geração",generated:"Etiqueta gerada",printed:"Etiqueta impressa",received:"Recebido na unidade",posted:"Postado",delivered:"Entregue",undelivered:"Entrega não concluída",paused:"Entrega pausada",suspended:"Envio suspenso",failed:"Falha",cancelled:"Cancelado",pending:"Pendente"})[r.status]||r.status)+'</td><td>'+(r.shipping_label_url?'<a href="'+esc(r.shipping_label_url)+'" target="_blank" rel="noopener noreferrer">Abrir etiqueta</a>':"—")+'</td><td>'+ (actions.join(" ")||"—")+'</td></tr>'}).join("")+
          (rows.length?"":'<tr><td colspan="7">Nenhum envio encontrado.</td></tr>')+'</tbody></table>';
      }catch(error){root.innerHTML='<div class="msg error">'+esc(error.message)+'</div>'}
    }

    async function submitSupplierForm(event){
      const form=event.currentTarget;
      event.preventDefault();const b=Object.fromEntries(new FormData(form).entries()),id=b.id;delete b.id;
      if(!id&&!String(b.email||"").trim()&&!String(b.phone||"").trim()){
        msg("v520SupplierMsg","Informe pelo menos um contato: e-mail ou telefone.",true);
        form.elements.email.focus();return;
      }
      const submit=form.querySelector('[type="submit"]');
      if(submit){submit.disabled=true;submit.textContent="Salvando...";}
      try{
        const result=await api(id?"admin/suppliers/"+id:"admin/suppliers",{method:id?"PUT":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)});
        resetSupplierForm();
        const rows=await loadSuppliers();
        if(rows===null){
          msg("v520SupplierMsg","A gravação foi aceita, mas a listagem não pôde ser atualizada. Confira o erro exibido na tabela antes de repetir o cadastro.",true);
        }else if(Array.isArray(rows)&&result.id&&!rows.some(r=>String(r.id)===String(result.id))){
          msg("v520SupplierMsg","A API confirmou o cadastro, mas o fornecedor não apareceu na consulta. Verifique o D1 Preview antes de repetir.",true);
        }else{
          msg("v520SupplierMsg",id?"Fornecedor atualizado e lista sincronizada.":"Fornecedor cadastrado e confirmado na listagem.");
        }
      }catch(e){msg("v520SupplierMsg",e.message,true)}
      finally{if(submit){submit.disabled=false;submit.textContent=form.elements.id.value?"Salvar alterações":"Cadastrar fornecedor";}}
    }
    document.addEventListener("submit",async event=>{
      const form=event.target;
      if(form.id==="v520MovementForm"){
        event.preventDefault();const b=Object.fromEntries(new FormData(form).entries());
        try{await api("admin/inventory/movements",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...b,quantity:Number(b.quantity)})});form.reset();msg("v520MovementMsg","Movimentação registrada e auditada.");await loadInventory();}
        catch(e){msg("v520MovementMsg",e.message,true)}
      }
      if(form.id==="v520SupplierProductForm"){
        event.preventDefault();const b=Object.fromEntries(new FormData(form).entries());
        try{await api("admin/supplier-products",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({supplierId:b.supplierId,variantId:b.variantId,productId:document.querySelector('#v520LinkVariant option:checked')?.dataset.productId,unitCostCents:Math.round(Number(b.unitCost)*100),leadTimeDays:Number(b.leadTimeDays),isPreferred:form.elements.isPreferred.checked})});form.reset();msg("v520SupplierProductMsg","Produto vinculado ao fornecedor.");loadSupplierProducts();}
        catch(e){msg("v520SupplierProductMsg",e.message,true)}
      }
      if(form.id==="v520PurchaseForm"){
        event.preventDefault();const b=Object.fromEntries(new FormData(form).entries());
        try{await api("admin/purchase-orders",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({supplierId:b.supplierId,expectedDate:b.expectedDate,notes:b.notes,items:[{variantId:b.variantId,quantity:Number(b.quantity),unitCostCents:Math.round(Number(b.unitCost)*100)}]})});form.reset();msg("v520PurchaseMsg","Ordem de compra criada em rascunho.");loadPurchases();}
        catch(e){msg("v520PurchaseMsg",e.message,true)}
      }
      if(form.id==="v530IntegrationForm"){
        event.preventDefault();const b=Object.fromEntries(new FormData(form).entries());
        try{const result=await api("admin/supplier-integrations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)});msg("v530IntegrationMsg",result.status==="awaiting_access"?"Integração registrada. O fornecedor exige liberação/homologação de acesso.":"Integração registrada como pendente. Credenciais somente em Cloudflare Secrets; a conexão não foi ativada.");await loadSupplierIntegrations();}
        catch(e){msg("v530IntegrationMsg",e.message,true)}
      }
      if(form.id==="v530SupplierHubOnboardingForm"){
        event.preventDefault();const b=Object.fromEntries(new FormData(form).entries()),id=b.integrationId;delete b.integrationId;
        try{await api("admin/supplier-integrations/"+encodeURIComponent(id)+"/onboarding",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)});msg("v530HubOnboardingMsg","Credenciamento atualizado e auditado.");await loadSupplierIntegrations();}
        catch(e){msg("v530HubOnboardingMsg",e.message,true)}
      }
      if(form.id==="v520AccountForm"){
        event.preventDefault();const b=Object.fromEntries(new FormData(form).entries());
        try{await api("admin/finance/accounts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...b,openingBalanceCents:Math.round(Number(b.openingBalance)*100)})});form.reset();msg("v520AccountMsg","Conta financeira cadastrada.");loadFinance();}
        catch(e){msg("v520AccountMsg",e.message,true)}
      }
      if(form.id==="v520FinanceForm"){
        event.preventDefault();const b=Object.fromEntries(new FormData(form).entries());
        try{await api("admin/finance/transactions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...b,amountCents:Math.round(Number(b.amount)*100)})});form.reset();msg("v520FinanceMsg","Lançamento registrado.");loadFinance();}
        catch(e){msg("v520FinanceMsg",e.message,true)}
      }
      if(form.id==="v520PartnerForm"){
        event.preventDefault();const b=Object.fromEntries(new FormData(form).entries());
        try{await api("admin/partners",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)});form.reset();msg("v520PartnerMsg","Parceiro cadastrado como pendente de análise.");loadPartners();}
        catch(e){msg("v520PartnerMsg",e.message,true)}
      }
      if(form.id==="v520CarrierForm"){
        event.preventDefault();const b=Object.fromEntries(new FormData(form).entries());
        try{await api("admin/carriers",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...b,serviceRegions:b.serviceRegions.split(",").map(x=>x.trim()).filter(Boolean)})});form.reset();msg("v520CarrierMsg","Transportadora cadastrada.");loadCarriers();}
        catch(e){msg("v520CarrierMsg",e.message,true)}
      }
      if(form.id==="v520RateForm"){
        event.preventDefault();const b=Object.fromEntries(new FormData(form).entries());
        try{await api("admin/freight/rates",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:b.name,city:b.city,state:b.state,deliveryMode:b.deliveryMode,basePriceCents:Math.round(Number(b.base)*100),perKmCents:Math.round(Number(b.perKm)*100),minimumPriceCents:Math.round(Number(b.minimum)*100),pricePerKgCents:Math.round(Number(b.perKg)*100)})});msg("v520RateMsg","Regra de frete cadastrada.");loadRates();}
        catch(e){msg("v520RateMsg",e.message,true)}
      }
    },true);
    main.addEventListener("change",event=>{if(event.target.id==="v520FinanceType")loadFinance()});
    function msg(id,value,error=false){const el=document.getElementById(id);if(el){el.hidden=false;el.textContent=value;el.classList.toggle("error",error)}}
    function resetSupplierForm(){const form=document.getElementById("v520SupplierForm");if(!form)return;form.reset();form.elements.id.value="";document.getElementById("v520SupplierHeading").textContent="Cadastrar fornecedor";document.getElementById("v520SupplierSubmit").textContent="Cadastrar fornecedor";document.getElementById("v520SupplierCancel").hidden=true;}
    async function loadSupplierProducts(){
      const root=document.getElementById("v520SupplierProducts");if(!root)return;
      try{
        const data=await api("admin/supplier-products"),rows=data.items||[];
        root.innerHTML="<h3>Produtos fornecidos</h3><table><thead><tr><th>Fornecedor</th><th>Produto</th><th>SKU</th><th>Custo</th><th>Prazo</th><th>Estoque remoto</th><th>Sincronização</th><th>Dropshipping</th></tr></thead><tbody>"+
          rows.map(r=>{
            const isCj=Boolean(r.external_variant_id&&r.external_product_id);
            const remote=Number(r.supplier_stock_quantity||0);
            const ready=isCj&&r.sync_status==="ok"&&r.supplier_stock_status==="in_stock"&&remote>Number(r.min_stock_buffer||0);
            const action=isCj?"<button type='button' class='"+(r.dropship_enabled?"secondary":"")+"' data-dropship-toggle='"+esc(r.id)+"' data-enabled='"+(r.dropship_enabled? "1":"0")+"' "+(!r.dropship_enabled&&!ready?"disabled title='Exige estoque remoto sincronizado e confirmado'":"")+">"+(r.dropship_enabled?"Desativar":"Liberar")+"</button>":"—";
            return "<tr><td>"+esc(r.supplier_name)+"</td><td>"+esc(r.product_name)+"</td><td>"+esc(r.sku||"—")+"</td><td>"+money(r.unit_cost_cents)+"</td><td>"+Number(r.lead_time_days)+" dias</td><td>"+(isCj?remote+" · "+esc(r.supplier_stock_status||"unknown"):"—")+"</td><td>"+(isCj?esc(r.sync_status||"—")+" · "+esc(r.last_stock_sync_at||"sem leitura"):"—")+"</td><td>"+(r.dropship_enabled?"Ativo":"Desativado")+" "+action+"</td></tr>";
          }).join("")+(rows.length?"":"<tr><td colspan='8'>Nenhum vínculo cadastrado.</td></tr>")+"</tbody></table><p class='muted'>A liberação exige integração conectada, estoque remoto sincronizado há no máximo 30 minutos, saldo acima do estoque de segurança e dados logísticos completos. O pedido será criado como subpedido pendente; nenhum pedido será enviado automaticamente ao fornecedor.</p>";
      }catch(e){root.innerHTML='<div class="msg error">'+esc(e.message)+'</div>'}
    }
    async function loadPurchaseVariants(){
      const selects=[document.getElementById("v520PurchaseVariant"),document.getElementById("v520LinkVariant")].filter(Boolean);
      if(!selects.length)return;
      try{const data=await api("admin/inventory"),rows=data.items||data.inventory||[];for(const select of selects){select.innerHTML='<option value="">Selecione variante</option>'+rows.map(r=>'<option value="'+esc(r.variant_id)+'" data-product-id="'+esc(r.product_id)+'">'+esc((r.product_name||r.name||r.variant_name||"Produto sem nome")+" · "+r.sku)+'</option>').join("");}}
      catch(e){for(const select of selects)select.innerHTML='<option value="">Falha ao carregar produtos</option>'}
    }
    async function loadPurchases(){
      const root=document.getElementById("v520PurchaseOrders");if(!root)return;
      try{const data=await api("admin/purchase-orders"),rows=data.purchaseOrders||[];root.innerHTML="<h3>Ordens de compra</h3><table><thead><tr><th>Ordem</th><th>Fornecedor</th><th>Itens</th><th>Total</th><th>Status</th><th>Ação</th></tr></thead><tbody>"+rows.map(r=>"<tr><td>"+esc(r.order_number)+"</td><td>"+esc(r.supplier_name)+"</td><td>"+Number(r.item_count)+"</td><td>"+money(r.subtotal_cents)+"</td><td>"+esc(r.status)+"</td><td>"+(r.status==="draft"?"<button type='button' data-purchase-action='order' data-id='"+esc(r.id)+"'>Enviar pedido</button>":r.status==="ordered"||r.status==="partially_received"?"<button type='button' data-purchase-action='receive' data-id='"+esc(r.id)+"'>Receber saldo</button>":"—")+"</td></tr>").join("")+(rows.length?"":"<tr><td colspan='6'>Nenhuma ordem de compra.</td></tr>")+"</tbody></table>";}
      catch(e){root.innerHTML='<div class="msg error">'+esc(e.message)+'</div>'}
    }
    async function loadSuppliers(){
      const root=document.getElementById("v520Suppliers");if(!root)return [];
      root.innerHTML="<p class='muted'>Consultando fornecedores...</p>";
      try{
        const q=document.getElementById("v520SupplierSearch")?.value||"",data=await api("admin/suppliers?q="+encodeURIComponent(q));
        if(!Array.isArray(data.suppliers))throw new Error("A API retornou uma resposta inválida ao consultar fornecedores.");
        const rows=data.suppliers;
        const fillActiveSelect=(id,label)=>{
          const select=document.getElementById(id);if(!select)return;
          const current=select.value,opts=rows.filter(r=>r.status==="active").map(r=>'<option value="'+esc(r.id)+'">'+esc(r.name)+'</option>').join("");
          select.innerHTML='<option value="">'+label+'</option>'+opts;if(current)select.value=current;
        };
        fillActiveSelect("v520PurchaseSupplier","Selecione fornecedor ativo");
        fillActiveSelect("v520LinkSupplier","Selecione fornecedor ativo");
        fillActiveSelect("v530IntegrationSupplier","Selecione fornecedor ativo");
        root.innerHTML="<table><thead><tr><th>Fornecedor</th><th>Contato</th><th>Telefone</th><th>Localidade</th><th>Status</th><th>Ações</th></tr></thead><tbody>"+
          rows.map(r=>"<tr><td>"+esc(r.name)+"</td><td>"+esc(r.email||r.contact_name||"—")+"</td><td>"+esc(r.phone||"—")+"</td><td>"+esc([r.city,r.state].filter(Boolean).join("/"))+"</td><td>"+esc(r.status)+"</td><td><button type='button' data-supplier-edit='"+esc(r.id)+"'>Editar</button> "+(r.status!=="inactive"?"<button type='button' class='secondary' data-supplier-disable='"+esc(r.id)+"'>Desativar</button>":"—")+"</td></tr>").join("")+
          (rows.length?"":"<tr><td colspan='6'>Nenhum fornecedor cadastrado.</td></tr>")+"</tbody></table>";
        return rows;
      }catch(e){root.innerHTML='<div class="msg error">'+esc(e.message)+'</div>';return null}
    }
    async function loadSupplierIntegrations(){
      const root=document.getElementById("v530Integrations");if(!root)return;
      root.innerHTML="<p class='muted'>Consultando integrações...</p>";
      try{const data=await api("admin/supplier-integrations"),rows=data.integrations||[];
        const labels={cj_dropshipping:"CJ Dropshipping",dropify:"Dropify",dslite:"DSLite / B2Lite",agis:"Agis WebService",mirao:"Mirão",custom:"API própria"};
        root.innerHTML="<table><thead><tr><th>Fornecedor</th><th>Conector</th><th>Ambiente</th><th>Conexão técnica</th><th>Credenciamento</th><th>Catálogo</th><th>Secret esperado</th><th>Ações</th></tr></thead><tbody>"+
          rows.map(r=>"<tr><td>"+esc(r.supplier_name)+"</td><td>"+esc(labels[r.connector_key]||r.connector_key||r.provider_code)+"</td><td>"+esc(r.environment)+"</td><td>"+esc(r.status)+"</td><td>"+esc(r.commercial_status||"not_requested")+"</td><td>"+esc(r.catalog_access||"pending")+"</td><td><code>"+esc(r.credential_binding_name||"—")+"</code></td><td>"+(r.provider_code==="cj_dropshipping"?"<button type='button' data-cj-test='"+esc(r.id)+"'>Testar conexão</button> "+(r.status==="connected"?"<button type='button' class='secondary' data-cj-sync-stock='"+esc(r.id)+"'>Sincronizar estoque remoto</button>":""):"Aguardando API/contrato")+"</td></tr>").join("")+
          (rows.length?"":"<tr><td colspan='8'>Nenhuma integração preparada.</td></tr>")+"</tbody></table>";
        const hubSelect=document.getElementById("v530HubIntegration");if(hubSelect)hubSelect.innerHTML='<option value="">Selecione integração</option>'+rows.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.supplier_name)+' · '+esc(labels[r.connector_key]||r.connector_key||r.provider_code)+'</option>').join("");
      }catch(e){root.innerHTML='<div class="msg error">'+esc(e.message)+'</div>'}
    }
    async function searchSupplierCatalog(){
      const root=document.getElementById("v530CatalogResults");if(!root)return;
      const integration=document.querySelector("#v530Integrations [data-cj-test]")?.dataset.cjTest;
      if(!integration){msg("v530IntegrationMsg","Cadastre uma integração CJdropshipping e teste a conexão antes de consultar o catálogo.",true);return}
      root.innerHTML="<p class='muted'>Consultando catálogo oficial CJ...</p>";
      try{
        const q=document.getElementById("v530CatalogSearch")?.value||"";
        const country=document.getElementById("v530CatalogCountry")?.value||"";
        const params=new URLSearchParams({q,size:"100"});if(country)params.set("countryCode",country);
        const data=await api("admin/supplier-integrations/"+integration+"/catalog?"+params.toString());
        const rows=data.products||[];
        const diag=data.diagnostics||{};
        root.innerHTML="<p class='muted'>"+Number(data.totalRecords||0)+" produtos encontrados na CJ · exibindo "+rows.length+" nesta página. Consulta somente leitura; nenhum produto foi importado.</p><p class='muted'>Resposta CJ: "+esc(data.providerMessage||"—")+" · Grupos: "+Number(diag.contentGroups||0)+" · Registros recebidos: "+Number(diag.productRows||0)+" · Produtos mapeados: "+Number(diag.mappedProducts||0)+" · Solicitação: "+esc(data.requestId||"não informado")+"</p><div class='actions'><button type='button' id='v530CjBatchQueue'>Preparar fila dos selecionados</button><span id='v530CjBatchQueueStatus' class='muted'>Selecione vários produtos; a fila abrirá cada um para validar variante, frete e preço.</span></div><table><thead><tr><th style='position:sticky;left:0;z-index:3;background:#edf2f7;width:54px;min-width:54px;text-align:center'>Info</th><th>Fila</th><th>Produto</th><th>SKU CJ</th><th>Preço USD</th><th>Estoque</th><th>Prazo</th></tr></thead><tbody>"+
          rows.map(p=>"<tr><td style='position:sticky;left:0;z-index:2;background:#fff;width:54px;min-width:54px;text-align:center'><button type='button' class='secondary' data-cj-detail='"+esc(p.externalProductId)+"' aria-label='Ver detalhes do produto' title='Ver detalhes' style='min-width:38px;padding:7px 10px;font-size:18px;line-height:1'>ⓘ</button></td><td><input type='checkbox' data-cj-batch-select='"+esc(p.externalProductId)+"' aria-label='Selecionar para fila'></td><td>"+(p.imageUrl?"<img src='"+esc(p.imageUrl)+"' alt='' loading='lazy' style='width:48px;height:48px;object-fit:contain;vertical-align:middle;margin-right:8px'>":"")+esc(p.name)+"</td><td>"+esc(p.sku)+"</td><td>"+Number(p.priceUsd||0).toLocaleString("en-US",{style:"currency",currency:"USD"})+"</td><td>"+Number(p.stock||0)+"</td><td>"+esc(p.deliveryCycle||"—")+"</td></tr>").join("")+
          (rows.length?"":"<tr><td colspan='7'>Nenhum produto encontrado nesta página.</td></tr>")+"</tbody></table><div id='v530CatalogProductDetail' class='panel' style='margin-top:14px' hidden></div>";
      }catch(e){root.innerHTML='<div class="msg error">'+esc(e.message)+'</div>'}
    }
    async function loadSupplierSyncRuns(){
      const root=document.getElementById("v530SyncRuns");if(!root)return;
      root.innerHTML="<p class='muted'>Consultando histórico...</p>";
      try{
        const data=await api("admin/supplier-sync-runs"),rows=data.runs||[];
        root.innerHTML="<table><thead><tr><th>Data</th><th>Fornecedor</th><th>Conector</th><th>Tipo</th><th>Status</th><th>Itens</th></tr></thead><tbody>"+
          rows.map(r=>"<tr><td>"+esc(r.created_at||"—")+"</td><td>"+esc(r.supplier_name||"—")+"</td><td>"+esc(r.provider_code||"—")+"</td><td>"+esc(r.sync_type||"—")+"</td><td>"+esc(r.status||"—")+"</td><td>"+Number(r.items_updated||0)+" / "+Number(r.items_seen||0)+"</td></tr>").join("")+
          (rows.length?"":"<tr><td colspan='6'>Nenhuma execução de sincronização registrada.</td></tr>")+"</tbody></table>";
      }catch(e){root.innerHTML='<div class="msg error">'+esc(e.message)+'</div>'}
    }
    async function loadSupplierFulfillments(){
      const root=document.getElementById("v530Fulfillments");if(!root)return;
      try{const data=await api("admin/supplier-fulfillments"),rows=data.fulfillments||[];
        const action=(r,status,label)=>"<button type='button' data-fulfillment-action='"+status+"' data-id='"+esc(r.id)+"'>"+label+"</button>";
        root.innerHTML="<p class='muted'>Após a aprovação do pagamento WOG, o ERP envia o pedido à CJ e solicita o pagamento com o saldo da conta CJ quando CJ_AUTO_SUBMIT_ENABLED e CJ_AUTO_PAY_ENABLED estiverem habilitados. Em homologação, CJ_ORDER_SANDBOX=true simula o pagamento. Respostas inconclusivas ficam em revisão e nunca são reenviadas automaticamente.</p><table><thead><tr><th>Pedido WOG</th><th>Cliente</th><th>Fornecedor</th><th>Subpedido</th><th>Pagamento</th><th>Status</th><th>Rastreio</th><th>Operação</th></tr></thead><tbody>"+
          rows.map(r=>{
            const address=r.shipping_address||{},items=(r.items||[]).map(i=>"<li>"+esc(i.product_name_snapshot)+" · SKU "+esc(i.external_sku||i.sku_snapshot||"—")+" · "+Number(i.quantity)+" un. · custo "+money(i.total_cost_cents)+"</li>").join("");
            const detail="<details><summary>Dados para expedição</summary><div class='muted' style='white-space:normal;min-width:260px'><strong>Destinatário:</strong> "+esc(r.customer_name||"—")+" · "+esc(r.customer_phone||"—")+" · "+esc(r.customer_email||"—")+"<br><strong>Endereço:</strong> "+esc([address.street,address.number,address.complement,address.district,address.city,address.state,address.postalCode].filter(Boolean).join(", ")||"—")+"<br><strong>Logística CJ cotada:</strong> "+esc(r.delivery_service_id||"—")+" · frete "+money(r.delivery_shipping_cents)+"<br><strong>Itens:</strong><ul>"+(items||"<li>Itens não disponíveis</li>")+"</ul><strong>Pedido CJ:</strong> "+esc(r.provider_order_id||"a registrar")+"</div></details>";
            let buttons="";
            if(r.payment_status!=="paid")buttons="<span class='muted'>Aguardando pagamento</span>";
            else if(r.status==="pending")buttons="<span class='muted'>Aguardando envio automático à CJ</span>";
            else if(r.status==="manual_review"&&!r.provider_order_id&&r.error_code!=="CJ_TIMEOUT_AMBIGUOUS")buttons="<button type='button' data-cj-fulfillment-submit='"+esc(r.id)+"'>Reprocessar envio CJ</button>";
            else if(r.status==="queued")buttons=action(r,"submitted","Registrar pedido CJ");
            else if(["submitted","accepted"].includes(r.status))buttons=action(r,"processing","Marcar em processamento")+" "+action(r,"shipped","Registrar envio");
            else if(r.status==="processing")buttons=action(r,"shipped","Registrar envio");
            else if(r.status==="shipped")buttons=action(r,"delivered","Confirmar entrega");
            else buttons="<span class='muted'>Sem ação disponível</span>";
            return "<tr><td>"+esc(r.order_number||r.order_id)+"</td><td>"+esc(r.customer_name||"—")+"</td><td>"+esc(r.supplier_name)+"</td><td>"+esc(r.fulfillment_number)+"</td><td>"+esc(r.payment_status||"—")+"</td><td>"+esc(r.status)+"</td><td>"+esc(r.tracking_code||"—")+(r.tracking_url?"<br><a href='"+esc(r.tracking_url)+"' target='_blank' rel='noopener'>Abrir rastreio</a>":"")+"</td><td>"+buttons+(r.error_message?"<p class='muted' style='max-width:260px;white-space:normal'>"+esc(r.error_message)+"</p>":"")+detail+"</td></tr>";
          }).join("")+
          (rows.length?"":"<tr><td colspan='8'>Nenhum subpedido CJ registrado até o momento.</td></tr>")+"</tbody></table>";
      }catch(e){root.innerHTML='<div class="msg error">'+esc(e.message)+'</div>'}
    }
    async function loadFinance(){
      const root=document.getElementById("v520Transactions");if(!root)return;root.innerHTML="<p class='muted'>Consultando financeiro...</p>";
      try{const q=document.getElementById("v520FinanceSearch")?.value||"",type=document.getElementById("v520FinanceType")?.value||"",data=await api("admin/finance/transactions?q="+encodeURIComponent(q)+"&type="+encodeURIComponent(type)),rows=data.transactions||[];
        const total=(kind,status)=>((data.totals||[]).filter(x=>x.transaction_type===kind&&x.status===status).reduce((n,x)=>n+Number(x.amount_cents||0),0)/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
        const cards=[["A pagar pendente",total("payable","pending")],["A receber pendente",total("receivable","pending")],["Pagamentos realizados",total("payable","paid")]];
        document.getElementById("v520FinanceTotals").innerHTML=cards.map(x=>'<div class="stat-card"><span>'+x[0]+'</span><strong>'+x[1]+'</strong></div>').join("");
        const account=document.querySelector('#v520FinanceForm select[name="accountId"]');if(account){const selected=account.value;account.innerHTML='<option value="">Não vinculada</option>'+(data.accounts||[]).map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join("");if(selected)account.value=selected;}
        root.innerHTML="<table><thead><tr><th>Tipo</th><th>Descrição</th><th>Categoria</th><th>Valor</th><th>Vencimento</th><th>Status</th><th>Ação</th></tr></thead><tbody>"+rows.map(r=>"<tr><td>"+(r.transaction_type==="payable"?"A pagar":"A receber")+"</td><td>"+esc(r.description)+"</td><td>"+esc(r.category)+"</td><td>"+money(r.amount_cents)+"</td><td>"+esc(r.due_date)+"</td><td>"+esc(r.status)+"</td><td>"+(r.status==="pending"||r.status==="overdue"?"<button type='button' data-finance-paid='"+esc(r.id)+"'>Baixar</button>":"—")+"</td></tr>").join("")+(rows.length?"":"<tr><td colspan='7'>Nenhum lançamento encontrado.</td></tr>")+"</tbody></table>";
      }catch(e){root.innerHTML='<div class="msg error">'+esc(e.message)+'</div>'}
    }
    async function loadPartners(){
      const root=document.getElementById("v520Partners");if(!root)return;root.innerHTML="<p class='muted'>Consultando parceiros...</p>";
      try{const q=document.getElementById("v520PartnerSearch")?.value||"",data=await api("admin/partners?q="+encodeURIComponent(q)),rows=data.partners||[];
        root.innerHTML="<table><thead><tr><th>Nome</th><th>Categoria</th><th>Contato</th><th>Localidade</th><th>Status</th><th>Ações</th></tr></thead><tbody>"+rows.map(r=>"<tr><td>"+esc(r.full_name)+"</td><td>"+esc(r.partner_category)+"</td><td>"+esc(r.email)+"<br>"+esc(r.phone)+"</td><td>"+esc([r.city,r.state].filter(Boolean).join("/"))+"</td><td>"+esc(r.status)+"</td><td>"+(r.status==="pending_review"?"<button type='button' data-partner-action='approve' data-id='"+esc(r.id)+"'>Aprovar</button> <button type='button' class='secondary' data-partner-action='reject' data-id='"+esc(r.id)+"'>Reprovar</button>":r.status==="approved"?"<button type='button' class='secondary' data-partner-action='suspend' data-id='"+esc(r.id)+"'>Suspender</button>":"—")+"</td></tr>").join("")+(rows.length?"":"<tr><td colspan='6'>Nenhum parceiro cadastrado.</td></tr>")+"</tbody></table>";
      }catch(e){root.innerHTML='<div class="msg error">'+esc(e.message)+'</div>'}
    }
    async function loadCarriers(){
      const root=document.getElementById("v520Carriers");if(!root)return;root.innerHTML="<p class='muted'>Consultando transportadoras...</p>";
      try{const q=document.getElementById("v520CarrierSearch")?.value||"",data=await api("admin/carriers?q="+encodeURIComponent(q)),rows=data.carriers||[];
        root.innerHTML="<table><thead><tr><th>Transportadora</th><th>Contato</th><th>Telefone</th><th>Regiões</th><th>Status</th></tr></thead><tbody>"+rows.map(r=>"<tr><td>"+esc(r.name)+"</td><td>"+esc(r.email||r.contact_name||"—")+"</td><td>"+esc(r.phone||"—")+"</td><td>"+esc((()=>{try{return JSON.parse(r.service_regions_json||"[]").join(", ")}catch{return ""}})())+"</td><td>"+esc(r.status)+"</td></tr>").join("")+(rows.length?"":"<tr><td colspan='5'>Nenhuma transportadora cadastrada.</td></tr>")+"</tbody></table>";
      }catch(e){root.innerHTML='<div class="msg error">'+esc(e.message)+'</div>'}
    }
    async function loadRates(){
      const root=document.getElementById("v520Rates");if(!root)return;root.innerHTML="<p class='muted'>Consultando regras...</p>";
      try{const data=await api("admin/freight/rates"),rows=data.rates||[];
        root.innerHTML="<table><thead><tr><th>Regra</th><th>Localidade</th><th>Modalidade</th><th>Base</th><th>Mínimo</th><th>Status</th></tr></thead><tbody>"+rows.map(r=>"<tr><td>"+esc(r.name)+"</td><td>"+esc(r.city+"/"+r.state)+"</td><td>"+esc(r.delivery_mode)+"</td><td>"+money(r.base_price_cents)+"</td><td>"+money(r.minimum_price_cents)+"</td><td>"+(r.active?"Ativa":"Inativa")+"</td></tr>").join("")+(rows.length?"":"<tr><td colspan='6'>Nenhuma regra cadastrada.</td></tr>")+"</tbody></table>";
      }catch(e){root.innerHTML='<div class="msg error">'+esc(e.message)+'</div>'}
    }

    async function loadAudit(){
      const root=document.getElementById("v520Audit");if(!root)return;
      root.innerHTML='<p class="muted">Consultando trilha de auditoria...</p>';
      try{
        const data=await api("admin/audit?limit=100");
        const rows=data.logs||[];
        root.innerHTML='<h2>Registro de auditoria</h2><table><thead><tr><th>Data</th><th>Responsável</th><th>Ação</th><th>Entidade</th><th>Detalhes</th></tr></thead><tbody>'+
          rows.map(r=>'<tr><td>'+esc(r.created_at)+'</td><td>'+esc(r.full_name||r.email)+'</td><td>'+esc(r.action)+'</td><td>'+esc(r.entity_type)+' / '+esc(r.entity_id)+'</td><td>'+esc(r.details_json)+'</td></tr>').join("")+
          (rows.length?"":'<tr><td colspan="5">Nenhum evento registrado.</td></tr>')+'</tbody></table>';
      }catch(error){root.innerHTML='<div class="msg error">'+esc(error.message)+'</div>'}
    }
  }
})();