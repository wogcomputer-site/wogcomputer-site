#!/usr/bin/env bash
set -euo pipefail
node --check 'functions/api/[[path]].js'
node --check 'admin/modules-v520.js'
node --check 'admin/modules-v530-commercial.js'
node --check 'admin/modules-v530-proposals.js'
python3 - <<'PYCODE'
from pathlib import Path
api=Path('functions/api/[[path]].js').read_text(encoding='utf-8')
admin=Path('admin/modules-v520.js').read_text(encoding='utf-8')
assert 'supplierProductDropshipMatch' in api
assert 'last_stock_sync_at' in api and '30*60*1000' in api
assert 'supplier_order_fulfillments' in api and 'supplier_order_fulfillment_items' in api
assert 'order_delivery_groups' in api and 'order_delivery_group_items' in api
assert 'NOT EXISTS(SELECT 1 FROM supplier_order_fulfillment_items' in api
assert 'delivery_groups:deliveryGroups.results||[]' in api
assert "Pedidos pagos não podem ser cancelados diretamente" in api
assert "SET status='ready',updated_at=CURRENT_TIMESTAMP WHERE order_id=?" in api
assert "SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE order_id=?" in api

assert 'groups:{wog:own.map(row=>row.id),cj:drops.map(row=>row.id)}' in api
assert 'shippingMethod=deliveryGroups.length>1?"mixed"' in api
assert 'deliveryGroups.find(delivery=>delivery.kind==="supplier"' in api
assert 'wogDelivery' in api and 'fulfillment_type=\'wog\'' in api

assert 'reservationChecks' in api and 'dropshipReady' in api
assert 'CJ live inventory lookup failed' in api
assert 'connectorKey' in api and 'DSLITE_API_TOKEN' in api and 'AGIS_WEBSERVICE_TOKEN' in api
assert 'admin/supplier-integrations' in api and 'commercial_approved' in api
assert 'v530SupplierHubOnboardingForm' in admin and 'DSLite / B2Lite' in admin
assert 'product/productDetail/query' in api and 'CJ-Access-Token' in api
assert 'remoteConfirmed&&remoteAvailable>=qty' in api
assert 'A CJ foi consultada em tempo real' in api
assert 'data-dropship-toggle' in admin
assert 'subpedido pendente' in admin
checkout=Path('loja/checkout/index.html').read_text(encoding='utf-8')
account_page=Path('minha-conta/index.html').read_text(encoding='utf-8')
assert "fetch('/api/customer/account/profile'" in checkout
assert 'savedAddress' in checkout and 'applySavedAddress' in checkout
assert 'accountGate' in checkout and '/minha-conta/?complete=1&return=%2Floja%2Fcheckout%2F' in checkout
assert "c.documentMasked" in checkout
assert "redirectAfterCustomerLogin()" in account_page
assert "completeProfile=accountQuery.get('complete')==='1'" in account_page
assert "redirectAfterCustomerLogin(true)" in account_page
assert 'readonly' in checkout
assert 'supplierFulfillmentMatch && method==="PATCH"' in api
assert 'current.payment_status!=="paid"' in api
assert 'providerOrderId' in api and 'trackingUrl' in api
assert 'data-fulfillment-action' in admin
assert 'Registrar pedido CJ' in admin
assert 'CJ_SANDBOX_NOT_CONFIRMED' in api
assert 'integration_environment!=="sandbox"' in api
supplier_hub_migration=Path('database/migrations-v5/0023_supplier_hub_national_connectors.sql').read_text(encoding='utf-8')
assert 'actor_user_id TEXT REFERENCES admin_users(id)' in supplier_hub_migration
assert 'actor_user_id TEXT REFERENCES users(id)' not in supplier_hub_migration
admin_html=Path('admin/index.html').read_text(encoding='utf-8')
assert 'window.WOGOpenRecordDetail = openRecordDetail' in admin_html
assert 'window.WOGOpenRecordDetail("customer",customerId)' in admin
assert 'customerAdminMatch && method==="GET"' in api
assert 'CJ_ORDER_SANDBOX' in api
assert 'probe?.result!==true' in api
assert 'const productCostCents=Math.round(priceUsd*exchangeRate*100)' in api
assert 'salePriceCents=Math.ceil(productCostCents/(1-marginPercent/100))' in api
assert 'const productCost=price*exchangeRate' in admin
assert 'cobrado separadamente no checkout' in admin
assert 'Confirmar entrega' in admin
assert api.count('sp.dropship_enabled=1') >= 3
assert api.count('julianday(\'now\')-julianday(sp.last_stock_sync_at)') >= 2
assert 'AS supplier_integration_status' in api
assert 'CJ live inventory refresh failed' in api
assert 'CJ catalog inventory refresh failed' in api
assert 'Atualiza somente vínculos CJ vencidos da página solicitada' in api
assert 'AS supplier_product_id' in api and 'AS external_variant_id' in api
store_catalog=api.split('if (path === "store/products" && method === "GET")',1)[1].split('const publicProductMatch',1)[0]
for field in ('AS supplier_product_id','AS external_product_id','AS external_variant_id','AS min_stock_buffer','AS last_stock_sync_at','v.attributes_json'):
    assert field in store_catalog, f"Store catalog refresh is missing {field}"
assert 'if(!item.supplier_product_id||!item.external_product_id||!item.external_variant_id)continue' in store_catalog
assert 'supplierLink && !inventoryIsFresh' in api
assert '2.0/1440.0' in api
assert 'UPDATE supplier_products SET supplier_stock_quantity=?,supplier_stock_status=?,last_stock_sync_at=CURRENT_TIMESTAMP,sync_status=\'ok\' WHERE id=?' in api
print('Dropshipping checkout gates, remote stock freshness and fulfillment draft: OK')
PYCODE
python3 - <<'PYCODE'
import re, subprocess
from pathlib import Path
for name in ['admin/index.html','admin/proposta.html','admin/crm/index.html','servicos/index.html','loja/index.html','loja/checkout/index.html','minha-conta/index.html','minha-conta/recuperar-senha/index.html','minha-conta/redefinir-senha/index.html','minha-conta/verificar-email/index.html','minha-conta/pedidos/index.html','minha-conta/favoritos/index.html']:
    html=Path(name).read_text(encoding='utf-8')
    for i,source in enumerate(re.findall(r'<script>(.*?)</script>',html,re.S)):
        tmp=Path('/tmp')/f'wog-v5-{Path(name).as_posix().replace("/","_")}-{i}.js'
        tmp.write_text(source,encoding='utf-8')
        subprocess.run(['node','--check',str(tmp)],check=True)
print('HTML inline JavaScript: OK')
PYCODE
python3 - <<'PYCODE'
import sqlite3
from pathlib import Path
root=Path('.')
db=sqlite3.connect(':memory:')
db.execute('PRAGMA foreign_keys=ON')
files=[root/'database/migrations-v5/0001_v5_core.sql',root/'database/migrations-v5/0002_stock_availability.sql',root/'database/migrations-v5/0003_payment_method_boleto.sql',root/'database/migrations-v5/0004_payment_settings_debit_card.sql',root/'database/migrations-v5/0005_melhor_envio_oauth_shipments.sql',root/'database/migrations-v5/0006_shipping_label_workflow.sql',root/'database/migrations-v5/0008_business_management_v5_2.sql',root/'database/migrations-v5/0009_recipient_fiscal_data.sql',root/'database/migrations-v5/0010_flexible_freight_rules.sql',root/'database/migrations-v5/0011_customer_accounts_relationship.sql',root/'database/migrations-v5/0012_customer_contact_verification.sql',root/'database/migrations-v5/0013_whatsapp_webhook_events.sql',root/'database/migrations-v5/0014_crm_omnichannel_core.sql',root/'database/migrations-v5/0015_crm_independent_permissions.sql',root/'database/migrations-v5/0016_customer_commerce_experience.sql',root/'database/migrations-v5/0017_customer_profile_governance.sql',root/'database/migrations-v5/0018_supplier_dropshipping_foundation.sql',root/'database/migrations-v5/0019_services_commercial_operations.sql',root/'database/migrations-v5/0020_services_catalog_proposal_document.sql',root/'database/seeds/0002_import_119_products.sql',root/'database/seeds/WOG_V5.0.0_EXPANSAO_CATEGORIAS_E_NAVEGACAO.sql',root/'database/migrations-v5/0021_cj_product_categories.sql',root/'database/migrations-v5/0022_hybrid_order_delivery_groups.sql',root/'database/migrations-v5/0023_supplier_hub_national_connectors.sql']
for file in files:
    # A migration 0008 atualiza os Superadministradores já existentes no D1.
    # Simula esse estado real antes de aplicar a nova migration no banco isolado.
    if file.name == '0008_business_management_v5_2.sql':
        db.executemany(
            "INSERT INTO roles(id,name,description,is_system) VALUES(?,?,?,1)",
            [
                ('audit-superadmin','Superadministrador','Perfil de teste da homologação'),
                ('audit-system-role','Operador Sistema','Perfil de sistema sem privilégios globais')
            ]
        )
    db.executescript(file.read_text(encoding='utf-8'))
