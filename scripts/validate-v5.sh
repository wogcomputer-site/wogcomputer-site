#!/usr/bin/env bash
set -euo pipefail
node --check 'functions/api/[[path]].js'
python3 - <<'PYCODE'
import re, subprocess
from pathlib import Path
for name in ['admin/index.html','loja/index.html','loja/checkout/index.html']:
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
files=[root/'database/migrations-v5/0001_v5_core.sql',root/'database/migrations-v5/0002_stock_availability.sql',root/'database/migrations-v5/0003_payment_method_boleto.sql',root/'database/migrations-v5/0004_payment_settings_debit_card.sql',root/'database/seeds/0002_import_119_products.sql',root/'database/seeds/WOG_V5.0.0_EXPANSAO_CATEGORIAS_E_NAVEGACAO.sql']
for file in files: db.executescript(file.read_text(encoding='utf-8'))
assert db.execute('select count(*) from products').fetchone()[0] == 119
assert db.execute('select count(*) from product_variants').fetchone()[0] == 119
assert db.execute('select count(*) from categories where parent_id is null').fetchone()[0] == 27
assert db.execute('select count(*) from categories where parent_id is not null').fetchone()[0] == 145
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
echo 'Cloudinary isolation and Melhor Envio sandbox guard: references OK'
