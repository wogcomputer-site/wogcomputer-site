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
      ["security","⚙","Administração e Segurança","Acessos e auditoria"]
    ];
    nav.innerHTML = definitions.map(([id,icon,label]) =>
      '<button type="button" data-v520-module="'+id+'"><span class="nav-icon" aria-hidden="true">'+icon+'</span>'+label+'</button>'
    ).join("");
    const pages = {
      crm: page("crm","Clientes e CRM","Cadastro, histórico de compras e relacionamento comercial.",
        '<div class="panel"><div class="ops-toolbar"><input id="v520CustomerSearch" type="search" placeholder="Pesquisar nome, e-mail ou telefone"><button id="v520CustomerReload" type="button">Pesquisar</button></div><div id="v520Customers" class="table-wrap"><p class="muted">Carregue os clientes para consultar a base atual.</p></div></div>'),
      logistics: page("logistics","Transportadoras e Logística","Acompanhamento dos envios existentes; gestão de transportadoras, frete próprio e cálculo avançado ainda requer APIs próprias.",
        '<div class="panel"><div class="bar"><h2>Envios e rastreamento</h2><button id="v520ShipmentReload" type="button">Atualizar envios</button></div><div id="v520Shipments" class="table-wrap"><p class="muted">Carregue os envios registrados.</p></div></div><div class="panel"><h2>Escopo logístico</h2><p class="muted">Mercado Envios e Melhor Envio permanecem nas rotinas existentes de pedidos/etiquetas. Cadastro de transportadoras, frete próprio e gestão de expedição integrada ainda não estão conectados à API.</p></div>'),
      finance: page("finance","Financeiro","Visão de contas, recebimentos, despesas, conciliação e fluxo de caixa.",
        '<div class="panel"><h2>Estrutura financeira</h2><p class="msg">A estrutura de dados financeira foi incluída na migration V5.2.0, mas as rotas de contas a pagar/receber, lançamentos, conciliação e relatórios ainda não estão disponíveis. Nenhum saldo ou lançamento fictício será exibido.</p><p class="muted">Próxima etapa técnica: API autenticada com permissões específicas, trilha de auditoria e conciliação por identificador externo, sem duplicar pagamentos dos gateways.</p></div>'),
      suppliers: page("suppliers","Fornecedores","Cadastro, contatos, produtos fornecidos, compras e histórico de aquisição.",
        '<div class="panel"><h2>Estrutura de fornecedores</h2><p class="msg">A tabela de fornecedores está prevista na estrutura V5.2.0, mas cadastro, edição, consulta, pedidos de aquisição e histórico ainda precisam de endpoints e telas conectados ao D1. Este painel não cria registros de demonstração.</p></div>'),
      security: page("security","Administração e Segurança","Usuários, perfis, permissões, configurações e auditoria.",
        '<div class="panel"><div class="quick-actions"><button type="button" data-v520-legacy="users">Usuários e permissões</button><button type="button" class="secondary" data-v520-audit>Consultar auditoria</button><button type="button" class="secondary" data-v520-legacy="settings">Configurações</button></div><div id="v520Audit" class="table-wrap" style="margin-top:16px"></div></div>')
    };
    Object.values(pages).forEach(p=>main.append(p));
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
      if(id==="logistics") loadShipments();
    };
    nav.addEventListener("click",event=>{
      const button=event.target.closest("[data-v520-module]");
      if(!button)return;
      const id=button.dataset.v520Module;
      if(["home","products","orders"].includes(id)) return showLegacy(id);
      if(id==="security") return showNew("security");
      showNew(id);
    });
    main.addEventListener("click",event=>{
      const legacyButton=event.target.closest("[data-v520-legacy]");
      if(legacyButton){showLegacy(legacyButton.dataset.v520Legacy);return}
      if(event.target.closest("#v520CustomerReload"))loadCustomers();
      if(event.target.closest("#v520ShipmentReload"))loadShipments();
      if(event.target.closest("[data-v520-audit]"))loadAudit();
    });
    main.addEventListener("keydown",event=>{
      if(event.key==="Enter"&&event.target.id==="v520CustomerSearch")loadCustomers();
    });
    function page(id,title,description,body){
      const section=document.createElement("section");
      section.className="admin-page";
      section.dataset.page=id;
      section.innerHTML='<div class="page-heading"><div><h1>'+title+'</h1><p class="muted">'+description+'</p></div><span class="category-count">V5.2.0 · HOMOLOGAÇÃO</span></div>'+body;
      return section;
    }
    async function loadCustomers(){
      const root=document.getElementById("v520Customers");if(!root)return;
      root.innerHTML='<p class="muted">Consultando clientes...</p>';
      try{
        const q=document.getElementById("v520CustomerSearch")?.value||"";
        const data=await api("admin/customers?q="+encodeURIComponent(q));
        const rows=data.customers||[];
        root.innerHTML='<table><thead><tr><th>Cliente</th><th>E-mail</th><th>Telefone</th><th>Pedidos</th><th>Total pago</th><th>Status</th></tr></thead><tbody>'+
          rows.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+esc(r.email)+'</td><td>'+esc(r.phone)+'</td><td>'+Number(r.orders_count||0)+'</td><td>'+money(r.paid_total_cents)+'</td><td>'+esc(r.status)+'</td></tr>').join("")+
          (rows.length?"":'<tr><td colspan="6">Nenhum cliente encontrado.</td></tr>')+'</tbody></table>';
      }catch(error){root.innerHTML='<div class="msg error">'+esc(error.message)+'</div>'}
    }
    async function loadShipments(){
      const root=document.getElementById("v520Shipments");if(!root)return;
      root.innerHTML='<p class="muted">Consultando envios...</p>';
      try{
        const data=await api("admin/shipments");
        const rows=data.shipments||[];
        root.innerHTML='<table><thead><tr><th>Pedido</th><th>Cliente</th><th>Transportadora</th><th>Rastreio</th><th>Status</th><th>Etiqueta</th></tr></thead><tbody>'+
          rows.map(r=>'<tr><td>'+esc(r.order_number)+'</td><td>'+esc(r.customer_name)+'</td><td>'+esc(r.carrier)+'</td><td>'+esc(r.tracking_code||"—")+'</td><td>'+esc(r.status)+'</td><td>'+(r.shipping_label_url?'<a href="'+esc(r.shipping_label_url)+'" target="_blank" rel="noopener noreferrer">Abrir</a>':"—")+'</td></tr>').join("")+
          (rows.length?"":'<tr><td colspan="6">Nenhum envio encontrado.</td></tr>')+'</tbody></table>';
      }catch(error){root.innerHTML='<div class="msg error">'+esc(error.message)+'</div>'}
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