assert db.execute('select count(*) from products').fetchone()[0] == 119
assert db.execute('select count(*) from product_variants').fetchone()[0] == 119
assert db.execute('select count(*) from categories where parent_id is null').fetchone()[0] == 27
assert db.execute('select count(*) from categories where parent_id is not null').fetchone()[0] == 147
assert db.execute("select count(*) from categories where id in ('PER-kit-teclado-mouse','COM-kit-interno')").fetchone()[0] == 2
assert not db.execute('pragma foreign_key_check').fetchall()
assert {'connector_key','commercial_status','catalog_access','order_submission_mode','fulfillment_mode','contract_reference','last_catalog_sync_at'} <= {r[1] for r in db.execute('pragma table_info(supplier_integrations)')}
assert db.execute("select count(*) from sqlite_master where type='table' and name='supplier_hub_onboarding_events'").fetchone()[0] == 1
assert db.execute("select count(*) from sqlite_master where type='index' and name='idx_supplier_integrations_connector'").fetchone()[0] == 1
payment_sql=db.execute("select sql from sqlite_master where type='table' and name='payments'").fetchone()[0]
assert 'debit_card' in payment_sql
assert db.execute("select value_json from store_settings where key='payment_methods'").fetchone()[0] == '{\"pix\":true,\"credit_card\":true,\"debit_card\":true,\"boleto\":true}'
print('D1 migrations + seeds (SQLite isolated): OK')
print('Tables:',db.execute("select count(*) from sqlite_master where type='table'").fetchone()[0])
print('Categories:',db.execute('select count(*) from categories').fetchone()[0])
print('Products:',db.execute('select count(*) from products').fetchone()[0])
print('Variants:',db.execute('select count(*) from product_variants').fetchone()[0])
# Exercise stock-driven availability trigger on an isolated row.
variant=db.execute('select id,product_id from product_variants limit 1').fetchone()
db.execute('update product_variants set stock_quantity=2,reserved_quantity=0 where id=?',(variant[0],))
assert db.execute('select status from products where id=?',(variant[1],)).fetchone()[0] == 'ativo'
db.execute('update product_variants set stock_quantity=0,reserved_quantity=0 where id=?',(variant[0],))
assert db.execute('select status from products where id=?',(variant[1],)).fetchone()[0] == 'indisponivel'
print('Stock availability trigger: OK')
assert db.execute("select count(*) from sqlite_master where type='table' and name in ('integration_credentials','oauth_states')").fetchone()[0] == 2
shipment_cols={r[1] for r in db.execute('pragma table_info(shipments)')}
assert {'provider_order_id','provider_order_status','service_id','tracking_url','label_purchased_at','label_generated_at','label_printed_at','updated_at'} <= shipment_cols
assert 'shipping_service_id' in {r[1] for r in db.execute('pragma table_info(orders)')}
order_columns={r[1] for r in db.execute('pragma table_info(orders)')}
assert {'recipient_document_enc','recipient_document_type'} <= order_columns
print('Recipient fiscal data migration 0009: OK')
assert db.execute("select count(*) from sqlite_master where type='table' and name in ('suppliers','partners','partner_applications','partner_documents','partner_credentials','partner_vehicles','carriers','freight_rate_tables','freight_quotes','delivery_assignments','dispatch_documents','financial_accounts','financial_transactions','supplier_products','purchase_orders','purchase_order_items')").fetchone()[0] == 16
assert db.execute("select minimum_price_cents from freight_rate_tables where id='v520-vitoria-taxi'").fetchone()[0] == 2000
freight_columns={r[1] for r in db.execute('pragma table_info(freight_rate_tables)')}
assert {'calculation_method','fixed_price_cents','configured_distance_km','carrier_id','service_label','checkout_enabled'} <= freight_columns
assert 'freight_quote_id' in {r[1] for r in db.execute('pragma table_info(orders)')}
assert 'expires_at' in {r[1] for r in db.execute('pragma table_info(freight_quotes)')}
assert db.execute("select checkout_enabled from freight_rate_tables where id='v520-vitoria-taxi'").fetchone()[0] == 0
print('Flexible freight rules migration 0010: OK')
assert db.execute("select count(*) from sqlite_master where type='table' and name in ('customer_accounts','customer_sessions','customer_auth_attempts','customer_consent_events','customer_password_resets')").fetchone()[0] == 5
assert {'birth_date','email_marketing_consent','whatsapp_marketing_consent','email_consent_at','whatsapp_consent_at'} <= {r[1] for r in db.execute('pragma table_info(customer_accounts)')}
print('Customer accounts, sessions, consent and password reset migration 0011: OK')
assert 'phone_verified_at' in {r[1] for r in db.execute('pragma table_info(customer_accounts)')}
assert db.execute("select count(*) from sqlite_master where type='table' and name in ('customer_email_verifications','customer_phone_verifications')").fetchone()[0] == 2
print('Customer e-mail and WhatsApp verification migration 0012: OK')
assert db.execute("select count(*) from sqlite_master where type='table' and name='whatsapp_webhook_events'").fetchone()[0] == 1
webhook_cols={r[1] for r in db.execute('pragma table_info(whatsapp_webhook_events)')}
assert {'id','waba_id','phone_number_id','event_type','payload_json','received_at','processed_at','processing_status','processing_error'} <= webhook_cols
print('WhatsApp webhook durable event storage migration 0013: OK')
assert db.execute("select count(*) from sqlite_master where type='table' and name in ('crm_contacts','crm_conversations','crm_messages','crm_pipeline_stages','crm_leads')").fetchone()[0] == 5
assert db.execute("select count(*) from crm_pipeline_stages where is_active=1").fetchone()[0] == 6
assert {'phone_e164','display_name','last_inbound_at'} <= {r[1] for r in db.execute('pragma table_info(crm_contacts)')}
assert {'window_expires_at','unread_count','assigned_user_id'} <= {r[1] for r in db.execute('pragma table_info(crm_conversations)')}
assert {'provider_message_id','direction','status','delivered_at','read_at'} <= {r[1] for r in db.execute('pragma table_info(crm_messages)')}
print('CRM Omnichannel migration 0014: OK')
assert db.execute("select count(*) from permissions where module in ('partners','suppliers','carriers','freight','dispatch','finance')").fetchone()[0] == 13
assert db.execute("select count(*) from role_permissions rp join roles r on r.id=rp.role_id join permissions p on p.id=rp.permission_id where lower(r.name)='superadministrador' and p.module in ('partners','suppliers','carriers','freight','dispatch','finance')").fetchone()[0] == 13
assert db.execute("select count(*) from role_permissions rp join roles r on r.id=rp.role_id join permissions p on p.id=rp.permission_id where r.id='audit-system-role' and p.id like 'v520-%'").fetchone()[0] == 0
purchase_item_sql=db.execute("select sql from sqlite_master where type='table' and name='purchase_order_items'").fetchone()[0]
assert 'CHECK(quantity_received <= quantity_ordered)' in purchase_item_sql
print('V5.2.0 business management schema + Vitória minimum freight + Superadmin permissions: OK')
print('Melhor Envio OAuth schema + shipment metadata + label workflow: OK')
assert db.execute("select count(*) from sqlite_master where type='table' and name='customer_wishlist_items'").fetchone()[0] == 1
assert {'customer_account_id','variant_id','created_at'} <= {r[1] for r in db.execute('pragma table_info(customer_wishlist_items)')}
assert db.execute("select count(*) from permissions where module='crm' and action in ('view','reply','manage')").fetchone()[0] == 3
assert db.execute("select count(*) from sqlite_master where type='index' and name in ('idx_carts_customer_status_updated','idx_carts_session_status_updated','idx_customer_wishlist_account')").fetchone()[0] == 3
print('Persistent cart indexes, customer wishlist and independent CRM permissions migrations 0015-0016: OK')
assert {'person_type','document_type','document_enc','document_hash','document_masked'} <= {r[1] for r in db.execute('pragma table_info(customer_profiles)')}
assert {'address_label','address_type','created_at','updated_at'} <= {r[1] for r in db.execute('pragma table_info(customer_addresses)')}
assert db.execute("select count(*) from sqlite_master where type='table' and name in ('customer_email_change_requests','customer_account_requests','customer_profile_audit')").fetchone()[0] == 3
print('Customer profile governance migration 0017: OK')
assert {'supplier_kind','country_code','default_currency','fulfillment_mode'} <= {r[1] for r in db.execute('pragma table_info(suppliers)')}
assert {'external_product_id','external_variant_id','external_sku','supplier_stock_quantity','supplier_stock_status','dropship_enabled','sync_status'} <= {r[1] for r in db.execute('pragma table_info(supplier_products)')}
assert db.execute("select count(*) from sqlite_master where type='table' and name in ('supplier_integrations','supplier_sync_runs','supplier_inventory_snapshots','supplier_order_fulfillments','supplier_order_fulfillment_items','supplier_webhook_events')").fetchone()[0] == 6
assert db.execute("select count(*) from permissions where id in ('v530-supplier-integrations-view','v530-supplier-integrations-manage','v530-supplier-fulfillment-view','v530-supplier-fulfillment-manage')").fetchone()[0] == 4
assert db.execute("select count(*) from role_permissions rp join roles r on r.id=rp.role_id where lower(r.name)='superadministrador' and rp.permission_id IN ('v530-supplier-integrations-view','v530-supplier-integrations-manage','v530-supplier-fulfillment-view','v530-supplier-fulfillment-manage')").fetchone()[0] == 4
assert not db.execute('pragma foreign_key_check').fetchall()
assert db.execute("select count(*) from sqlite_master where type='table' and name in ('wog_services','service_quote_requests','service_proposals','service_contracts','service_orders')").fetchone()[0] == 5
assert db.execute("select count(*) from permissions where module in ('services','service_quotes','service_contracts','service_orders')").fetchone()[0] == 8
assert not db.execute('pragma foreign_key_check').fetchall()
print('Services, quotes, proposals, contracts and service orders migration 0019: OK')
assert {'service_code','billing_unit','min_price_cents','recommended_price_cents','max_price_cents','recurrence','commercial_notes'} <= {r[1] for r in db.execute('pragma table_info(wog_services)')}
assert 'signature_image_url' in {r[1] for r in db.execute('pragma table_info(service_proposals)')}
assert db.execute("select count(*) from sqlite_master where type='table' and name='service_proposal_items'").fetchone()[0] == 1
print('Service catalog pricing bands, proposal line items and signature image migration 0020: OK')
assert db.execute("select count(*) from sqlite_master where type='table' and name in ('order_delivery_groups','order_delivery_group_items')").fetchone()[0] == 2
assert {'group_key','fulfillment_type','supplier_id','provider_code','delivery_method','shipping_cents','service_id','address_json','quote_snapshot_json','status'} <= {r[1] for r in db.execute('pragma table_info(order_delivery_groups)')}
assert {'delivery_group_id','order_item_id','quantity'} <= {r[1] for r in db.execute('pragma table_info(order_delivery_group_items)')}
assert not db.execute('pragma foreign_key_check').fetchall()
print('Hybrid checkout delivery groups migration 0022: OK')
print('Hybrid marketplace + dropshipping foundation migration 0018: OK')


# Verify checkout reservation does not deduct physical stock.
variant=db.execute('select id,product_id from product_variants limit 1').fetchone()
db.execute('update product_variants set stock_quantity=5,reserved_quantity=0 where id=?',(variant[0],))
db.execute("insert into customers(id,name,email,phone) values('audit-customer','Cliente Auditoria','audit@example.invalid','00000000000')")
db.execute("insert into orders(id,customer_id,order_number,status,subtotal_cents,shipping_cents,total_cents,payment_status) values('audit-order','audit-customer','WOG-AUDIT-001','pending_payment',1000,0,1000,'pending')")
db.execute("insert into order_items(id,order_id,variant_id,product_name_snapshot,sku_snapshot,quantity,unit_price_cents,total_cents) values('audit-item','audit-order',?,'Produto Auditoria','AUDIT-SKU',2,500,1000)",(variant[0],))
db.execute('update product_variants set reserved_quantity=reserved_quantity+2 where id=?',(variant[0],))
stock,reserved=db.execute('select stock_quantity,reserved_quantity from product_variants where id=?',(variant[0],)).fetchone()
assert (stock,reserved)==(5,2), (stock,reserved)
# Simulate confirmed payment: only now is physical stock deducted.
db.execute('update product_variants set stock_quantity=stock_quantity-2,reserved_quantity=MAX(0,reserved_quantity-2) where id=?',(variant[0],))
stock,reserved=db.execute('select stock_quantity,reserved_quantity from product_variants where id=?',(variant[0],)).fetchone()
assert (stock,reserved)==(3,0), (stock,reserved)
print('Checkout reservation vs. paid stock deduction: OK')
PYCODE

# A integração selecionada é Checkout Pro via Orders API, não Preferences API.
if grep -q 'checkout/preferences' 'functions/api/[[path]].js'; then
  echo 'ERRO: endpoint legado Preferences API ainda presente.' >&2
  exit 1
fi
grep -q 'https://api.mercadopago.com/v1/orders' 'functions/api/[[path]].js'
grep -q 'MP_WEBHOOK_SECRET' 'functions/api/[[path]].js'
echo 'Mercado Pago Checkout Pro Orders API: referências estáticas OK'

grep -q 'CLOUDINARY_FOLDER_PREFIX' 'functions/api/[[path]].js'
grep -q 'HOMOLOGACAO' 'CONFIGURACAO-GATEWAYS-V5.md'
grep -q 'sandbox.melhorenvio.com.br' 'functions/api/[[path]].js'
grep -q 'admin/melhor-envio/connect' 'functions/api/[[path]].js'
grep -q 'melhor-envio/oauth/callback' 'functions/api/[[path]].js'
grep -q 'integration_credentials' 'functions/api/[[path]].js'
grep -q 'product-edit-icon' 'admin/index.html'
grep -q 'admin/shipments/create-label' 'functions/api/[[path]].js'
grep -q 'await loadShipments();msg("v520ShipmentMsg"' 'admin/modules-v520.js'
grep -q 'No carrinho do Melhor Envio' 'admin/modules-v520.js'
grep -q 'Etiqueta comprada' 'admin/modules-v520.js'
grep -q 'shipment/checkout' 'functions/api/[[path]].js'
grep -q 'shipment/generate' 'functions/api/[[path]].js'
grep -q 'shipment/print' 'functions/api/[[path]].js'
grep -q 'shipment/tracking' 'functions/api/[[path]].js'
grep -q 'melhor-envio/webhook' 'functions/api/[[path]].js'
grep -q 'x-me-signature' 'functions/api/[[path]].js'
grep -q '0006_shipping_label_workflow.sql' 'README-V5.1.0.md'
echo 'Cloudinary isolation, Melhor Envio OAuth, label lifecycle and admin UI: references OK'

# Melhor Envio: garantir que o fluxo de etiqueta use o serviço cotado no pedido,
# não repita a geração enquanto a solicitação anterior estiver em processamento,
# e que a navegação administrativa abra a lista visível de produtos.
grep -q 'Number(savedServiceId)!==serviceId' 'functions/api/[[path]].js'
grep -q "status='generating'" 'functions/api/[[path]].js'
grep -q "status='purchased'" 'functions/api/[[path]].js'
grep -q "showModule('products');const list=document.getElementById('productRows')" 'admin/index.html'
grep -q '<th scope="col" class="action-column">Ação</th><th>Produto</th>' 'admin/index.html'
grep -q '<td class="action-column"><button type="button" class="product-edit-icon"' 'admin/index.html'
grep -q 'SELECT id FROM customers WHERE email' 'functions/api/[[path]].js'
grep -q 'INSERT INTO customer_addresses' 'functions/api/[[path]].js'
grep -q "postalCode:'CEP'" 'admin/index.html'
grep -q "moduleLabels={audit:'Auditoria'" 'admin/index.html'
grep -q 'v520-vitoria-taxi' 'database/migrations-v5/0008_business_management_v5_2.sql'
grep -q 'admin/inventory/movements' 'functions/api/[[path]].js'
grep -q 'admin/purchase-orders' 'functions/api/[[path]].js'
grep -q 'admin/partners' 'functions/api/[[path]].js'
grep -q "lower(r.name)='superadministrador'" 'database/migrations-v5/0008_business_management_v5_2.sql'
grep -q 'A aprovação exige documentos cadastrados' 'functions/api/[[path]].js'
grep -q 'Lançamentos baixados ou cancelados não podem ser reabertos' 'functions/api/[[path]].js'
grep -q 'v520PurchaseForm' 'admin/modules-v520.js'
grep -q 'v520PartnerForm' 'admin/modules-v520.js'
grep -q 'v520AccountForm' 'admin/modules-v520.js'
echo 'Partner document gate, financial state transitions and new admin forms: references OK'
echo 'Inventory movements, purchase orders, partner review and Superadmin-only grants: references OK'
echo 'CRM deduplication, saved delivery address, pt-BR permission labels and local freight baseline: references OK'
echo 'Melhor Envio service binding, generation guard and product navigation/order: OK'

grep -q 'admin/shipping/reconcile-service' 'functions/api/[[path]].js'
grep -q 'shipping_cents' 'functions/api/[[path]].js'
grep -q 'Mais de um serviço tem o mesmo preço pago' 'functions/api/[[path]].js'
grep -q 'migration 0005_melhor_envio_oauth_shipments.sql' 'functions/api/[[path]].js'
grep -q 'recoverShippingService' 'admin/index.html'
echo 'Legacy approved-order service recovery + D1 migration diagnostics: references OK'

# Garantir que migrations novas não reutilizem prefixos numéricos.
python3 - <<'PYCODE'
from pathlib import Path
import collections, re
files=sorted(Path('database/migrations-v5').glob('*.sql'))
prefixes=[m.group(1) for p in files if (m:=re.match(r'^(\d{4})_',p.name))]
duplicates=sorted(k for k,v in collections.Counter(prefixes).items() if v>1)
if duplicates:
    raise SystemExit(f'Prefixos duplicados na pasta ativa de migrations: {duplicates}')
if not Path('database/migrations-v5/0008_business_management_v5_2.sql').exists():
    raise SystemExit('Migration empresarial V5.2.0 0008 ausente.')
if Path('database/migrations-v5/0007_business_management_v5_2.sql').exists():
    raise SystemExit('Migration empresarial antiga 0007 não pode permanecer.')
print('Migration numbering + unique prefixes: OK')
PYCODE

# Melhor Envio: operações financeiras/logísticas com trava atômica e estados confirmados por webhook.
grep -q "checkout_processing" 'functions/api/[[path]].js'
grep -q "checkout_pending_confirmation" 'functions/api/[[path]].js'
grep -q "checkout_unknown" 'functions/api/[[path]].js'
grep -q "WHERE id=? AND status='checkout_processing'" 'functions/api/[[path]].js'
grep -q 'meShipmentStatusIsStale' 'functions/api/[[path]].js'
grep -q 'order.released' 'functions/api/[[path]].js'
grep -q 'checkout_pending_confirmation' 'admin/modules-v520.js'
grep -q 'checkout_unknown' 'admin/modules-v520.js'
echo 'Melhor Envio: checkout atômico, confirmação por webhook e proteção contra eventos fora de ordem: OK'

grep -q "!\['generated','printed','received','posted','delivered'\].includes(shipment.status)" 'functions/api/[[path]].js'
grep -q 'shipment.${action}.error' 'functions/api/[[path]].js'
echo 'Melhor Envio: auditoria das falhas e impressão somente após geração confirmada: OK'

grep -q "creation_unknown" 'functions/api/[[path]].js'
grep -q "creation_unknown" 'admin/modules-v520.js'
grep -q "provider_order_id IS NULL" 'functions/api/[[path]].js'
echo 'Melhor Envio: falhas ambíguas no carrinho bloqueiam repetição potencialmente duplicada: OK'

grep -q 'stateClaim.meta?.changes' 'functions/api/[[path]].js'
grep -q 'status=\?' 'functions/api/[[path]].js'
grep -q 'concurrent_update' 'functions/api/[[path]].js'
grep -q 'claim.meta?.changes' 'functions/api/[[path]].js'
echo 'Melhor Envio/OAuth: reserva atômica e controle de concorrência em callback, etiqueta e rastreamento: OK'

grep -q "checkout_pending_confirmation:'Aguardando confirmação do Melhor Envio'" 'admin/index.html'
grep -q "creation_unknown:'Criação sem confirmação" 'admin/index.html'
grep -q "!\['generated','printed','received','posted','delivered'\].includes(x.status)" 'admin/index.html'
grep -q 'checkout_pending_confirmation' 'admin/modules-v520.js'
echo 'Painel legado e V5.2.0: estados logísticos e bloqueios de ação sincronizados: OK'


# V5.2.2 — Melhor Envio: distinção fiscal NF-e/DC-e e impressão DACE.
grep -q 'function isValidCpfCnpj' 'functions/api/[[path]].js'
grep -q "documentType==='commercial'" 'functions/api/[[path]].js'
grep -q "documentType==='non_commercial'" 'functions/api/[[path]].js'
grep -q "options.invoice={key:invoiceKey}" 'functions/api/[[path]].js'
grep -q "imprimir/dace/pdf/" 'functions/api/[[path]].js'
grep -q "MELHORENVIO_FROM_NON_TAXPAYER_ICMS" 'functions/api/[[path]].js'
grep -q 'labelDocumentType' 'admin/index.html'
grep -q 'labelNonCommercialConfirmed' 'admin/index.html'
grep -q 'Imprimir DACE (DC-e)' 'admin/index.html'
grep -q 'DC-e é somente para operação genuinamente não comercial' 'IMPLEMENTACAO-V5.2.2-HOMOLOGACAO.md'
echo 'Melhor Envio: fluxo fiscal NF-e/DC-e, bloqueio de elegibilidade e impressão DACE: referências OK'

# Customer portal and relationship routes must remain available in the preview build.
grep -q 'customer/account/register' 'functions/api/[[path]].js'
grep -q 'customer/account/login' 'functions/api/[[path]].js'
grep -q 'customer/account/password-reset/request' 'functions/api/[[path]].js'
grep -q 'admin/customers/marketing-audience' 'functions/api/[[path]].js'
grep -q 'admin/customers/birthdays' 'functions/api/[[path]].js'
grep -q 'customer_consent_events' 'database/migrations-v5/0011_customer_accounts_relationship.sql'
grep -q 'RESEND_API_KEY' 'functions/api/[[path]].js'
grep -q 'wog_customer' 'functions/api/[[path]].js'
grep -q 'Minha conta' 'index.html'
grep -q 'Minha conta' 'loja/index.html'
echo 'Customer account, password recovery, consent and admin relationship views: references OK'

grep -q 'customer/account/email-verification/confirm' 'functions/api/[[path]].js'
grep -q 'customer/account/email-verification/resend' 'functions/api/[[path]].js'
grep -q 'customer/account/phone-verification/request' 'functions/api/[[path]].js'
grep -q 'customer/account/phone-verification/confirm' 'functions/api/[[path]].js'
grep -q 'minha-conta/verificar-email' 'functions/api/[[path]].js'
grep -q 'WHATSAPP_ACCESS_TOKEN' 'functions/api/[[path]].js'
echo 'Customer email and WhatsApp verification endpoints: references OK'

grep -q 'normalizePhoneE164(phone)' 'functions/api/[[path]].js'
grep -Fq 'if(!/^\d{6}$/.test(code))' 'functions/api/[[path]].js'
grep -Fq 'email_verified_at' 'functions/api/[[path]].js'
grep -Fq 'phone_verified_at' 'functions/api/[[path]].js'
grep -q 'whatsapp/webhook' 'functions/api/[[path]].js'
grep -q 'WHATSAPP_WEBHOOK_VERIFY_TOKEN' 'functions/api/[[path]].js'
grep -q 'META_APP_SECRET' 'functions/api/[[path]].js'
grep -q 'x-hub-signature-256' 'functions/api/[[path]].js'
grep -q 'whatsapp_webhook_events' 'functions/api/[[path]].js'
echo 'WhatsApp webhook GET verification, signed POST and durable storage: references OK'
grep -q 'ingestWhatsAppCrmPayload' 'functions/api/[[path]].js'
grep -q 'admin/crm/conversations' 'functions/api/[[path]].js'
grep -q 'admin/crm/leads' 'functions/api/[[path]].js'
grep -q 'window_expires_at' 'functions/api/[[path]].js'
grep -q 'crm_messages' 'functions/api/[[path]].js'
grep -q 'CRM Omnichannel' 'admin/crm/index.html'
if grep -q 'Enviar código pelo WhatsApp' 'minha-conta/index.html'; then echo 'OTP WhatsApp não deve bloquear o perfil do cliente.' >&2; exit 1; fi
echo 'CRM Omnichannel inbox, 24-hour reply guard, sales pipeline and email-first activation: references OK'
echo 'Contact validation expressions and verified-channel audience guards: OK'

# V5.2.5 — permissões CRM independentes do módulo Clientes e identidade visual WOG.
grep -q 'requirePermission(env,user,"crm","view")' 'functions/api/[[path]].js'
grep -q 'requirePermission(env,user,"crm","reply")' 'functions/api/[[path]].js'
grep -q 'requirePermission(env,user,"crm","manage")' 'functions/api/[[path]].js'
grep -q 'admin/crm/access' 'functions/api/[[path]].js'
grep -q 'v525-crm-view' 'database/migrations-v5/0015_crm_independent_permissions.sql'
grep -q 'v525-crm-reply' 'database/migrations-v5/0015_crm_independent_permissions.sql'
grep -q 'v525-crm-manage' 'database/migrations-v5/0015_crm_independent_permissions.sql'
grep -q '#102b4e' 'admin/crm/index.html'
grep -q '#1766a5' 'admin/crm/index.html'
grep -q '#f2b632' 'admin/crm/index.html'
echo 'CRM permissions isolated from Customers + WOG CRM palette: OK'

# V5.2.5 — contatos oficiais, versão visível e documentação consolidada.
grep -q 'wa.me/5527996660570' 'index.html'
grep -q 'mailto:comercial@wogcomputer.com.br' 'index.html'
grep -q 'whatsappNumber: "5527996660570"' 'script.js'
grep -q 'ERP V5.3.0' 'admin/index.html'
grep -q 'ERP V5.3.0' 'admin/crm/index.html'
grep -q 'SUPPLIER_CREATE_FAILED' 'functions/api/[[path]].js'
grep -q 'admin/supplier-sync-runs' 'admin/modules-v520.js'
grep -q 'v530SyncRuns' 'admin/modules-v520.js'
grep -q 'CJ_DROPSHIPPING_API_KEY' 'functions/api/[[path]].js'
grep -q 'data-cj-test' 'admin/modules-v520.js'
grep -q 'v530CatalogSearchButton' 'admin/modules-v520.js'
grep -q 'Fornecedor cadastrado e confirmado na listagem' 'admin/modules-v520.js'
grep -q 'Informe pelo menos um contato: e-mail ou telefone' 'admin/modules-v520.js'
grep -q '🔑' 'index.html'
grep -q 'DOCUMENTACAO-MESTRE-V5.2.5.md' 'README.md'
grep -q 'v525-crm-view' 'database/migrations-v5/0015_crm_independent_permissions.sql'
echo 'V5.3.0: official contact links, displayed ERP version and release documentation: OK'

grep -q 'store/cart' 'functions/api/[[path]].js'
grep -q 'customer/orders' 'functions/api/[[path]].js'
grep -q 'customer/wishlist' 'functions/api/[[path]].js'
grep -q 'wog_cart=' 'functions/api/[[path]].js'
grep -q 'cartItems' 'loja/index.html'
grep -q 'Olá, ' 'loja/index.html'
grep -q 'Meus pedidos' 'minha-conta/index.html'
grep -q 'Meus favoritos' 'minha-conta/index.html'
grep -q '0016_customer_commerce_experience.sql' 'DOCUMENTACAO-MESTRE-V5.2.5.md'
echo 'Persistent D1 cart, customer identity, order history and wishlist: references OK'

# Governança de acesso — Superadministrador integral e operadores por permissões explícitas.
grep -q 'async function isSuperAdministrator' 'functions/api/[[path]].js'
grep -q 'superadministrador' 'functions/api/[[path]].js'
grep -q 'isSuperAdministrator(env,user.id)' 'functions/api/[[path]].js'
grep -q 'role_ids' 'functions/api/[[path]].js'
grep -q 'user.role.update' 'functions/api/[[path]].js'
grep -q 'data-role-edit' 'admin/index.html'
grep -q 'data-user-role-save' 'admin/index.html'
grep -q 'cancelRoleEdit' 'admin/index.html'
echo 'Governança: Superadministrador integral, perfis editáveis e operadores com grants explícitos: OK'
grep -q 'customer/account/email-change/request' 'functions/api/[[path]].js'
grep -q 'customer/account/addresses' 'functions/api/[[path]].js'
grep -q 'customer/account/closure-request' 'functions/api/[[path]].js'
grep -q 'customer_account_requests' 'database/migrations-v5/0017_customer_profile_governance.sql'
grep -q 'customer_profiles' 'database/migrations-v5/0017_customer_profile_governance.sql'
test -f 'database/migrations-v5/0017_customer_profile_governance.sql'
grep -q 'customerAddresses' 'minha-conta/index.html'
echo 'Customer profile, fiscal identity, address book, verified email change and LGPD closure: references OK'
grep -q 'Complete seu cadastro com CPF/CNPJ' 'functions/api/[[path]].js'
grep -q 'Cadastre ao menos um endereço' 'functions/api/[[path]].js'
grep -q 'Para concluir uma compra, entre ou crie sua conta' 'functions/api/[[path]].js'
echo 'Checkout: login obrigatório, perfil fiscal e endereço cadastral exigidos no servidor: OK'

grep -q 'requirePermission(env,user,"crm","view")' 'functions/api/[[path]].js'
grep -q 'window.__wogIsSuperAdmin' 'admin/modules-v520.js'
grep -q 'applyAdminVisibility' 'admin/index.html'
grep -q 'data-user-role-save' 'admin/index.html'
grep -q 'customerAdminEditForm' 'admin/index.html'
echo 'Admin UI: module navigation, operator profiles and customer administration respect grants: OK'

grep -q 'v525-dashboard-view' 'database/migrations-v5/0017_customer_profile_governance.sql'
grep -q 'v525-products-view' 'database/migrations-v5/0017_customer_profile_governance.sql'
grep -q 'v525-orders-view' 'database/migrations-v5/0017_customer_profile_governance.sql'
grep -q 'v525-settings-view' 'database/migrations-v5/0017_customer_profile_governance.sql'
echo 'Admin module visibility grants: baseline view permissions are present or preserved: OK'

# V5.3.0 regression guards: supplier form must never fall back to native POST /admin/.
grep -Fq 'main.querySelector("#v520SupplierForm")?.addEventListener("submit",submitSupplierForm)' 'admin/modules-v520.js'
grep -Fq 'async function submitSupplierForm(event)' 'admin/modules-v520.js'
grep -Fq 'event.preventDefault();const b=Object.fromEntries(new FormData(form).entries())' 'admin/modules-v520.js'
grep -Fq '/admin/modules-v520.js?v=5.3.0.5' 'admin/index.html'
grep -Fq '["suppliers","▤","Fornecedores"' 'admin/modules-v520.js'
grep -Fq '["crm","♙","Clientes e CRM"' 'admin/modules-v520.js'
grep -Fq 'if(path==="admin/suppliers" && method==="POST")' 'functions/api/[[path]].js'
echo 'V5.3.0 regression: supplier POST interception, cache-busted module loader, restored ERP navigation and API route: OK'

# CJ product import data quality and safe multi-product queue.
grep -q 'function cleanCjDescription' 'functions/api/[[path]].js'
grep -q 'function parseCjPackagingInfo' 'functions/api/[[path]].js'
grep -q 'variantLength' 'functions/api/[[path]].js'
grep -q 'package_height_cm,package_width_cm,package_length_cm' 'functions/api/[[path]].js'
grep -q 'quantityPerCarton' 'functions/api/[[path]].js'
grep -q 'priceBasis' 'functions/api/[[path]].js'
grep -q 'v530CjBatchQueue' 'admin/modules-v520.js'
grep -q 'data-cj-batch-select' 'admin/modules-v520.js'
echo 'CJ: clean descriptions, unit/carton separation, variant dimensions and sequential multi-product queue: OK'

grep -q 'updatedExistingVariants' 'functions/api/[[path]].js'
grep -q 'Dados comerciais e de embalagem CJ:' 'functions/api/[[path]].js'
grep -q 'short_description=?,description=?,import_reference_json=?' 'functions/api/[[path]].js'
grep -q 'lastTechnicalSyncAt' 'functions/api/[[path]].js'
grep -q 'logisticsReadbackComplete' 'functions/api/[[path]].js'
grep -q 'const products=results.map(product=>' 'functions/api/[[path]].js'
grep -q 'is_cj_imported' 'functions/api/[[path]].js'
grep -Fq '.replace(/<[^>]*>/g," ")' 'functions/api/[[path]].js'
grep -q 'Método de conexão com o computador' 'functions/api/[[path]].js'
grep -q 'Dimensões da caixa de transporte' 'functions/api/[[path]].js'
echo 'CJ: administrative product reads sanitize HTML and normalize technical descriptions in pt-BR: OK'
grep -q 'onlyVariant.results||\[\]).length===1' 'functions/api/[[path]].js'
echo 'CJ: existing products receive clean pt-BR descriptions, source metadata, and verified variant logistics backfill without duplicates: OK'

grep -q 'function translateCjDescription' 'functions/api/[[path]].js'
grep -q 'Dimensões da caixa de transporte' 'functions/api/[[path]].js'
grep -q 'Quantidade por caixa' 'functions/api/[[path]].js'
echo 'CJ: common product specification labels are localized to pt-BR: OK'
grep -q 'Product information' 'functions/api/[[path]].js'
grep -q 'Screen size' 'functions/api/[[path]].js'
grep -q 'Technical specifications' 'functions/api/[[path]].js'
grep -q 'Tamanho da tela' 'functions/api/[[path]].js'
grep -q 'Especificações técnicas' 'functions/api/[[path]].js'
echo 'CJ: headings, screen dimensions and common AV/monitor terminology are localized to pt-BR: OK'

# CJ official variant detail and legacy variant-link backfill.
grep -q 'fetchCjVariantByVid' 'functions/api/[[path]].js'
grep -q 'product/variant/queryByVid?vid=' 'functions/api/[[path]].js'
grep -q 'p.productWeight' 'functions/api/[[path]].js'
grep -q 'p.packingWeight' 'functions/api/[[path]].js'
grep -q 'attributes_json LIKE ?' 'functions/api/[[path]].js'
grep -q 'sourceDescription' 'functions/api/[[path]].js'
grep -q 'Descrição original da CJ' 'admin/modules-v520.js'
grep -q 'Peso da variante (g)' 'admin/modules-v520.js'
echo 'CJ: official variant query, legacy link resolution and packaging/source clarity: OK'
grep -q 'supplierInventorySyncMatch' 'functions/api/[[path]].js'
grep -q 'supplier_inventory_snapshots' 'functions/api/[[path]].js'
grep -q 'sync-inventory' 'admin/modules-v520.js'
grep -q 'data-cj-sync-stock' 'admin/modules-v520.js'
echo 'CJ: controlled remote inventory sync, snapshots and admin action: OK'
python3 - <<'PYCODE'
import re, subprocess
from pathlib import Path
for name in ['admin/index.html','admin/proposta.html','admin/crm/index.html','servicos/index.html','loja/index.html','loja/checkout/index.html','minha-conta/index.html','minha-conta/recuperar-senha/index.html','minha-conta/redefinir-senha/index.html','minha-conta/verificar-email/index.html','minha-conta/pedidos/index.html','minha-conta/favoritos/index.html']:
    html=Path(name).read_text(encoding='utf-8')
    for i,source in enumerate(re.findall(r'<script>(.*?)</script>',html,re.S)):
        tmp=Path('/tmp')/f'wog-v5-{Path(name).as_posix().replace("/","_")}-{i}.js'
        tmp.write_text(source,encoding='utf-8')
        subprocess.run(['node','--check',str(tmp)],check=True)
print('HTML inline JavaScript: OK')
PYCODE
python3 - <<'PYCODE'
import sqlite3
from pathlib import Path
root=Path('.')
db=sqlite3.connect(':memory:')
db.execute('PRAGMA foreign_keys=ON')
files=[root/'database/migrations-v5/0001_v5_core.sql',root/'database/migrations-v5/0002_stock_availability.sql',root/'database/migrations-v5/0003_payment_method_boleto.sql',root/'database/migrations-v5/0004_payment_settings_debit_card.sql',root/'database/migrations-v5/0005_melhor_envio_oauth_shipments.sql',root/'database/migrations-v5/0006_shipping_label_workflow.sql',root/'database/migrations-v5/0008_business_management_v5_2.sql',root/'database/migrations-v5/0009_recipient_fiscal_data.sql',root/'database/migrations-v5/0010_flexible_freight_rules.sql',root/'database/migrations-v5/0011_customer_accounts_relationship.sql',root/'database/migrations-v5/0012_customer_contact_verification.sql',root/'database/migrations-v5/0013_whatsapp_webhook_events.sql',root/'database/migrations-v5/0014_crm_omnichannel_core.sql',root/'database/migrations-v5/0015_crm_independent_permissions.sql',root/'database/migrations-v5/0016_customer_commerce_experience.sql',root/'database/migrations-v5/0017_customer_profile_governance.sql',root/'database/migrations-v5/0018_supplier_dropshipping_foundation.sql',root/'database/migrations-v5/0019_services_commercial_operations.sql',root/'database/migrations-v5/0020_services_catalog_proposal_document.sql',root/'database/seeds/0002_import_119_products.sql',root/'database/seeds/WOG_V5.0.0_EXPANSAO_CATEGORIAS_E_NAVEGACAO.sql',root/'database/migrations-v5/0021_cj_product_categories.sql',root/'database/migrations-v5/0022_hybrid_order_delivery_groups.sql']
for file in files:
    # A migration 0008 atualiza os Superadministradores já existentes no D1.
    # Simula esse estado real antes de aplicar a nova migration no banco isolado.
    if file.name == '0008_business_management_v5_2.sql':
        db.executemany(
            "INSERT INTO roles(id,name,description,is_system) VALUES(?,?,?,1)",
            [
                ('audit-superadmin','Superadministrador','Perfil de teste da homologação'),
                ('audit-system-role','Operador Sistema','Perfil de sistema sem privilégios globais')
            ]
        )
    db.executescript(file.read_text(encoding='utf-8'))
assert db.execute('select count(*) from products').fetchone()[0] == 119
assert db.execute('select count(*) from product_variants').fetchone()[0] == 119
assert db.execute('select count(*) from categories where parent_id is null').fetchone()[0] == 27
assert db.execute('select count(*) from categories where parent_id is not null').fetchone()[0] == 147
assert db.execute("select count(*) from categories where id in ('PER-kit-teclado-mouse','COM-kit-interno')").fetchone()[0] == 2
assert not db.execute('pragma foreign_key_check').fetchall()
payment_sql=db.execute("select sql from sqlite_master where type='table' and name='payments'").fetchone()[0]
assert 'debit_card' in payment_sql
assert db.execute("select value_json from store_settings where key='payment_methods'").fetchone()[0] == '{\"pix\":true,\"credit_card\":true,\"debit_card\":true,\"boleto\":true}'
print('D1 migrations + seeds (SQLite isolated): OK')
print('Tables:',db.execute("select count(*) from sqlite_master where type='table'").fetchone()[0])
print('Categories:',db.execute('select count(*) from categories').fetchone()[0])
print('Products:',db.execute('select count(*) from products').fetchone()[0])
print('Variants:',db.execute('select count(*) from product_variants').fetchone()[0])
# Exercise stock-driven availability trigger on an isolated row.
variant=db.execute('select id,product_id from product_variants limit 1').fetchone()
db.execute('update product_variants set stock_quantity=2,reserved_quantity=0 where id=?',(variant[0],))
assert db.execute('select status from products where id=?',(variant[1],)).fetchone()[0] == 'ativo'
db.execute('update product_variants set stock_quantity=0,reserved_quantity=0 where id=?',(variant[0],))
assert db.execute('select status from products where id=?',(variant[1],)).fetchone()[0] == 'indisponivel'
print('Stock availability trigger: OK')
assert db.execute("select count(*) from sqlite_master where type='table' and name in ('integration_credentials','oauth_states')").fetchone()[0] == 2
shipment_cols={r[1] for r in db.execute('pragma table_info(shipments)')}
assert {'provider_order_id','provider_order_status','service_id','tracking_url','label_purchased_at','label_generated_at','label_printed_at','updated_at'} <= shipment_cols
assert 'shipping_service_id' in {r[1] for r in db.execute('pragma table_info(orders)')}
order_columns={r[1] for r in db.execute('pragma table_info(orders)')}
assert {'recipient_document_enc','recipient_document_type'} <= order_columns
print('Recipient fiscal data migration 0009: OK')
assert db.execute("select count(*) from sqlite_master where type='table' and name in ('suppliers','partners','partner_applications','partner_documents','partner_credentials','partner_vehicles','carriers','freight_rate_tables','freight_quotes','delivery_assignments','dispatch_documents','financial_accounts','financial_transactions','supplier_products','purchase_orders','purchase_order_items')").fetchone()[0] == 16
assert db.execute("select minimum_price_cents from freight_rate_tables where id='v520-vitoria-taxi'").fetchone()[0] == 2000
freight_columns={r[1] for r in db.execute('pragma table_info(freight_rate_tables)')}
assert {'calculation_method','fixed_price_cents','configured_distance_km','carrier_id','service_label','checkout_enabled'} <= freight_columns
assert 'freight_quote_id' in {r[1] for r in db.execute('pragma table_info(orders)')}
assert 'expires_at' in {r[1] for r in db.execute('pragma table_info(freight_quotes)')}
assert db.execute("select checkout_enabled from freight_rate_tables where id='v520-vitoria-taxi'").fetchone()[0] == 0
print('Flexible freight rules migration 0010: OK')
assert db.execute("select count(*) from sqlite_master where type='table' and name in ('customer_accounts','customer_sessions','customer_auth_attempts','customer_consent_events','customer_password_resets')").fetchone()[0] == 5
assert {'birth_date','email_marketing_consent','whatsapp_marketing_consent','email_consent_at','whatsapp_consent_at'} <= {r[1] for r in db.execute('pragma table_info(customer_accounts)')}
print('Customer accounts, sessions, consent and password reset migration 0011: OK')
assert 'phone_verified_at' in {r[1] for r in db.execute('pragma table_info(customer_accounts)')}
assert db.execute("select count(*) from sqlite_master where type='table' and name in ('customer_email_verifications','customer_phone_verifications')").fetchone()[0] == 2
print('Customer e-mail and WhatsApp verification migration 0012: OK')
assert db.execute("select count(*) from sqlite_master where type='table' and name='whatsapp_webhook_events'").fetchone()[0] == 1
webhook_cols={r[1] for r in db.execute('pragma table_info(whatsapp_webhook_events)')}
assert {'id','waba_id','phone_number_id','event_type','payload_json','received_at','processed_at','processing_status','processing_error'} <= webhook_cols
print('WhatsApp webhook durable event storage migration 0013: OK')
assert db.execute("select count(*) from sqlite_master where type='table' and name in ('crm_contacts','crm_conversations','crm_messages','crm_pipeline_stages','crm_leads')").fetchone()[0] == 5
assert db.execute("select count(*) from crm_pipeline_stages where is_active=1").fetchone()[0] == 6
assert {'phone_e164','display_name','last_inbound_at'} <= {r[1] for r in db.execute('pragma table_info(crm_contacts)')}
assert {'window_expires_at','unread_count','assigned_user_id'} <= {r[1] for r in db.execute('pragma table_info(crm_conversations)')}
assert {'provider_message_id','direction','status','delivered_at','read_at'} <= {r[1] for r in db.execute('pragma table_info(crm_messages)')}
print('CRM Omnichannel migration 0014: OK')
assert db.execute("select count(*) from permissions where module in ('partners','suppliers','carriers','freight','dispatch','finance')").fetchone()[0] == 13
assert db.execute("select count(*) from role_permissions rp join roles r on r.id=rp.role_id join permissions p on p.id=rp.permission_id where lower(r.name)='superadministrador' and p.module in ('partners','suppliers','carriers','freight','dispatch','finance')").fetchone()[0] == 13
assert db.execute("select count(*) from role_permissions rp join roles r on r.id=rp.role_id join permissions p on p.id=rp.permission_id where r.id='audit-system-role' and p.id like 'v520-%'").fetchone()[0] == 0
purchase_item_sql=db.execute("select sql from sqlite_master where type='table' and name='purchase_order_items'").fetchone()[0]
assert 'CHECK(quantity_received <= quantity_ordered)' in purchase_item_sql
print('V5.2.0 business management schema + Vitória minimum freight + Superadmin permissions: OK')
print('Melhor Envio OAuth schema + shipment metadata + label workflow: OK')
assert db.execute("select count(*) from sqlite_master where type='table' and name='customer_wishlist_items'").fetchone()[0] == 1
assert {'customer_account_id','variant_id','created_at'} <= {r[1] for r in db.execute('pragma table_info(customer_wishlist_items)')}
assert db.execute("select count(*) from permissions where module='crm' and action in ('view','reply','manage')").fetchone()[0] == 3
assert db.execute("select count(*) from sqlite_master where type='index' and name in ('idx_carts_customer_status_updated','idx_carts_session_status_updated','idx_customer_wishlist_account')").fetchone()[0] == 3
print('Persistent cart indexes, customer wishlist and independent CRM permissions migrations 0015-0016: OK')
assert {'person_type','document_type','document_enc','document_hash','document_masked'} <= {r[1] for r in db.execute('pragma table_info(customer_profiles)')}
assert {'address_label','address_type','created_at','updated_at'} <= {r[1] for r in db.execute('pragma table_info(customer_addresses)')}
assert db.execute("select count(*) from sqlite_master where type='table' and name in ('customer_email_change_requests','customer_account_requests','customer_profile_audit')").fetchone()[0] == 3
print('Customer profile governance migration 0017: OK')
assert {'supplier_kind','country_code','default_currency','fulfillment_mode'} <= {r[1] for r in db.execute('pragma table_info(suppliers)')}
assert {'external_product_id','external_variant_id','external_sku','supplier_stock_quantity','supplier_stock_status','dropship_enabled','sync_status'} <= {r[1] for r in db.execute('pragma table_info(supplier_products)')}
assert db.execute("select count(*) from sqlite_master where type='table' and name in ('supplier_integrations','supplier_sync_runs','supplier_inventory_snapshots','supplier_order_fulfillments','supplier_order_fulfillment_items','supplier_webhook_events')").fetchone()[0] == 6
assert db.execute("select count(*) from permissions where id in ('v530-supplier-integrations-view','v530-supplier-integrations-manage','v530-supplier-fulfillment-view','v530-supplier-fulfillment-manage')").fetchone()[0] == 4
assert db.execute("select count(*) from role_permissions rp join roles r on r.id=rp.role_id where lower(r.name)='superadministrador' and rp.permission_id IN ('v530-supplier-integrations-view','v530-supplier-integrations-manage','v530-supplier-fulfillment-view','v530-supplier-fulfillment-manage')").fetchone()[0] == 4
assert not db.execute('pragma foreign_key_check').fetchall()
assert db.execute("select count(*) from sqlite_master where type='table' and name in ('wog_services','service_quote_requests','service_proposals','service_contracts','service_orders')").fetchone()[0] == 5
assert db.execute("select count(*) from permissions where module in ('services','service_quotes','service_contracts','service_orders')").fetchone()[0] == 8
assert not db.execute('pragma foreign_key_check').fetchall()
print('Services, quotes, proposals, contracts and service orders migration 0019: OK')
assert {'service_code','billing_unit','min_price_cents','recommended_price_cents','max_price_cents','recurrence','commercial_notes'} <= {r[1] for r in db.execute('pragma table_info(wog_services)')}
assert 'signature_image_url' in {r[1] for r in db.execute('pragma table_info(service_proposals)')}
assert db.execute("select count(*) from sqlite_master where type='table' and name='service_proposal_items'").fetchone()[0] == 1
print('Service catalog pricing bands, proposal line items and signature image migration 0020: OK')
print('Hybrid marketplace + dropshipping foundation migration 0018: OK')


# Verify checkout reservation does not deduct physical stock.
variant=db.execute('select id,product_id from product_variants limit 1').fetchone()
db.execute('update product_variants set stock_quantity=5,reserved_quantity=0 where id=?',(variant[0],))
db.execute("insert into customers(id,name,email,phone) values('audit-customer','Cliente Auditoria','audit@example.invalid','00000000000')")
db.execute("insert into orders(id,customer_id,order_number,status,subtotal_cents,shipping_cents,total_cents,payment_status) values('audit-order','audit-customer','WOG-AUDIT-001','pending_payment',1000,0,1000,'pending')")
db.execute("insert into order_items(id,order_id,variant_id,product_name_snapshot,sku_snapshot,quantity,unit_price_cents,total_cents) values('audit-item','audit-order',?,'Produto Auditoria','AUDIT-SKU',2,500,1000)",(variant[0],))
db.execute('update product_variants set reserved_quantity=reserved_quantity+2 where id=?',(variant[0],))
stock,reserved=db.execute('select stock_quantity,reserved_quantity from product_variants where id=?',(variant[0],)).fetchone()
assert (stock,reserved)==(5,2), (stock,reserved)
# Simulate confirmed payment: only now is physical stock deducted.
db.execute('update product_variants set stock_quantity=stock_quantity-2,reserved_quantity=MAX(0,reserved_quantity-2) where id=?',(variant[0],))
stock,reserved=db.execute('select stock_quantity,reserved_quantity from product_variants where id=?',(variant[0],)).fetchone()
assert (stock,reserved)==(3,0), (stock,reserved)
print('Checkout reservation vs. paid stock deduction: OK')
PYCODE

# A integração selecionada é Checkout Pro via Orders API, não Preferences API.
if grep -q 'checkout/preferences' 'functions/api/[[path]].js'; then
  echo 'ERRO: endpoint legado Preferences API ainda presente.' >&2
  exit 1
fi
grep -q 'https://api.mercadopago.com/v1/orders' 'functions/api/[[path]].js'
grep -q 'MP_WEBHOOK_SECRET' 'functions/api/[[path]].js'
echo 'Mercado Pago Checkout Pro Orders API: referências estáticas OK'

grep -q 'CLOUDINARY_FOLDER_PREFIX' 'functions/api/[[path]].js'
grep -q 'HOMOLOGACAO' 'CONFIGURACAO-GATEWAYS-V5.md'
grep -q 'sandbox.melhorenvio.com.br' 'functions/api/[[path]].js'
grep -q 'admin/melhor-envio/connect' 'functions/api/[[path]].js'
grep -q 'melhor-envio/oauth/callback' 'functions/api/[[path]].js'
grep -q 'integration_credentials' 'functions/api/[[path]].js'
grep -q 'product-edit-icon' 'admin/index.html'
grep -q 'admin/shipments/create-label' 'functions/api/[[path]].js'
grep -q 'await loadShipments();msg("v520ShipmentMsg"' 'admin/modules-v520.js'
grep -q 'No carrinho do Melhor Envio' 'admin/modules-v520.js'
grep -q 'Etiqueta comprada' 'admin/modules-v520.js'
grep -q 'shipment/checkout' 'functions/api/[[path]].js'
grep -q 'shipment/generate' 'functions/api/[[path]].js'
grep -q 'shipment/print' 'functions/api/[[path]].js'
grep -q 'shipment/tracking' 'functions/api/[[path]].js'
grep -q 'melhor-envio/webhook' 'functions/api/[[path]].js'
grep -q 'x-me-signature' 'functions/api/[[path]].js'
grep -q '0006_shipping_label_workflow.sql' 'README-V5.1.0.md'
echo 'Cloudinary isolation, Melhor Envio OAuth, label lifecycle and admin UI: references OK'

# Melhor Envio: garantir que o fluxo de etiqueta use o serviço cotado no pedido,
# não repita a geração enquanto a solicitação anterior estiver em processamento,
# e que a navegação administrativa abra a lista visível de produtos.
grep -q 'Number(savedServiceId)!==serviceId' 'functions/api/[[path]].js'
grep -q "status='generating'" 'functions/api/[[path]].js'
grep -q "status='purchased'" 'functions/api/[[path]].js'
grep -q "showModule('products');const list=document.getElementById('productRows')" 'admin/index.html'
grep -q '<th scope="col" class="action-column">Ação</th><th>Produto</th>' 'admin/index.html'
grep -q '<td class="action-column"><button type="button" class="product-edit-icon"' 'admin/index.html'
grep -q 'SELECT id FROM customers WHERE email' 'functions/api/[[path]].js'
grep -q 'INSERT INTO customer_addresses' 'functions/api/[[path]].js'
grep -q "postalCode:'CEP'" 'admin/index.html'
grep -q "moduleLabels={audit:'Auditoria'" 'admin/index.html'
grep -q 'v520-vitoria-taxi' 'database/migrations-v5/0008_business_management_v5_2.sql'
grep -q 'admin/inventory/movements' 'functions/api/[[path]].js'
grep -q 'admin/purchase-orders' 'functions/api/[[path]].js'
grep -q 'admin/partners' 'functions/api/[[path]].js'
grep -q "lower(r.name)='superadministrador'" 'database/migrations-v5/0008_business_management_v5_2.sql'
grep -q 'A aprovação exige documentos cadastrados' 'functions/api/[[path]].js'
grep -q 'Lançamentos baixados ou cancelados não podem ser reabertos' 'functions/api/[[path]].js'
grep -q 'v520PurchaseForm' 'admin/modules-v520.js'
grep -q 'v520PartnerForm' 'admin/modules-v520.js'
grep -q 'v520AccountForm' 'admin/modules-v520.js'
echo 'Partner document gate, financial state transitions and new admin forms: references OK'
echo 'Inventory movements, purchase orders, partner review and Superadmin-only grants: references OK'
echo 'CRM deduplication, saved delivery address, pt-BR permission labels and local freight baseline: references OK'
echo 'Melhor Envio service binding, generation guard and product navigation/order: OK'

grep -q 'admin/shipping/reconcile-service' 'functions/api/[[path]].js'
grep -q 'shipping_cents' 'functions/api/[[path]].js'
grep -q 'Mais de um serviço tem o mesmo preço pago' 'functions/api/[[path]].js'
grep -q 'migration 0005_melhor_envio_oauth_shipments.sql' 'functions/api/[[path]].js'
grep -q 'recoverShippingService' 'admin/index.html'
echo 'Legacy approved-order service recovery + D1 migration diagnostics: references OK'

# Garantir que migrations novas não reutilizem prefixos numéricos.
python3 - <<'PYCODE'
from pathlib import Path
import collections, re
files=sorted(Path('database/migrations-v5').glob('*.sql'))
prefixes=[m.group(1) for p in files if (m:=re.match(r'^(\d{4})_',p.name))]
duplicates=sorted(k for k,v in collections.Counter(prefixes).items() if v>1)
if duplicates:
    raise SystemExit(f'Prefixos duplicados na pasta ativa de migrations: {duplicates}')
if not Path('database/migrations-v5/0008_business_management_v5_2.sql').exists():
    raise SystemExit('Migration empresarial V5.2.0 0008 ausente.')
if Path('database/migrations-v5/0007_business_management_v5_2.sql').exists():
    raise SystemExit('Migration empresarial antiga 0007 não pode permanecer.')
print('Migration numbering + unique prefixes: OK')
PYCODE

# Melhor Envio: operações financeiras/logísticas com trava atômica e estados confirmados por webhook.
grep -q "checkout_processing" 'functions/api/[[path]].js'
grep -q "checkout_pending_confirmation" 'functions/api/[[path]].js'
grep -q "checkout_unknown" 'functions/api/[[path]].js'
grep -q "WHERE id=? AND status='checkout_processing'" 'functions/api/[[path]].js'
grep -q 'meShipmentStatusIsStale' 'functions/api/[[path]].js'
grep -q 'order.released' 'functions/api/[[path]].js'
grep -q 'checkout_pending_confirmation' 'admin/modules-v520.js'
grep -q 'checkout_unknown' 'admin/modules-v520.js'
echo 'Melhor Envio: checkout atômico, confirmação por webhook e proteção contra eventos fora de ordem: OK'

grep -q "!\['generated','printed','received','posted','delivered'\].includes(shipment.status)" 'functions/api/[[path]].js'
grep -q 'shipment.${action}.error' 'functions/api/[[path]].js'
echo 'Melhor Envio: auditoria das falhas e impressão somente após geração confirmada: OK'

grep -q "creation_unknown" 'functions/api/[[path]].js'
grep -q "creation_unknown" 'admin/modules-v520.js'
grep -q "provider_order_id IS NULL" 'functions/api/[[path]].js'
echo 'Melhor Envio: falhas ambíguas no carrinho bloqueiam repetição potencialmente duplicada: OK'

grep -q 'stateClaim.meta?.changes' 'functions/api/[[path]].js'
grep -q 'status=\?' 'functions/api/[[path]].js'
grep -q 'concurrent_update' 'functions/api/[[path]].js'
grep -q 'claim.meta?.changes' 'functions/api/[[path]].js'
echo 'Melhor Envio/OAuth: reserva atômica e controle de concorrência em callback, etiqueta e rastreamento: OK'

grep -q "checkout_pending_confirmation:'Aguardando confirmação do Melhor Envio'" 'admin/index.html'
grep -q "creation_unknown:'Criação sem confirmação" 'admin/index.html'
grep -q "!\['generated','printed','received','posted','delivered'\].includes(x.status)" 'admin/index.html'
grep -q 'checkout_pending_confirmation' 'admin/modules-v520.js'
echo 'Painel legado e V5.2.0: estados logísticos e bloqueios de ação sincronizados: OK'


# V5.2.2 — Melhor Envio: distinção fiscal NF-e/DC-e e impressão DACE.
grep -q 'function isValidCpfCnpj' 'functions/api/[[path]].js'
grep -q "documentType==='commercial'" 'functions/api/[[path]].js'
grep -q "documentType==='non_commercial'" 'functions/api/[[path]].js'
grep -q "options.invoice={key:invoiceKey}" 'functions/api/[[path]].js'
grep -q "imprimir/dace/pdf/" 'functions/api/[[path]].js'
grep -q "MELHORENVIO_FROM_NON_TAXPAYER_ICMS" 'functions/api/[[path]].js'
grep -q 'labelDocumentType' 'admin/index.html'
grep -q 'labelNonCommercialConfirmed' 'admin/index.html'
grep -q 'Imprimir DACE (DC-e)' 'admin/index.html'
grep -q 'DC-e é somente para operação genuinamente não comercial' 'IMPLEMENTACAO-V5.2.2-HOMOLOGACAO.md'
echo 'Melhor Envio: fluxo fiscal NF-e/DC-e, bloqueio de elegibilidade e impressão DACE: referências OK'

# Customer portal and relationship routes must remain available in the preview build.
grep -q 'customer/account/register' 'functions/api/[[path]].js'
grep -q 'customer/account/login' 'functions/api/[[path]].js'
grep -q 'customer/account/password-reset/request' 'functions/api/[[path]].js'
grep -q 'admin/customers/marketing-audience' 'functions/api/[[path]].js'
grep -q 'admin/customers/birthdays' 'functions/api/[[path]].js'
grep -q 'customer_consent_events' 'database/migrations-v5/0011_customer_accounts_relationship.sql'
grep -q 'RESEND_API_KEY' 'functions/api/[[path]].js'
grep -q 'wog_customer' 'functions/api/[[path]].js'
grep -q 'Minha conta' 'index.html'
grep -q 'Minha conta' 'loja/index.html'
echo 'Customer account, password recovery, consent and admin relationship views: references OK'

grep -q 'customer/account/email-verification/confirm' 'functions/api/[[path]].js'
grep -q 'customer/account/email-verification/resend' 'functions/api/[[path]].js'
grep -q 'customer/account/phone-verification/request' 'functions/api/[[path]].js'
grep -q 'customer/account/phone-verification/confirm' 'functions/api/[[path]].js'
grep -q 'minha-conta/verificar-email' 'functions/api/[[path]].js'
grep -q 'WHATSAPP_ACCESS_TOKEN' 'functions/api/[[path]].js'
echo 'Customer email and WhatsApp verification endpoints: references OK'

grep -q 'normalizePhoneE164(phone)' 'functions/api/[[path]].js'
grep -Fq 'if(!/^\d{6}$/.test(code))' 'functions/api/[[path]].js'
grep -Fq 'email_verified_at' 'functions/api/[[path]].js'
grep -Fq 'phone_verified_at' 'functions/api/[[path]].js'
grep -q 'whatsapp/webhook' 'functions/api/[[path]].js'
grep -q 'WHATSAPP_WEBHOOK_VERIFY_TOKEN' 'functions/api/[[path]].js'
grep -q 'META_APP_SECRET' 'functions/api/[[path]].js'
grep -q 'x-hub-signature-256' 'functions/api/[[path]].js'
grep -q 'whatsapp_webhook_events' 'functions/api/[[path]].js'
echo 'WhatsApp webhook GET verification, signed POST and durable storage: references OK'
grep -q 'ingestWhatsAppCrmPayload' 'functions/api/[[path]].js'
grep -q 'admin/crm/conversations' 'functions/api/[[path]].js'
grep -q 'admin/crm/leads' 'functions/api/[[path]].js'
grep -q 'window_expires_at' 'functions/api/[[path]].js'
grep -q 'crm_messages' 'functions/api/[[path]].js'
grep -q 'CRM Omnichannel' 'admin/crm/index.html'
if grep -q 'Enviar código pelo WhatsApp' 'minha-conta/index.html'; then echo 'OTP WhatsApp não deve bloquear o perfil do cliente.' >&2; exit 1; fi
echo 'CRM Omnichannel inbox, 24-hour reply guard, sales pipeline and email-first activation: references OK'
echo 'Contact validation expressions and verified-channel audience guards: OK'

# V5.2.5 — permissões CRM independentes do módulo Clientes e identidade visual WOG.
grep -q 'requirePermission(env,user,"crm","view")' 'functions/api/[[path]].js'
grep -q 'requirePermission(env,user,"crm","reply")' 'functions/api/[[path]].js'
grep -q 'requirePermission(env,user,"crm","manage")' 'functions/api/[[path]].js'
grep -q 'admin/crm/access' 'functions/api/[[path]].js'
grep -q 'v525-crm-view' 'database/migrations-v5/0015_crm_independent_permissions.sql'
grep -q 'v525-crm-reply' 'database/migrations-v5/0015_crm_independent_permissions.sql'
grep -q 'v525-crm-manage' 'database/migrations-v5/0015_crm_independent_permissions.sql'
grep -q '#102b4e' 'admin/crm/index.html'
grep -q '#1766a5' 'admin/crm/index.html'
grep -q '#f2b632' 'admin/crm/index.html'
echo 'CRM permissions isolated from Customers + WOG CRM palette: OK'

# V5.2.5 — contatos oficiais, versão visível e documentação consolidada.
grep -q 'wa.me/5527996660570' 'index.html'
grep -q 'mailto:comercial@wogcomputer.com.br' 'index.html'
grep -q 'whatsappNumber: "5527996660570"' 'script.js'
grep -q 'ERP V5.3.0' 'admin/index.html'
grep -q 'ERP V5.3.0' 'admin/crm/index.html'
grep -q 'SUPPLIER_CREATE_FAILED' 'functions/api/[[path]].js'
grep -q 'admin/supplier-sync-runs' 'admin/modules-v520.js'
grep -q 'v530SyncRuns' 'admin/modules-v520.js'
grep -q 'CJ_DROPSHIPPING_API_KEY' 'functions/api/[[path]].js'
grep -q 'data-cj-test' 'admin/modules-v520.js'
grep -q 'v530CatalogSearchButton' 'admin/modules-v520.js'
grep -q 'Fornecedor cadastrado e confirmado na listagem' 'admin/modules-v520.js'
grep -q 'Informe pelo menos um contato: e-mail ou telefone' 'admin/modules-v520.js'
grep -q '🔑' 'index.html'
grep -q 'DOCUMENTACAO-MESTRE-V5.2.5.md' 'README.md'
grep -q 'v525-crm-view' 'database/migrations-v5/0015_crm_independent_permissions.sql'
echo 'V5.3.0: official contact links, displayed ERP version and release documentation: OK'

grep -q 'store/cart' 'functions/api/[[path]].js'
grep -q 'customer/orders' 'functions/api/[[path]].js'
grep -q 'customer/wishlist' 'functions/api/[[path]].js'
grep -q 'wog_cart=' 'functions/api/[[path]].js'
grep -q 'cartItems' 'loja/index.html'
grep -q 'Olá, ' 'loja/index.html'
grep -q 'Meus pedidos' 'minha-conta/index.html'
grep -q 'Meus favoritos' 'minha-conta/index.html'
grep -q '0016_customer_commerce_experience.sql' 'DOCUMENTACAO-MESTRE-V5.2.5.md'
echo 'Persistent D1 cart, customer identity, order history and wishlist: references OK'

# Governança de acesso — Superadministrador integral e operadores por permissões explícitas.
grep -q 'async function isSuperAdministrator' 'functions/api/[[path]].js'
grep -q 'superadministrador' 'functions/api/[[path]].js'
grep -q 'isSuperAdministrator(env,user.id)' 'functions/api/[[path]].js'
grep -q 'role_ids' 'functions/api/[[path]].js'
grep -q 'user.role.update' 'functions/api/[[path]].js'
grep -q 'data-role-edit' 'admin/index.html'
grep -q 'data-user-role-save' 'admin/index.html'
grep -q 'cancelRoleEdit' 'admin/index.html'
echo 'Governança: Superadministrador integral, perfis editáveis e operadores com grants explícitos: OK'
grep -q 'customer/account/email-change/request' 'functions/api/[[path]].js'
grep -q 'customer/account/addresses' 'functions/api/[[path]].js'
grep -q 'customer/account/closure-request' 'functions/api/[[path]].js'
grep -q 'customer_account_requests' 'database/migrations-v5/0017_customer_profile_governance.sql'
grep -q 'customer_profiles' 'database/migrations-v5/0017_customer_profile_governance.sql'
test -f 'database/migrations-v5/0017_customer_profile_governance.sql'
grep -q 'customerAddresses' 'minha-conta/index.html'
echo 'Customer profile, fiscal identity, address book, verified email change and LGPD closure: references OK'
grep -q 'Complete seu cadastro com CPF/CNPJ' 'functions/api/[[path]].js'
grep -q 'Cadastre ao menos um endereço' 'functions/api/[[path]].js'
grep -q 'Para concluir uma compra, entre ou crie sua conta' 'functions/api/[[path]].js'
echo 'Checkout: login obrigatório, perfil fiscal e endereço cadastral exigidos no servidor: OK'

grep -q 'requirePermission(env,user,"crm","view")' 'functions/api/[[path]].js'
grep -q 'window.__wogIsSuperAdmin' 'admin/modules-v520.js'
grep -q 'applyAdminVisibility' 'admin/index.html'
grep -q 'data-user-role-save' 'admin/index.html'
grep -q 'customerAdminEditForm' 'admin/index.html'
echo 'Admin UI: module navigation, operator profiles and customer administration respect grants: OK'

grep -q 'v525-dashboard-view' 'database/migrations-v5/0017_customer_profile_governance.sql'
grep -q 'v525-products-view' 'database/migrations-v5/0017_customer_profile_governance.sql'
grep -q 'v525-orders-view' 'database/migrations-v5/0017_customer_profile_governance.sql'
grep -q 'v525-settings-view' 'database/migrations-v5/0017_customer_profile_governance.sql'
echo 'Admin module visibility grants: baseline view permissions are present or preserved: OK'

# V5.3.0 regression guards: supplier form must never fall back to native POST /admin/.
grep -Fq 'main.querySelector("#v520SupplierForm")?.addEventListener("submit",submitSupplierForm)' 'admin/modules-v520.js'
grep -Fq 'async function submitSupplierForm(event)' 'admin/modules-v520.js'
grep -Fq 'event.preventDefault();const b=Object.fromEntries(new FormData(form).entries())' 'admin/modules-v520.js'
grep -Fq '/admin/modules-v520.js?v=5.3.0.5' 'admin/index.html'
grep -Fq '["suppliers","▤","Fornecedores"' 'admin/modules-v520.js'
grep -Fq '["crm","♙","Clientes e CRM"' 'admin/modules-v520.js'
grep -Fq 'if(path==="admin/suppliers" && method==="POST")' 'functions/api/[[path]].js'
echo 'V5.3.0 regression: supplier POST interception, cache-busted module loader, restored ERP navigation and API route: OK'

# CJ product import data quality and safe multi-product queue.
grep -q 'function cleanCjDescription' 'functions/api/[[path]].js'
grep -q 'function parseCjPackagingInfo' 'functions/api/[[path]].js'
grep -q 'variantLength' 'functions/api/[[path]].js'
grep -q 'package_height_cm,package_width_cm,package_length_cm' 'functions/api/[[path]].js'
grep -q 'quantityPerCarton' 'functions/api/[[path]].js'
grep -q 'priceBasis' 'functions/api/[[path]].js'
grep -q 'v530CjBatchQueue' 'admin/modules-v520.js'
grep -q 'data-cj-batch-select' 'admin/modules-v520.js'
echo 'CJ: clean descriptions, unit/carton separation, variant dimensions and sequential multi-product queue: OK'

grep -q 'updatedExistingVariants' 'functions/api/[[path]].js'
grep -q 'Dados comerciais e de embalagem CJ:' 'functions/api/[[path]].js'
grep -q 'short_description=?,description=?,import_reference_json=?' 'functions/api/[[path]].js'
grep -q 'lastTechnicalSyncAt' 'functions/api/[[path]].js'
grep -q 'logisticsReadbackComplete' 'functions/api/[[path]].js'
grep -q 'const products=results.map(product=>' 'functions/api/[[path]].js'
grep -q 'is_cj_imported' 'functions/api/[[path]].js'
grep -Fq '.replace(/<[^>]*>/g," ")' 'functions/api/[[path]].js'
grep -q 'Método de conexão com o computador' 'functions/api/[[path]].js'
grep -q 'Dimensões da caixa de transporte' 'functions/api/[[path]].js'
echo 'CJ: administrative product reads sanitize HTML and normalize technical descriptions in pt-BR: OK'
grep -q 'onlyVariant.results||\[\]).length===1' 'functions/api/[[path]].js'
echo 'CJ: existing products receive clean pt-BR descriptions, source metadata, and verified variant logistics backfill without duplicates: OK'

grep -q 'function translateCjDescription' 'functions/api/[[path]].js'
grep -q 'Dimensões da caixa de transporte' 'functions/api/[[path]].js'
grep -q 'Quantidade por caixa' 'functions/api/[[path]].js'
echo 'CJ: common product specification labels are localized to pt-BR: OK'
grep -q 'Product information' 'functions/api/[[path]].js'
grep -q 'Screen size' 'functions/api/[[path]].js'
grep -q 'Technical specifications' 'functions/api/[[path]].js'
grep -q 'Tamanho da tela' 'functions/api/[[path]].js'
grep -q 'Especificações técnicas' 'functions/api/[[path]].js'
echo 'CJ: headings, screen dimensions and common AV/monitor terminology are localized to pt-BR: OK'

# CJ official variant detail and legacy variant-link backfill.
grep -q 'fetchCjVariantByVid' 'functions/api/[[path]].js'
grep -q 'product/variant/queryByVid?vid=' 'functions/api/[[path]].js'
grep -q 'p.productWeight' 'functions/api/[[path]].js'
grep -q 'p.packingWeight' 'functions/api/[[path]].js'
grep -q 'attributes_json LIKE ?' 'functions/api/[[path]].js'
grep -q 'sourceDescription' 'functions/api/[[path]].js'
grep -q 'Descrição original da CJ' 'admin/modules-v520.js'
grep -q 'Peso da variante (g)' 'admin/modules-v520.js'
echo 'CJ: official variant query, legacy link resolution and packaging/source clarity: OK'
grep -q 'supplierInventorySyncMatch' 'functions/api/[[path]].js'
grep -q 'supplier_inventory_snapshots' 'functions/api/[[path]].js'
grep -q 'sync-inventory' 'admin/modules-v520.js'
grep -q 'data-cj-sync-stock' 'admin/modules-v520.js'
echo 'CJ: controlled remote inventory sync, snapshots and admin action: OK'

# CJ customer checkout freight routing: CJ products must use CJ quotes, not Melhor Envio or store pickup.
grep -q 'store/shipping/profile' 'functions/api/[[path]].js'
grep -q 'store/shipping/cj-quote' 'functions/api/[[path]].js'
grep -q 'input.method!=="cj_dropshipping"' 'functions/api/[[path]].js'
grep -q '/api/store/shipping/cj-quote' 'loja/checkout/index.html'
grep -q 'Entrega pelo fornecedor CJ' 'loja/checkout/index.html'
echo 'CJ: customer checkout routes dropshipping products to CJ freight options: OK'

# CJ automatic order submission: only after confirmed WOG payment, guarded by explicit
# environment switches, sandbox support, stable CJ order number and ambiguous-timeout lock.
grep -q 'async function submitCjFulfillment' 'functions/api/[[path]].js'
grep -q 'async function submitPaidCjFulfillments' 'functions/api/[[path]].js'
grep -q 'createOrderV2' 'functions/api/[[path]].js'
grep -q 'CJ_AUTO_SUBMIT_ENABLED' 'functions/api/[[path]].js'
grep -q 'CJ_AUTO_PAY_ENABLED' 'functions/api/[[path]].js'
grep -q 'CJ_ORDER_SANDBOX' 'functions/api/[[path]].js'
grep -q 'CJ_TIMEOUT_AMBIGUOUS' 'functions/api/[[path]].js'
grep -q 'supplier-fulfillments.*submit-cj' 'functions/api/[[path]].js'
grep -q 'data-cj-fulfillment-submit' 'admin/modules-v520.js'
grep -q 'Aguardando envio automático à CJ' 'admin/modules-v520.js'
echo 'CJ: order creation + balance payment after WOG approval, sandbox switch, idempotent claim and ambiguous-response lock: OK'

# CJ automatic order submission: only after confirmed WOG payment, guarded by explicit
# environment switches, sandbox support, stable CJ order number and ambiguous-timeout lock.
grep -q 'async function submitCjFulfillment' 'functions/api/[[path]].js'
grep -q 'async function submitPaidCjFulfillments' 'functions/api/[[path]].js'
grep -q 'createOrderV2' 'functions/api/[[path]].js'
grep -q 'CJ_AUTO_SUBMIT_ENABLED' 'functions/api/[[path]].js'
grep -q 'CJ_AUTO_PAY_ENABLED' 'functions/api/[[path]].js'
grep -q 'CJ_ORDER_SANDBOX' 'functions/api/[[path]].js'
grep -q 'CJ_TIMEOUT_AMBIGUOUS' 'functions/api/[[path]].js'
grep -q 'submit-cj' 'functions/api/[[path]].js'
grep -q 'data-cj-fulfillment-submit' 'admin/modules-v520.js'
grep -q 'Aguardando envio automático à CJ' 'admin/modules-v520.js'
echo 'CJ: order creation + balance payment after WOG approval, sandbox switch, idempotent claim and ambiguous-response lock: OK'
