// WOG COMPUTER V5.0.0 — API administrativa (homologação)
// Requer Cloudflare Pages Functions + D1.
// Segredos: ADMIN_BOOTSTRAP_TOKEN; CLOUDINARY_* (somente se usar upload).
// Senhas: PBKDF2-SHA-256. Sessões: token aleatório + hash persistido em D1.

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
  });

const enc = new TextEncoder();
const SESSION_HOURS = 8;
const PBKDF2_ITERATIONS = 100000;
const COOKIE_NAME = "wog_admin";

function b64url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromB64url(s) {
  return Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
}
function randomId() { return crypto.randomUUID(); }
function cookie(value, maxAge) {
  return `${COOKIE_NAME}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}
async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(value));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function passwordHash(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" }, key, 256);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${b64url(salt)}$${b64url(bits)}`;
}
async function verifyPassword(password, stored) {
  try {
    const [scheme, iterations, saltText, hashText] = stored.split("$");
    if (scheme !== "pbkdf2" || Number(iterations) < 100000) return false;
    const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({
      name: "PBKDF2", salt: fromB64url(saltText), iterations: Number(iterations), hash: "SHA-256"
    }, key, 256);
    const actual = b64url(bits), expected = hashText;
    return actual.length === expected.length && [...actual].reduce((n, c, i) => n | (c.charCodeAt(0) ^ expected.charCodeAt(i)), 0) === 0;
  } catch { return false; }
}
function isValidCpfCnpj(value){
  const d=String(value||'').replace(/\D/g,'');
  if(/^([0-9])\1+$/.test(d))return false;
  if(d.length===11){
    const calc=(base,factor)=>{let sum=0;for(let i=0;i<base.length;i++)sum+=Number(base[i])*(factor-i);const mod=(sum*10)%11;return mod===10?0:mod;};
    return calc(d.slice(0,9),10)===Number(d[9])&&calc(d.slice(0,10),11)===Number(d[10]);
  }
  if(d.length===14){
    const digit=(base,weights)=>{let sum=0;for(let i=0;i<weights.length;i++)sum+=Number(base[i])*weights[i];const mod=sum%11;return mod<2?0:11-mod;};
    const first=digit(d.slice(0,12),[5,4,3,2,9,8,7,6,5,4,3,2]);
    const second=digit(d.slice(0,13),[6,5,4,3,2,9,8,7,6,5,4,3,2]);
    return first===Number(d[12])&&second===Number(d[13]);
  }
  return false;
}
function text(v, max = 5000) { return String(v ?? "").trim().slice(0, max); }
async function fetchCjVariantByVid(accessToken, variantId) {
  const vid=String(variantId||"").trim();
  if(!vid)return null;
  const response=await fetch("https://developers.cjdropshipping.com/api2.0/v1/product/variant/queryByVid?vid="+encodeURIComponent(vid),{
    method:"GET",headers:{"CJ-Access-Token":accessToken}
  });
  const result=await response.json().catch(()=>null);
  if(!response.ok||result?.result!==true||!result?.data) return null;
  return result.data;
}
function cjRangeText(value) {
  if(value===null||value===undefined||value==="")return null;
  const raw=String(value).trim();
  return raw||null;
}
function cleanCjDescription(value, max = 8000) {
  let output=String(value??"").slice(0,max*4);
  output=output
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi," ")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi," ")
    .replace(/<br[^>]*>/gi,"\n")
    .replace(/<\/(p|div|li|tr|h[1-6])[^>]*>/gi,"\n")
    .replace(/<[^>]*>/g," ")
    .replace(/&nbsp;|&#160;|&#xA0;/gi," ")
    .replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'")
    .replace(/&lt;/gi,"<").replace(/&gt;/gi,">")
    .replace(/&times;/gi,"×").replace(/&deg;/gi,"°").replace(/&sup3;/gi,"³")
    .replace(/&#([0-9]+);/g,(_,n)=>{const cp=Number(n);return cp>0&&cp<=0x10ffff?String.fromCodePoint(cp):" ";})
    .replace(/&#x([0-9a-f]+);/gi,(_,n)=>{const cp=parseInt(n,16);return cp>0&&cp<=0x10ffff?String.fromCodePoint(cp):" ";});
  return output.replace(/[ ]+/g," ").replace(/ *\n */g,"\n").replace(/\n{3,}/g,"\n\n").trim().slice(0,max);
}
function parseCjPackagingInfo(description) {
  const source=String(description||"").replace(/<[^>]+>/g," ").replace(/&nbsp;/gi," ");
  const first=(patterns)=>{for(const pattern of patterns){const m=source.match(pattern);if(m)return text(m[1],160);}return null;};
  const weightGrams=(raw)=>{if(!raw)return null;const m=raw.match(/([0-9]+(?:[.,][0-9]+)?)\s*(kg|g)\b/i);if(!m)return null;const n=Number(m[1].replace(",","."));return Math.round(n*(m[2].toLowerCase()==="kg"?1000:1));};
  const quantity=first([/quantity\s+per\s+carton\s*[:：]?\s*(\d+)/i,/pcs\s+per\s+carton\s*[:：]?\s*(\d+)/i,/units?\s+per\s+carton\s*[:：]?\s*(\d+)/i,/quantidade\s+por\s+caixa\s*[:：]?\s*(\d+)/i]);
  const cartonGross=first([/gross\s+weight\s+per\s+carton\s*[:：]?\s*([0-9.,]+\s*(?:kg|g))/i,/peso\s+bruto\s+por\s+caixa\s*[:：]?\s*([0-9.,]+\s*(?:kg|g))/i]);
  const unitGross=first([/gross\s+weight\s+per\s+unit\s*[:：]?\s*([0-9.,]+\s*(?:kg|g))/i,/peso\s+bruto\s+por\s+unidade\s*[:：]?\s*([0-9.,]+\s*(?:kg|g))/i]);
  const netWeight=first([/net\s+weight\s*[:：]?\s*([0-9.,]+\s*(?:kg|g))/i,/peso\s+líquido\s*[:：]?\s*([0-9.,]+\s*(?:kg|g))/i]);
  const cartonDimensions=first([/carton\s+dimensions?\s*[:：]?\s*([0-9.,*x×\s]+\s*(?:mm|cm)?)/i,/caixa\s+dimensions?\s*[:：]?\s*([0-9.,*x×\s]+\s*(?:mm|cm)?)/i,/dimensões\s+da\s+caixa\s*[:：]?\s*([0-9.,*x×\s]+\s*(?:mm|cm)?)/i]);
  const productDimensions=first([/product\s+dimensions?\s*[:：]?\s*([0-9.,*x×\s]+\s*(?:mm|cm)?)/i,/item\s+dimensions?\s*[:：]?\s*([0-9.,*x×\s]+\s*(?:mm|cm)?)/i,/dimensões\s+do\s+produto\s*[:：]?\s*([0-9.,*x×\s]+\s*(?:mm|cm)?)/i]);
  const packagingDimensions=first([/packaging\s+dimensions?\s*[:：]?\s*([0-9.,*x×\s]+\s*(?:mm|cm)?)/i,/package\s+dimensions?\s*[:：]?\s*([0-9.,*x×\s]+\s*(?:mm|cm)?)/i,/dimensões\s+da\s+embalagem\s*[:：]?\s*([0-9.,*x×\s]+\s*(?:mm|cm)?)/i]);
  return {quantityPerCarton:quantity?Number(quantity):null,cartonGrossWeightGrams:weightGrams(cartonGross),unitGrossWeightGrams:weightGrams(unitGross),netWeightGrams:weightGrams(netWeight),
    cartonDimensionsRaw:cartonDimensions,productDimensionsRaw:productDimensions,productPackagingDimensionsRaw:packagingDimensions,
    cartonDimensionsSource:cartonDimensions?"description":"not_provided"};
}
function translateCjDescription(value) {
  // Tradução local, determinística e conservadora: preservar números, códigos,
  // unidades e nomes próprios desconhecidos; traduzir primeiro expressões longas.
  const rules=[
    [/Product information/gi,"Informações do produto"],
    [/Product description/gi,"Descrição do produto"],
    [/Product features/gi,"Características do produto"],
    [/Technical specifications/gi,"Especificações técnicas"],
    [/Specifications/gi,"Especificações"],
    [/Screen size/gi,"Tamanho da tela"],
    [/Display size/gi,"Tamanho da tela"],
    [/Screen resolution/gi,"Resolução da tela"],
    [/Resolution/gi,"Resolução"],
    [/7-inch desktop AV interface display/gi,"Tela de interface AV de mesa de 7 polegadas"],
    [/desktop AV interface display/gi,"Tela de interface AV de mesa"],
    [/AV interface display/gi,"Tela com interface AV"],
    [/Rearview mirror/gi,"Espelho retrovisor"],
    [/Rear view mirror/gi,"Espelho retrovisor"],
    [/Car monitor/gi,"Monitor automotivo"],
    [/Monitor display/gi,"Tela do monitor"],
    [/Connection method to the computer/gi,"Método de conexão com o computador"],
    [/Connection method to the compute/gi,"Método de conexão com o computador"],
    [/The keyboard is wireless, and the mouse is also wireless/gi,"O teclado e o mouse são sem fio"],
    [/Suitable for Gaming Office and Home Use/gi,"Adequado para jogos, escritório e uso doméstico"],
    [/Wireless keyboard and mouse/gi,"Teclado e mouse sem fio"],
    [/Wireless keyboard/gi,"Teclado sem fio"],
    [/Wireless mouse/gi,"Mouse sem fio"],
    [/Bluetooth connection/gi,"Conexão Bluetooth"],
    [/USB connection/gi,"Conexão USB"],
    [/Optoelectronic resolution/gi,"Resolução óptica"],
    [/Optical resolution/gi,"Resolução óptica"],
    [/Line length/gi,"Comprimento do cabo"],
    [/Packaging dimensions/gi,"Dimensões da embalagem do produto"],
    [/Carton dimensions/gi,"Dimensões da caixa de transporte"],
    [/Product dimensions/gi,"Dimensões do produto"],
    [/Gross weight per carton/gi,"Peso bruto por caixa"],
    [/Gross weight per unit/gi,"Peso bruto por unidade"],
    [/Net weight/gi,"Peso líquido"],
    [/Quantity per carton/gi,"Quantidade por caixa"],
    [/Package weight/gi,"Peso da embalagem"],
    [/Package contents/gi,"Conteúdo da embalagem"],
    [/Power supply/gi,"Alimentação elétrica"],
    [/Power input/gi,"Entrada de energia"],
    [/Input voltage/gi,"Tensão de entrada"],
    [/Output voltage/gi,"Tensão de saída"],
    [/Operating temperature/gi,"Temperatura de operação"],
    [/Viewing angle/gi,"Ângulo de visão"],
    [/Aspect ratio/gi,"Proporção da tela"],
    [/Brightness/gi,"Brilho"],
    [/Contrast ratio/gi,"Taxa de contraste"],
    [/Video input/gi,"Entrada de vídeo"],
    [/Audio output/gi,"Saída de áudio"],
    [/Battery type/gi,"Tipo de bateria"],
    [/Battery life/gi,"Duração da bateria"],
    [/Operating system/gi,"Sistema operacional"],
    [/Plug and play/gi,"Instalação automática (plug and play)"],
    [/USB Desktop Set/gi,"Conjunto USB para computador"],
    [/In Stock/gi,"Em estoque"],
    [/Wireless/gi,"Sem fio"],
    [/Display/gi,"Tela"],
    [/Monitor/gi,"Monitor"],
    [/Screen/gi,"Tela"],
    [/Color/gi,"Cor"],
    [/Size/gi,"Tamanho"],
    [/Material/gi,"Material"],
    [/\binches\b/gi,"polegadas"],
    [/\binch\b/gi,"polegada"],
    [/\bmeters?\b/gi,"metros"],
    [/\bcentimeters?\b/gi,"centímetros"],
    [/\bmillimeters?\b/gi,"milímetros"],
    [/\bpcs\b/gi,"peças"]
  ];
  let output=String(value||"");
  for(const [pattern,replacement] of rules)output=output.replace(pattern,replacement);
  return output.replace(/\bScreen\s+Tamanho\b/gi,"Tamanho da tela")
    .replace(/\bProduct\s+informação\b/gi,"Informações do produto")
    .replace(/ +\n/g,"\n").replace(/\n{3,}/g,"\n\n").trim();
}
function cjNumber(value, divisor = 1) {
  if (value === null || value === undefined || value === "") return null;
  const raw = String(value).trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(raw)) return null;
  const n = Number(raw) / divisor;
  return Number.isFinite(n) && n > 0 ? n : null;
}
function slugify(v) {
  return text(v, 180).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90);
}
function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(request.url).origin; } catch { return false; }
}
function clientIp(request) { return request.headers.get("CF-Connecting-IP") || "unknown"; }
async function ipHash(request) { return sha256(`${clientIp(request)}|wog-v5-admin`); }

async function audit(env, actorId, action, entityType, entityId, details, request) {
  await env.DB.prepare(
    "INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id,details_json,ip_hash) VALUES(?,?,?,?,?,?,?)"
  ).bind(randomId(), actorId || null, action, entityType, entityId || null,
    JSON.stringify(details || {}), await ipHash(request)).run();
}
async function recordFailure(env, request) {
  const key = await ipHash(request), now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare("SELECT attempts,window_started FROM admin_login_attempts WHERE ip_hash=?").bind(key).first();
  const attempts = row && row.window_started > now - 900 ? row.attempts + 1 : 1;
  const blocked = attempts >= 5 ? now + 900 : 0;
  await env.DB.prepare(`INSERT INTO admin_login_attempts(ip_hash,attempts,window_started,blocked_until)
    VALUES(?,?,?,?) ON CONFLICT(ip_hash) DO UPDATE SET attempts=excluded.attempts,
    window_started=excluded.window_started,blocked_until=excluded.blocked_until`)
    .bind(key, attempts, now, blocked).run();
}
async function loginAllowed(env, request) {
  const key = await ipHash(request), now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare("SELECT attempts,window_started,blocked_until FROM admin_login_attempts WHERE ip_hash=?").bind(key).first();
  return !row || (row.blocked_until <= now && (row.window_started <= now - 900 || row.attempts < 5));
}
async function clearFailures(env, request) {
  await env.DB.prepare("DELETE FROM admin_login_attempts WHERE ip_hash=?").bind(await ipHash(request)).run();
}
async function currentAdmin(request, env) {
  const raw = (request.headers.get("Cookie") || "").split(";").map(x => x.trim())
    .find(x => x.startsWith(`${COOKIE_NAME}=`))?.slice(COOKIE_NAME.length + 1);
  if (!raw || raw.length < 32) return null;
  const tokenHash = await sha256(raw);
  const now = new Date().toISOString();
  const row = await env.DB.prepare(`SELECT u.id,u.email,u.full_name,u.status,s.id session_id
    FROM admin_sessions s JOIN admin_users u ON u.id=s.user_id
    WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? AND u.status='active'`)
    .bind(tokenHash, now).first();
  return row || null;
}
async function hasPermission(env, userId, module, action) {
  const row = await env.DB.prepare(`SELECT 1 AS ok FROM user_roles ur
    JOIN role_permissions rp ON rp.role_id=ur.role_id
    JOIN permissions p ON p.id=rp.permission_id
    JOIN roles r ON r.id=ur.role_id
    WHERE ur.user_id=? AND p.module=? AND p.action=? LIMIT 1`)
    .bind(userId, module, action).first();
  return !!row;
}
async function isSuperAdministrator(env,userId){
  if(!userId)return false;
  const row=await env.DB.prepare("SELECT 1 AS ok FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=? AND r.is_system=1 AND lower(trim(r.name))='superadministrador' LIMIT 1").bind(userId).first();
  return !!row;
}
async function requirePermission(env,user,module,action){
  return !!user && (await isSuperAdministrator(env,user.id) || await hasPermission(env,user.id,module,action));
}
async function requireBusinessPermission(env,user,module,action){
  return requirePermission(env,user,module,action);
}
async function requireBody(request) {
  const body = await request.json().catch(() => null);
  return body && typeof body === "object" && !Array.isArray(body) ? body : null;
}
async function ensureBootstrap(env, request, body) {
  if (!env.ADMIN_BOOTSTRAP_TOKEN || !body.bootstrapToken ||
      body.bootstrapToken !== env.ADMIN_BOOTSTRAP_TOKEN) return json({ error: "Autorização inicial inválida." }, 403);
  const existing = await env.DB.prepare("SELECT COUNT(*) AS total FROM admin_users").first();
  if ((existing?.total || 0) > 0) return json({ error: "O administrador inicial já foi criado." }, 409);

  const email = text(body.email, 190).toLowerCase();
  const fullName = text(body.fullName, 160);
  const password = String(body.password || "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !fullName || password.length < 12)
    return json({ error: "Informe nome, e-mail válido e senha com pelo menos 12 caracteres." }, 400);

  const roleId = randomId(), userId = randomId();
  const permissions = [
    ["dashboard","view"],["users","view"],["users","create"],["users","update"],["users","block"],
    ["roles","view"],["roles","manage"],["products","view"],["products","create"],["products","update"],
    ["products","delete"],["categories","view"],["categories","manage"],["customers","view"],
    ["orders","view"],["orders","update"],["payments","view"],["shipments","view"],["shipments","update"],
    ["settings","view"],["settings","update"],["payments","settings"],["audit","view"],["inventory","view"],["inventory","adjust"],["coupons","view"],["coupons","manage"],["roles","create"],["roles","update"]
  ];
  const batch = [
    env.DB.prepare("INSERT INTO roles(id,name,description,is_system) VALUES(?,?,?,1)")
      .bind(roleId, "Superadministrador", "Acesso administrativo completo e controle integral da plataforma"),
    env.DB.prepare("INSERT INTO admin_users(id,email,full_name,password_hash,status,password_changed_at) VALUES(?,?,?,?, 'active',CURRENT_TIMESTAMP)")
      .bind(userId, email, fullName, await passwordHash(password)),
    env.DB.prepare("INSERT INTO user_roles(user_id,role_id) VALUES(?,?)").bind(userId, roleId)
  ];
  for (const [module, action] of permissions) {
    const permissionId = randomId();
    batch.push(env.DB.prepare("INSERT OR IGNORE INTO permissions(id,module,action,description) VALUES(?,?,?,?)")
      .bind(permissionId, module, action, `${module}: ${action}`));
    batch.push(env.DB.prepare(`INSERT INTO role_permissions(role_id,permission_id)
      SELECT ?,id FROM permissions WHERE module=? AND action=?`).bind(roleId, module, action));
  }
  try {
    await env.DB.batch(batch);
  } catch (error) {
    console.error("[WOG V5] Bootstrap: falha na transação de criação do administrador:", error?.stack || error);
    return json({ error: "Não foi possível criar o administrador no banco de homologação. Verifique se as migrations V5 foram aplicadas e se o binding DB aponta para wogcomputer-v5-homologacao.", code: "BOOTSTRAP_DB_WRITE_FAILED" }, 500);
  }
  // A criação da conta não pode ser reportada como falha depois de já ter sido
  // confirmada no D1. Se a auditoria falhar por divergência de schema no banco
  // implantado, registrar no log do Worker e informar o aviso sem bloquear o login.
  let auditWarning = false;
  try {
    await audit(env, userId, "bootstrap.create", "admin_user", userId, { email }, request);
  } catch (error) {
    auditWarning = true;
    console.error("[WOG V5] Falha ao registrar auditoria do bootstrap:", error?.stack || error);
  }
  return json({ ok: true, auditWarning, message: "Administrador inicial criado. Faça login pela tela administrativa." }, 201);
}
async function createSession(env, user, request) {
  const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const expires = new Date(Date.now() + SESSION_HOURS * 3600000).toISOString();
  await env.DB.prepare("INSERT INTO admin_sessions(id,user_id,token_hash,expires_at) VALUES(?,?,?,?)")
    .bind(randomId(), user.id, await sha256(token), expires).run();
  await env.DB.prepare("UPDATE admin_users SET last_login_at=CURRENT_TIMESTAMP WHERE id=?").bind(user.id).run();
  await audit(env, user.id, "login.success", "admin_user", user.id, {}, request);
  return token;
}
async function cloudinarySignature(params, secret) {
  const canonical = Object.keys(params).sort().map(k => `${k}=${params[k]}`).join("&") + secret;
  const digest = await crypto.subtle.digest("SHA-1", enc.encode(canonical));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}


function timingSafeEqual(a,b){ if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0; }
async function hmacHex(secret, message){
  const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const sig=await crypto.subtle.sign("HMAC",key,enc.encode(message));
  return [...new Uint8Array(sig)].map(b=>b.toString(16).padStart(2,"0")).join("");
}
async function hmacBase64(secret, message){
  const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const sig=await crypto.subtle.sign("HMAC",key,enc.encode(message));
  return btoa(String.fromCharCode(...new Uint8Array(sig)));
}
async function verifyMpWebhook(request, env, dataId){
  const secret=env.MP_WEBHOOK_SECRET, signature=request.headers.get("x-signature")||"", requestId=request.headers.get("x-request-id")||"";
  if(!secret||!dataId||!requestId)return false;
  const parts=Object.fromEntries(signature.split(",").map(x=>x.trim().split("=").map(y=>y.trim())));
  if(!parts.ts||!parts.v1)return false;
  const manifest=`id:${String(dataId).toLowerCase()};request-id:${requestId};ts:${parts.ts};`;
  return timingSafeEqual(await hmacHex(secret,manifest),parts.v1);
}
async function expirePendingReservations(env) {
  // Expira pedidos abandonados após 30 minutos. A transição condicional evita
  // liberar duas vezes a mesma reserva em chamadas concorrentes.
  const { results = [] } = await env.DB.prepare(`SELECT id FROM orders
    WHERE status='pending_payment' AND payment_status='pending'
      AND created_at <= datetime('now','-30 minutes') LIMIT 100`).all();
  for (const row of results) {
    const changed = await env.DB.prepare(`UPDATE orders
      SET status='expired',payment_status='expired',updated_at=CURRENT_TIMESTAMP
      WHERE id=? AND status='pending_payment' AND payment_status='pending'`)
      .bind(row.id).run();
    if (changed.meta?.changes) {
      await env.DB.prepare(`UPDATE product_variants
        SET reserved_quantity=MAX(0,reserved_quantity-(SELECT COALESCE(SUM(oi.quantity),0)
          FROM order_items oi WHERE oi.order_id=? AND oi.variant_id=product_variants.id
            AND NOT EXISTS(SELECT 1 FROM supplier_order_fulfillment_items sfi WHERE sfi.order_item_id=oi.id)))
        WHERE id IN (SELECT oi.variant_id FROM order_items oi WHERE oi.order_id=?
          AND NOT EXISTS(SELECT 1 FROM supplier_order_fulfillment_items sfi WHERE sfi.order_item_id=oi.id))`)
        .bind(row.id,row.id).run();
      await env.DB.prepare(`UPDATE payments SET status='expired',updated_at=CURRENT_TIMESTAMP
        WHERE order_id=? AND status='pending'`).bind(row.id).run();
      await env.DB.prepare("UPDATE order_delivery_groups SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE order_id=? AND status='pending'").bind(row.id).run();
    }
  }
}
async function submitCjFulfillment(env, fulfillmentId, {manualRetry=false} = {}){
  // Nesta versão, a criação de pedidos CJ é exclusiva de Sandbox: exige
  // integração environment=sandbox e CJ_ORDER_SANDBOX=true. O modo live em
  // Production permanece bloqueado até homologação e aprovação específica.
  if(String(env.CJ_AUTO_SUBMIT_ENABLED||"").toLowerCase()!=="true" ||
     String(env.CJ_AUTO_PAY_ENABLED||"").toLowerCase()!=="true")
    return {skipped:true,reason:"CJ_AUTO_SUBMIT_DISABLED"};
  const apiKey=String(env.CJ_DROPSHIPPING_API_KEY||"").trim();
  if(!apiKey)return {skipped:true,reason:"CJ_API_KEY_MISSING"};
  const row=await env.DB.prepare(`SELECT f.id,f.order_id,f.supplier_id,f.integration_id,f.fulfillment_number,
      f.provider_order_id,f.status,f.error_code,o.order_number,o.payment_status,o.shipping_address_json,
      c.name AS customer_name,c.email AS customer_email,c.phone AS customer_phone,
      dg.service_id AS logistic_name,i.provider_code,i.status AS integration_status,
      i.environment AS integration_environment
    FROM supplier_order_fulfillments f
    JOIN orders o ON o.id=f.order_id
    LEFT JOIN customers c ON c.id=o.customer_id
    LEFT JOIN order_delivery_groups dg ON dg.order_id=f.order_id AND dg.supplier_id=f.supplier_id AND dg.provider_code='cj_dropshipping'
    LEFT JOIN supplier_integrations i ON i.id=f.integration_id
    WHERE f.id=? LIMIT 1`).bind(fulfillmentId).first();
  if(!row)throw new Error("CJ_FULFILLMENT_NOT_FOUND");
  // Fail closed: nenhuma chamada de criação de pedido CJ ocorre sem confirmação
  // simultânea do ambiente sandbox no cadastro e na Secret do ambiente Cloudflare.
  if(row.integration_environment!=="sandbox"||String(env.CJ_ORDER_SANDBOX||"").toLowerCase()!=="true")
    return {skipped:true,reason:"CJ_SANDBOX_NOT_CONFIRMED",message:"Envio bloqueado: confirme integração sandbox e CJ_ORDER_SANDBOX=true."};
  if(row.payment_status!=="paid")throw new Error("CJ_WOG_PAYMENT_NOT_APPROVED");
  if(row.provider_order_id)return {alreadySubmitted:true,providerOrderId:row.provider_order_id};
  if(row.provider_code!=="cj_dropshipping"||row.integration_status!=="connected")throw new Error("CJ_INTEGRATION_NOT_CONNECTED");
  if(row.error_code==="CJ_TIMEOUT_AMBIGUOUS"&&!manualRetry)
    throw new Error("CJ_AMBIGUOUS_RESULT_REQUIRES_RECONCILIATION");
  if(row.error_code==="CJ_TIMEOUT_AMBIGUOUS"&&manualRetry)
    throw new Error("Consulte o número do pedido WOG no portal CJ antes de qualquer reenvio; a resposta anterior foi inconclusiva.");
  const address=(()=>{try{return JSON.parse(row.shipping_address_json||"{}")}catch{return {}}})();
  const postalCode=String(address.postalCode||address.postal_code||"").replace(/\D/g,"").slice(0,8);
  const street=text(address.street,180),number=text(address.number,30),city=text(address.city,100),state=text(address.state,50);
  const recipient=text(row.customer_name,50),phone=text(row.customer_phone,20),email=text(row.customer_email,50);
  const logisticName=text(row.logistic_name,50);
  if(postalCode.length!==8||!street||!number||!city||!state||!recipient||!logisticName)
    throw new Error("CJ_RECIPIENT_OR_LOGISTICS_DATA_INCOMPLETE");
  const {results:items=[]}=await env.DB.prepare(`SELECT fi.quantity,oi.id AS order_item_id,oi.sku_snapshot,
      sp.external_variant_id,v.attributes_json
    FROM supplier_order_fulfillment_items fi
    JOIN order_items oi ON oi.id=fi.order_item_id
    JOIN supplier_products sp ON sp.id=fi.supplier_product_id
    JOIN product_variants v ON v.id=sp.variant_id
    WHERE fi.fulfillment_id=? ORDER BY fi.id`).bind(fulfillmentId).all();
  if(!items.length||items.length>20)throw new Error("CJ_FULFILLMENT_ITEMS_INVALID");
  const origins=new Set();
  const products=items.map(item=>{
    let attrs={};try{attrs=JSON.parse(item.attributes_json||"{}")||{}}catch{}
    const origin=String(attrs.originCountryCode||"").toUpperCase();
    if(!/^[A-Z]{2}$/.test(origin)||!item.external_variant_id)throw new Error("CJ_VARIANT_ORIGIN_MISSING");
    origins.add(origin);
    return {vid:String(item.external_variant_id),quantity:Number(item.quantity),storeLineItemId:String(item.order_item_id)};
  });
  if(origins.size!==1||products.some(p=>!Number.isInteger(p.quantity)||p.quantity<1))
    throw new Error("CJ_ITEMS_ORIGIN_OR_QUANTITY_INVALID");
  // Claim atômico: webhook repetido/concorrrente não cria duas chamadas de pedido.
  const claim=await env.DB.prepare(`UPDATE supplier_order_fulfillments SET status='processing',
      error_code=NULL,error_message=NULL,updated_at=CURRENT_TIMESTAMP
    WHERE id=? AND provider_order_id IS NULL AND status IN ('pending','queued','manual_review')`)
    .bind(fulfillmentId).run();
  if(!claim.meta?.changes) {
    const latest=await env.DB.prepare("SELECT status,provider_order_id FROM supplier_order_fulfillments WHERE id=?").bind(fulfillmentId).first();
    return {alreadyProcessing:true,status:latest?.status||"unknown",providerOrderId:latest?.provider_order_id||null};
  }
  try{
    const authResponse=await fetch("https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken",{
      method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({apiKey})
    });
    const auth=await authResponse.json().catch(()=>null),token=String(auth?.data?.accessToken||"");
    if(!authResponse.ok||auth?.success!==true||!token)throw new Error("CJ_AUTH_"+String(auth?.code||authResponse.status));
    const payload={
      orderNumber:String(row.fulfillment_number),
      shippingZip:postalCode,
      shippingCountryCode:"BR",
      shippingCountry:"Brazil",
      shippingProvince:state,
      shippingCity:city,
      shippingCounty:text(address.district,100),
      shippingPhone:phone,
      shippingCustomerName:recipient,
      shippingAddress:street,
      shippingAddress2:text([address.complement].filter(Boolean).join(" "),180),
      houseNumber:number,
      email,
      remark:"WOG COMPUTER · "+String(row.order_number),
      payType:2,
      isSandbox:String(env.CJ_ORDER_SANDBOX||"").toLowerCase()==="true"?1:0,
      logisticName,
      fromCountryCode:[...origins][0],
      platform:"Api",
      shopLogisticsType:2,
      products
    };
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),18000);
    let response,result;
    try{
      response=await fetch("https://developers.cjdropshipping.com/api2.0/v1/shopping/order/createOrderV2",{
        method:"POST",headers:{"CJ-Access-Token":token,"Content-Type":"application/json","Referer":"https://wogcomputer.com.br"},
        body:JSON.stringify(payload),signal:controller.signal
      });
      result=await response.json().catch(()=>null);
    }finally{clearTimeout(timeout)}
    const data=result?.data||{};
    if(!response.ok||result?.code!==200||result?.result!==true||result?.success!==true||
       data.logisticsMiss===true||!data.orderId||!data.payId||!data.shipmentOrderId){
      const intercept=Array.isArray(data.interceptOrderReasons)?data.interceptOrderReasons:[];
      const code=intercept.length?"CJ_INTERCEPT_"+String(intercept[0].code||"UNKNOWN"):"CJ_SUBMIT_"+String(result?.code||response.status||"INVALID");
      await env.DB.prepare(`UPDATE supplier_order_fulfillments SET status='manual_review',
        provider_order_id=?,error_code=?,error_message=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='processing'`)
        .bind(text(data.orderId,120)||null,code,text(intercept[0]?.message||result?.message||"A CJ não confirmou criação e pagamento.",240),fulfillmentId).run();
      await env.DB.prepare("UPDATE order_delivery_groups SET status='exception',updated_at=CURRENT_TIMESTAMP WHERE order_id=? AND supplier_id=? AND provider_code='cj_dropshipping'")
        .bind(row.order_id,row.supplier_id).run();
      return {ok:false,status:"manual_review",code};
    }
    await env.DB.prepare(`UPDATE supplier_order_fulfillments SET status='submitted',
      provider_order_id=?,submitted_at=CURRENT_TIMESTAMP,accepted_at=CURRENT_TIMESTAMP,
      error_code=NULL,error_message=NULL,updated_at=CURRENT_TIMESTAMP
      WHERE id=? AND status='processing'`).bind(text(data.orderId,120),fulfillmentId).run();
    await env.DB.prepare("UPDATE order_delivery_groups SET status='processing',updated_at=CURRENT_TIMESTAMP WHERE order_id=? AND supplier_id=? AND provider_code='cj_dropshipping'")
      .bind(row.order_id,row.supplier_id).run();
    return {ok:true,status:"submitted",providerOrderId:text(data.orderId,120),cjPaymentId:text(data.payId,120),sandbox:payload.isSandbox===1};
  }catch(error){
    const raw=String(error?.message||"CJ_SUBMIT_FAILED");
    const ambiguous=raw==="AbortError"||raw.includes("abort")||raw.includes("fetch failed")||raw.includes("NetworkError");
    const code=ambiguous?"CJ_TIMEOUT_AMBIGUOUS":raw.slice(0,80);
    await env.DB.prepare(`UPDATE supplier_order_fulfillments SET status='manual_review',
      error_code=?,error_message=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='processing'`)
      .bind(code,ambiguous?"Resposta da CJ inconclusiva. Consulte o pedido WOG no portal CJ antes de reenviar.":raw.slice(0,240),fulfillmentId).run();
    await env.DB.prepare("UPDATE order_delivery_groups SET status='exception',updated_at=CURRENT_TIMESTAMP WHERE order_id=? AND supplier_id=? AND provider_code='cj_dropshipping'")
      .bind(row.order_id,row.supplier_id).run();
    throw new Error(code);
  }
}
async function submitPaidCjFulfillments(env, orderId){
  if(String(env.CJ_AUTO_SUBMIT_ENABLED||"").toLowerCase()!=="true"||
     String(env.CJ_AUTO_PAY_ENABLED||"").toLowerCase()!=="true")return;
  const {results=[]}=await env.DB.prepare(`SELECT f.id FROM supplier_order_fulfillments f
    JOIN orders o ON o.id=f.order_id
    WHERE f.order_id=? AND o.payment_status='paid' AND f.provider_order_id IS NULL
      AND f.status='pending' ORDER BY f.created_at`).bind(orderId).all();
  for(const row of results){
    try{await submitCjFulfillment(env,row.id)}
    catch(error){console.error("[WOG CJ AUTO FULFILLMENT]",String(error?.message||error))}
  }
}
async function updateOrderFromMpOrder(env, mpOrderId, eventId){
  // Checkout Pro via Orders API: a notificação contém o ID da order (não o ID
  // de um pagamento legado). Sempre consultamos a API oficial antes de alterar
  // pedido, pagamento ou estoque.
  const response = await fetch(`https://api.mercadopago.com/v1/orders/${encodeURIComponent(mpOrderId)}`, {
    headers: { Authorization: `Bearer ${env.MP_ACCESS_TOKEN}`, Accept: "application/json" }
  });
  if (!response.ok) throw new Error(`Falha ao consultar order Mercado Pago (HTTP ${response.status})`);
  const mpOrder = await response.json();
  const orderId = text(mpOrder.external_reference, 80);
  if (!orderId) throw new Error("Order Mercado Pago sem external_reference");
  const order = await env.DB.prepare(
    "SELECT id,status,payment_status FROM orders WHERE id=?"
  ).bind(orderId).first();
  if (!order) return;
  const pay = await env.DB.prepare(
    "SELECT id FROM payments WHERE order_id=? AND provider='mercadopago' ORDER BY created_at DESC LIMIT 1"
  ).bind(orderId).first();
  if (!pay) return;
  const status = String(mpOrder.status || "created");
  const detail = String(mpOrder.status_detail || "");
  // Inclui o status remoto na chave para que eventos repetidos do mesmo tipo
  // não bloqueiem uma transição posterior (ex.: processing -> processed).
  const providerEventId = `${String(eventId || mpOrderId)}:${status}:${detail}`;
  const seen = await env.DB.prepare(
    "SELECT id FROM payment_events WHERE provider_event_id=?"
  ).bind(providerEventId).first();
  if (seen) {
    // Redelivery após habilitar Secrets/flags no Preview também pode destravar
    // um fulfillment que permaneceu pendente por configuração ausente.
    if(status==="processed"&&detail==="accredited"&&order.payment_status==="paid")
      await submitPaidCjFulfillments(env,orderId);
    return;
  }
  const tx = mpOrder.transactions?.payments?.[0] || null;
  const transactionId = tx?.id ? String(tx.id) : String(mpOrder.id || mpOrderId);
  // Somente metadados não sensíveis. Nunca persistir número completo, CVV, senha ou token do cartão.
  const paymentCard = {
    payment_method_id: text(tx?.payment_method?.id || tx?.payment_method_id || mpOrder.payment_method?.id || "",60),
    payment_type_id: text(tx?.payment_type_id || mpOrder.payment_type_id || "",40),
    issuer_id: text(tx?.issuer_id || tx?.card?.issuer?.id || "",40),
    card_last_four: /^\d{4}$/.test(String(tx?.card?.last_four_digits || "")) ? String(tx.card.last_four_digits) : "",
    installments: Number.isInteger(Number(tx?.installments)) && Number(tx.installments)>0 ? Math.min(36,Number(tx.installments)) : null
  };

  if (status === "processed" && detail === "accredited") {
    if (order.status === "expired" || order.payment_status === "expired") {
      await env.DB.batch([
        env.DB.prepare("UPDATE orders SET status='payment_review',payment_status='approved',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(orderId),
        env.DB.prepare("UPDATE payments SET status='approved',provider_payment_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(transactionId,pay.id),
        env.DB.prepare("UPDATE order_delivery_groups SET status='exception',updated_at=CURRENT_TIMESTAMP WHERE order_id=?").bind(orderId)
      ]);
    } else {
      const transition = await env.DB.prepare(`UPDATE orders
        SET status='paid',payment_status='paid',updated_at=CURRENT_TIMESTAMP
        WHERE id=? AND payment_status NOT IN ('paid','refunded','charged_back','expired')`).bind(orderId).run();
      if (transition.meta?.changes) {
        const items = await env.DB.prepare(
          "SELECT oi.variant_id,oi.quantity FROM order_items oi WHERE oi.order_id=? AND NOT EXISTS(SELECT 1 FROM supplier_order_fulfillment_items sfi WHERE sfi.order_item_id=oi.id)"
        ).bind(orderId).all();
        const batch = [];
        for (const item of items.results || []) {
          batch.push(env.DB.prepare(`UPDATE product_variants
            SET stock_quantity=MAX(0,stock_quantity-?),reserved_quantity=MAX(0,reserved_quantity-?)
            WHERE id=?`).bind(item.quantity,item.quantity,item.variant_id));
          batch.push(env.DB.prepare(`INSERT INTO inventory_movements
            (variant_id,movement_type,quantity,reason,reference_id)
            VALUES(?,'venda',?,'Pedido pago',?)`).bind(item.variant_id,-item.quantity,orderId));
        }
        batch.push(env.DB.prepare(
          "UPDATE payments SET status='approved',provider_payment_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?"
        ).bind(transactionId,pay.id));
        batch.push(env.DB.prepare("UPDATE order_delivery_groups SET status='ready',updated_at=CURRENT_TIMESTAMP WHERE order_id=? AND status='pending'").bind(orderId));
        await env.DB.batch(batch);
      } else {
        await env.DB.prepare(
          "UPDATE payments SET status='approved',provider_payment_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?"
        ).bind(transactionId,pay.id).run();
      }
    }
  } else if (status === "refunded") {
    // A devolução física deve ser inspecionada antes de reintegrar o estoque.
    await env.DB.batch([
      env.DB.prepare("UPDATE orders SET status='refunded',payment_status='refunded',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(orderId),
      env.DB.prepare("UPDATE payments SET status='refunded',provider_payment_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(transactionId,pay.id),
      env.DB.prepare("UPDATE order_delivery_groups SET status='exception',updated_at=CURRENT_TIMESTAMP WHERE order_id=?").bind(orderId)
    ]);
  } else if (status === "processed" && detail === "partially_refunded") {
    await env.DB.batch([
      env.DB.prepare("UPDATE orders SET status='paid',payment_status='paid',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(orderId),
      env.DB.prepare("UPDATE payments SET status='partially_refunded',provider_payment_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(transactionId,pay.id)
    ]);
  } else if (["failed","canceled"].includes(status)) {
    const transition = await env.DB.prepare(`UPDATE orders
      SET status='payment_failed',payment_status=?,updated_at=CURRENT_TIMESTAMP
      WHERE id=? AND payment_status NOT IN ('paid','refunded','charged_back','expired')`)
      .bind(status === "canceled" ? "cancelled" : "failed",orderId).run();
    if (transition.meta?.changes) {
      const items = await env.DB.prepare(
        "SELECT variant_id,quantity FROM order_items WHERE order_id=?"
      ).bind(orderId).all();
      const batch = (items.results || []).map(item => env.DB.prepare(
        "UPDATE product_variants SET reserved_quantity=MAX(0,reserved_quantity-?) WHERE id=?"
      ).bind(item.quantity,item.variant_id));
      batch.push(env.DB.prepare(
        "UPDATE payments SET status=?,provider_payment_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?"
      ).bind(status === "canceled" ? "cancelled" : "rejected",transactionId,pay.id));
      batch.push(env.DB.prepare("UPDATE order_delivery_groups SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE order_id=? AND status='pending'").bind(orderId));
      await env.DB.batch(batch);
    } else {
      await env.DB.prepare(
        "UPDATE payments SET status=?,provider_payment_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?"
      ).bind(status,transactionId,pay.id).run();
      await env.DB.prepare("UPDATE order_delivery_groups SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE order_id=? AND status='pending'").bind(orderId).run();
    }
  } else {
    await env.DB.prepare(
      "UPDATE payments SET status=?,provider_payment_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?"
    ).bind(status,transactionId,pay.id).run();
  }
  await env.DB.prepare(`INSERT OR IGNORE INTO payment_events
    (id,payment_id,provider_event_id,event_type,payload_json,processed_at)
    VALUES(?,?,?,?,?,CURRENT_TIMESTAMP)`).bind(
      randomId(),pay.id,providerEventId,`order.${status}`,
      JSON.stringify({id:mpOrder.id,status:mpOrder.status,status_detail:mpOrder.status_detail,
        transaction_id:transactionId,payment_card:paymentCard})
    ).run();
  // Dispara a integração CJ somente após confirmação consultada na API oficial do Mercado Pago.
  // O processo é idempotente e não é iniciado para pedidos expirados, cancelados ou estornados.
  if(status==="processed"&&detail==="accredited"){
    const paid=await env.DB.prepare("SELECT payment_status FROM orders WHERE id=?").bind(orderId).first();
    if(paid?.payment_status==="paid")await submitPaidCjFulfillments(env,orderId);
  }
}

function getMelhorEnvioSandboxUrl(env){
  // Endpoint fixo do Sandbox como padrão: evita exigir uma variável redundante
  // no Preview, mantendo a validação estrita de host e caminho logo abaixo.
  const configured=String(env.MELHORENVIO_API_URL||"https://sandbox.melhorenvio.com.br/api/v2/me/shipment/calculate").trim();
  try{
    const target=new URL(configured);
    if(target.protocol!=="https:" ||
      target.hostname!=="sandbox.melhorenvio.com.br" ||
      target.pathname!=="/api/v2/me/shipment/calculate" ||
      target.search || target.hash)return null;
    return target.toString();
  }catch{return null;}
}


// Melhor Envio OAuth2 — tokens criptografados no D1 (AES-GCM).
// Credenciais do aplicativo e chave de criptografia permanecem em Secrets do Cloudflare.
function meBase(env) {
  const configured=String(env.MELHORENVIO_BASE_URL||"https://sandbox.melhorenvio.com.br").trim();
  try { const u=new URL(configured); if(u.protocol!=="https:"||u.hostname!=="sandbox.melhorenvio.com.br") return null; return u.origin; } catch { return null; }
}
function meCallbackUrl(request) { return `${new URL(request.url).origin}/api/melhor-envio/oauth/callback`; }
function bytesFromB64(value) { const s=String(value||"").replace(/-/g,"+").replace(/_/g,"/"); return Uint8Array.from(atob(s+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0)); }
function b64FromBytes(value) { return btoa(String.fromCharCode(...new Uint8Array(value))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,""); }
async function meCryptoKey(env) {
  const raw=String(env.MELHORENVIO_TOKEN_ENCRYPTION_KEY||"");
  let bytes;
  try { bytes=bytesFromB64(raw); } catch {}
  if(!bytes||bytes.length!==32) throw new Error("MELHORENVIO_TOKEN_ENCRYPTION_KEY deve conter 32 bytes em Base64URL.");
  return crypto.subtle.importKey("raw",bytes,{name:"AES-GCM"},false,["encrypt","decrypt"]);
}
async function meEncrypt(env,value) {
  const iv=crypto.getRandomValues(new Uint8Array(12)), key=await meCryptoKey(env);
  const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,enc.encode(String(value)));
  return `${b64FromBytes(iv)}.${b64FromBytes(cipher)}`;
}
async function meDecrypt(env,value) {
  const [ivText,dataText]=String(value||"").split(".");
  if(!ivText||!dataText) throw new Error("Token Melhor Envio criptografado inválido.");
  const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:bytesFromB64(ivText)},await meCryptoKey(env),bytesFromB64(dataText));
  return new TextDecoder().decode(plain);
}
async function wogPiiCryptoKey(env) {
  let bytes;
  try { bytes=bytesFromB64(String(env.WOG_PII_ENCRYPTION_KEY||"")); } catch {}
  if(!bytes||bytes.length!==32) throw new Error("WOG_PII_ENCRYPTION_KEY deve conter 32 bytes em Base64URL.");
  return crypto.subtle.importKey("raw",bytes,{name:"AES-GCM"},false,["encrypt","decrypt"]);
}
async function wogPiiEncrypt(env,value) {
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},await wogPiiCryptoKey(env),enc.encode(String(value)));
  return `${b64FromBytes(iv)}.${b64FromBytes(cipher)}`;
}
async function wogPiiDecrypt(env,value) {
  const [ivText,dataText]=String(value||"").split(".");
  if(!ivText||!dataText) throw new Error("Documento fiscal criptografado inválido.");
  const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:bytesFromB64(ivText)},await wogPiiCryptoKey(env),bytesFromB64(dataText));
  return new TextDecoder().decode(plain);
}
async function meTokenRow(env) {
  return env.DB.prepare("SELECT access_token_enc,refresh_token_enc,expires_at FROM integration_credentials WHERE provider='melhor_envio' AND environment='sandbox'").first();
}
async function meStoreTokens(env,data) {
  if(!data?.access_token||!data?.refresh_token) throw new Error("Resposta OAuth do Melhor Envio não contém os tokens esperados.");
  const access=await meEncrypt(env,data.access_token), refresh=await meEncrypt(env,data.refresh_token);
  const expires=new Date(Date.now()+Math.max(60,Number(data.expires_in)||2592000)*1000).toISOString();
  await env.DB.prepare(`INSERT INTO integration_credentials(provider,environment,access_token_enc,refresh_token_enc,expires_at,updated_at)
    VALUES('melhor_envio','sandbox',?,?,?,CURRENT_TIMESTAMP)
    ON CONFLICT(provider,environment) DO UPDATE SET access_token_enc=excluded.access_token_enc,
    refresh_token_enc=excluded.refresh_token_enc,expires_at=excluded.expires_at,updated_at=CURRENT_TIMESTAMP`)
    .bind(access,refresh,expires).run();
}
async function meOAuthTokenRequest(env,payload) {
  const base=meBase(env);
  if(!base||!env.MELHORENVIO_CLIENT_ID||!env.MELHORENVIO_CLIENT_SECRET||!env.MELHORENVIO_REDIRECT_URI)
    throw new Error("Configure os Secrets OAuth do Melhor Envio Sandbox.");
  const form=new URLSearchParams({...payload,client_id:String(env.MELHORENVIO_CLIENT_ID),client_secret:String(env.MELHORENVIO_CLIENT_SECRET),redirect_uri:String(env.MELHORENVIO_REDIRECT_URI)});
  const response=await fetch(`${base}/oauth/token`,{method:"POST",headers:{"Accept":"application/json","Content-Type":"application/x-www-form-urlencoded","User-Agent":"WOG COMPUTER (comercial@wogcomputer.com.br)"},body:form.toString()});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) { console.error("[WOG] OAuth Melhor Envio recusado:",response.status,data?.message||data?.error||""); throw new Error("O Melhor Envio não autorizou a conexão. Confira Client ID, Secret e callback cadastrado."); }
  return data;
}
async function getMelhorEnvioAccessToken(env) {
  // No Sandbox, permite priorizar o token de teste gerado no painel do Melhor Envio.
  // Se não houver token direto configurado, mantém o fluxo OAuth com tokens criptografados no D1.
  const directToken=String(env.MELHORENVIO_TOKEN||"").trim();
  if(directToken) return directToken;

  const row=await meTokenRow(env).catch(()=>null);
  if(!row) return null;
  const expiry=Date.parse(row.expires_at||"");
  if(Number.isFinite(expiry)&&expiry>Date.now()+5*60*1000) return meDecrypt(env,row.access_token_enc);
  const refresh=await meDecrypt(env,row.refresh_token_enc);
  const data=await meOAuthTokenRequest(env,{grant_type:"refresh_token",refresh_token:refresh});
  await meStoreTokens(env,data);
  return data.access_token;
}
async function meApi(env,path,options={}) {
  const base=meBase(env); if(!base) throw new Error("Ambiente Melhor Envio não está configurado para Sandbox.");
  const token=await getMelhorEnvioAccessToken(env); if(!token) throw new Error("Melhor Envio ainda não está autorizado. Conecte o aplicativo no painel.");
  const response=await fetch(`${base}/api/v2/me/${path}`,{...options,headers:{
    "Authorization":`Bearer ${token}`,"Accept":"application/json","Content-Type":"application/json",
    "User-Agent":"WOG COMPUTER (comercial@wogcomputer.com.br)",...(options.headers||{})
  }});
  const data=await response.json().catch(()=>null);
  if(response.status===401) {
    const error=new Error("Autorização Melhor Envio expirada ou revogada. Reconecte o aplicativo.");
    error.providerHttpStatus=401;
    throw error;
  }
  if(!response.ok) {
    console.error("[WOG] Melhor Envio API:",path,response.status,data?.message||data);
    const error=new Error(`Melhor Envio retornou HTTP ${response.status}. Confira os dados do envio e as permissões concedidas.`);
    error.providerHttpStatus=response.status;
    throw error;
  }
  return data;
}

function meLocalShipmentStatus(providerStatus){
  const status=String(providerStatus||"").toLowerCase();
  return ({
    created:"creating",pending:"in_cart",released:"purchased",generated:"generated",
    received:"received",posted:"posted",delivered:"delivered",paid:"purchased",purchased:"purchased",cancelled:"cancelled",
    undelivered:"undelivered",paused:"paused",suspended:"suspended"
  })[status]||null;
}
function meShipmentRank(status){
  return ({
    creating:0,creation_error:0,in_cart:1,checkout_error:1,checkout_processing:2,
    checkout_pending_confirmation:2,checkout_unknown:2,purchased:3,generating:4,
    generated:5,printed:5,received:6,posted:7,undelivered:7,paused:7,suspended:7,
    delivered:8,cancelled:-1
  })[String(status||"").toLowerCase()]??-1;
}
function meShipmentStatusIsStale(currentStatus,nextStatus){
  if(currentStatus==="cancelled"&&nextStatus!=="cancelled") return true;
  if(nextStatus==="cancelled") return currentStatus==="delivered";
  const currentRank=meShipmentRank(currentStatus),nextRank=meShipmentRank(nextStatus);
  return currentRank>=0&&nextRank>=0&&nextRank<currentRank;
}


const CUSTOMER_SESSION_DAYS = 30;
const CUSTOMER_COOKIE = "wog_customer";
const CUSTOMER_PRIVACY_VERSION = "2026-12-21";
const CUSTOMER_TERMS_VERSION = "2026-12-21";
function customerCookie(value,maxAge){
  return `${CUSTOMER_COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
function validBirthDate(value){
  if(!value)return true;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const d=new Date(value+"T00:00:00Z");
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value&&value<new Date().toISOString().slice(0,10);
}
async function customerIpHash(request){return sha256(`${clientIp(request)}|wog-customer-auth`);}
async function customerLoginAllowed(env,request){
  const key=await customerIpHash(request),now=Math.floor(Date.now()/1000);
  const row=await env.DB.prepare("SELECT attempts,window_started,blocked_until FROM customer_auth_attempts WHERE ip_hash=?").bind(key).first();
  return !row||(row.blocked_until<=now&&(row.window_started<=now-900||row.attempts<8));
}
async function customerRecordFailure(env,request){
  const key=await customerIpHash(request),now=Math.floor(Date.now()/1000);
  const row=await env.DB.prepare("SELECT attempts,window_started FROM customer_auth_attempts WHERE ip_hash=?").bind(key).first();
  const attempts=row&&row.window_started>now-900?row.attempts+1:1;
  await env.DB.prepare(`INSERT INTO customer_auth_attempts(ip_hash,attempts,window_started,blocked_until)
    VALUES(?,?,?,?) ON CONFLICT(ip_hash) DO UPDATE SET attempts=excluded.attempts,
    window_started=excluded.window_started,blocked_until=excluded.blocked_until`)
    .bind(key,attempts,now,attempts>=8?now+900:0).run();
}
async function customerClearFailures(env,request){
  await env.DB.prepare("DELETE FROM customer_auth_attempts WHERE ip_hash=?").bind(await customerIpHash(request)).run();
}
async function currentCustomer(request,env){
  const raw=(request.headers.get("Cookie")||"").split(";").map(x=>x.trim())
    .find(x=>x.startsWith(`${CUSTOMER_COOKIE}=`))?.slice(CUSTOMER_COOKIE.length+1);
  if(!raw||raw.length<32)return null;
  return await env.DB.prepare(`SELECT a.id AS account_id,a.customer_id,a.email_normalized AS email,
      a.birth_date,a.phone_verified_at,a.email_marketing_consent,a.whatsapp_marketing_consent,
      c.name,c.phone,c.status AS customer_status,s.id AS session_id
    FROM customer_sessions s JOIN customer_accounts a ON a.id=s.customer_account_id
    JOIN customers c ON c.id=a.customer_id
    WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>?
      AND a.status='active'`).bind(await sha256(raw),new Date().toISOString()).first();
}
async function createCustomerSession(env,accountId){
  const token=b64url(crypto.getRandomValues(new Uint8Array(32)));
  const expires=new Date(Date.now()+CUSTOMER_SESSION_DAYS*86400000).toISOString();
  await env.DB.prepare("INSERT INTO customer_sessions(id,customer_account_id,token_hash,expires_at) VALUES(?,?,?,?)")
    .bind(randomId(),accountId,await sha256(token),expires).run();
  await env.DB.prepare("UPDATE customer_accounts SET last_login_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?")
    .bind(accountId).run();
  return token;
}

async function getStoreCart(request,env,customer){
  const cookieHeader=request.headers.get("Cookie")||"";
  let guestToken=cookieHeader.split(";").map(x=>x.trim()).find(x=>x.startsWith("wog_cart="))?.slice(9)||"";
  let setCookie=null,cart=null;
  if(customer){
    cart=await env.DB.prepare("SELECT id FROM carts WHERE customer_id=? AND status='open' ORDER BY updated_at DESC LIMIT 1").bind(customer.customer_id).first();
    if(!cart){const id=randomId();await env.DB.prepare("INSERT INTO carts(id,customer_id,status) VALUES(?,?,'open')").bind(id,customer.customer_id).run();cart={id};}
    if(guestToken.length>=32){
      const guestHash=await sha256(guestToken);
      const guest=await env.DB.prepare("SELECT id FROM carts WHERE session_key_hash=? AND status='open' LIMIT 1").bind(guestHash).first();
      if(guest&&guest.id!==cart.id){
        const {results=[]}=await env.DB.prepare("SELECT variant_id,quantity FROM cart_items WHERE cart_id=?").bind(guest.id).all();
        const merge=[...results.map(x=>env.DB.prepare(`INSERT INTO cart_items(id,cart_id,variant_id,quantity) VALUES(?,?,?,?)
          ON CONFLICT(cart_id,variant_id) DO UPDATE SET quantity=MIN(20,cart_items.quantity+excluded.quantity)`)
          .bind(randomId(),cart.id,x.variant_id,x.quantity)),
          env.DB.prepare("UPDATE carts SET status='merged',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(guest.id)];
        if(merge.length)await env.DB.batch(merge);
      }
    }
  }else{
    if(!/^[A-Za-z0-9_-]{32,100}$/.test(guestToken)){
      guestToken=b64url(crypto.getRandomValues(new Uint8Array(32)));
      setCookie=`wog_cart=${guestToken}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`;
    }
    const key=await sha256(guestToken);
    cart=await env.DB.prepare("SELECT id FROM carts WHERE session_key_hash=? AND status='open' LIMIT 1").bind(key).first();
    if(!cart){const id=randomId();await env.DB.prepare("INSERT INTO carts(id,session_key_hash,status) VALUES(?,?,'open')").bind(id,key).run();cart={id};}
  }
  await env.DB.prepare("UPDATE carts SET updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(cart.id).run();
  return {id:cart.id,setCookie};
}
async function readStoreCart(env,cartId){
  const {results=[]}=await env.DB.prepare(`SELECT ci.variant_id AS variantId,ci.quantity,
    p.name,p.slug,v.sku,v.price_cents AS priceCents,v.sale_price_cents AS salePriceCents,
    v.stock_quantity AS stockQuantity,v.reserved_quantity AS reservedQuantity,
    CASE WHEN v.is_active=1 AND p.status='ativo' AND (v.stock_quantity-v.reserved_quantity)>=ci.quantity THEN 1 ELSE 0 END AS available,
    (SELECT image_url FROM product_images i WHERE i.product_id=p.id ORDER BY sort_order,i.id LIMIT 1) AS imageUrl
    FROM cart_items ci JOIN product_variants v ON v.id=ci.variant_id
    JOIN products p ON p.id=v.product_id WHERE ci.cart_id=? ORDER BY ci.rowid`).bind(cartId).all();
  return results;
}

async function sendCustomerEmail(env,{to,subject,text,html}){
  if(!env.RESEND_API_KEY||!env.WOG_EMAIL_FROM)return {configured:false};
  const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{
    "Authorization":`Bearer ${env.RESEND_API_KEY}`,"Content-Type":"application/json"
  },body:JSON.stringify({from:env.WOG_EMAIL_FROM,to:[to],subject,text,html})});
  if(!response.ok){const detail=await response.text().catch(()=> "");console.error("[WOG] Resend:",response.status,detail.slice(0,300));return {configured:true,sent:false};}
  return {configured:true,sent:true};
}
async function issueCustomerEmailVerification(env,accountId,email,request){
  await env.DB.prepare("UPDATE customer_email_verifications SET used_at=CURRENT_TIMESTAMP WHERE customer_account_id=? AND used_at IS NULL").bind(accountId).run();
  const token=b64url(crypto.getRandomValues(new Uint8Array(32))),id=randomId();
  await env.DB.prepare("INSERT INTO customer_email_verifications(id,customer_account_id,token_hash,expires_at) VALUES(?,?,?,datetime('now','+24 hours'))")
    .bind(id,accountId,await sha256(token)).run();
  const link=new URL("/minha-conta/verificar-email/",request.url);link.searchParams.set("token",token);
  const result=await sendCustomerEmail(env,{to:email,subject:"Confirme seu e-mail — WOG COMPUTER",
    text:`Para confirmar seu endereço de e-mail, acesse este link em até 24 horas: ${link.toString()} Se você não criou uma conta na WOG COMPUTER, ignore esta mensagem.`,
    html:`<div style="font-family:Arial,sans-serif;line-height:1.6;color:#10243a"><h2>Confirme seu e-mail</h2><p>Para ativar o acesso à sua conta WOG COMPUTER, confirme seu endereço de e-mail.</p><p><a href="${link.toString()}" style="display:inline-block;padding:12px 20px;background:#c99a43;color:#172536;text-decoration:none;font-weight:bold;border-radius:6px">Confirmar meu e-mail</a></p><p>O link expira em 24 horas. Se você não criou esta conta, ignore esta mensagem.</p></div>`});
  return result;
}
function normalizePhoneE164(value){
  let digits=String(value||"").replace(/\D/g,"");
  if(digits.startsWith("00"))digits=digits.slice(2);
  if(digits.length===10||digits.length===11)digits="55"+digits;
  if(digits.length<12||digits.length>15||!digits.startsWith("55"))return null;
  return "+"+digits;
}
async function sendCustomerWhatsAppOtp(env,to,code){
  if(!env.WHATSAPP_ACCESS_TOKEN||!env.WHATSAPP_PHONE_NUMBER_ID||!env.WHATSAPP_AUTH_TEMPLATE)return {configured:false};
  const graphVersion=String(env.WHATSAPP_GRAPH_VERSION||"v27.0");
  const endpoint=`https://graph.facebook.com/${graphVersion}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  const response=await fetch(endpoint,{method:"POST",headers:{
    "Authorization":`Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,"Content-Type":"application/json"
  },body:JSON.stringify({messaging_product:"whatsapp",to:to.replace("+",""),type:"template",
    template:{name:env.WHATSAPP_AUTH_TEMPLATE,language:{code:env.WHATSAPP_TEMPLATE_LANGUAGE||"pt_BR"},
      components:[{type:"body",parameters:[{type:"text",text:code}]},
        {type:"button",sub_type:"url",index:"0",parameters:[{type:"text",text:code}]}]}})});
  if(!response.ok){const detail=await response.text().catch(()=> "");console.error("[WOG] WhatsApp Cloud API:",response.status,detail.slice(0,300));return {configured:true,sent:false};}
  return {configured:true,sent:true};
}

async function ingestWhatsAppCrmPayload(env,payload){
  let inbound=0,statusUpdates=0;
  for(const entry of payload.entry||[]){
    for(const change of entry.changes||[]){
      if(change.field!=="messages")continue;
      const value=change.value||{};
      const profile=value.contacts?.[0]?.profile?.name||"";
      for(const msg of value.messages||[]){
        const phone=String(msg.from||"").replace(/\D/g,"");
        if(!/^\d{10,15}$/.test(phone))continue;
        const phoneE164="+"+phone;
        const timestamp=Number(msg.timestamp||0);
        const occurredAt=Number.isFinite(timestamp)&&timestamp>0?new Date(timestamp*1000).toISOString():new Date().toISOString();
        const messageType=String(msg.type||"unknown").slice(0,40);
        const body=messageType==="text"?String(msg.text?.body||"").slice(0,4000):messageType==="button"?String(msg.button?.text||"").slice(0,4000):messageType==="interactive"?String(msg.interactive?.button_reply?.title||msg.interactive?.list_reply?.title||"").slice(0,4000):"";
        await env.DB.prepare(`INSERT INTO crm_contacts(id,phone_e164,wa_id,display_name,profile_name,last_inbound_at)
          VALUES(?,?,?,?,?,?) ON CONFLICT(phone_e164) DO UPDATE SET
          wa_id=excluded.wa_id,display_name=CASE WHEN excluded.display_name<>'' THEN excluded.display_name ELSE crm_contacts.display_name END,
          profile_name=CASE WHEN excluded.profile_name<>'' THEN excluded.profile_name ELSE crm_contacts.profile_name END,
          last_inbound_at=excluded.last_inbound_at,updated_at=CURRENT_TIMESTAMP`)
          .bind(randomId(),phoneE164,phone,String(profile||phone),String(profile||""),occurredAt).run();
        const contact=await env.DB.prepare("SELECT id,customer_id FROM crm_contacts WHERE phone_e164=?").bind(phoneE164).first();
        if(!contact)continue;
        if(!contact.customer_id){
          const customer=await env.DB.prepare("SELECT id FROM customers WHERE replace(replace(replace(replace(phone,'+',''),' ',''),'-',''),'(','') LIKE ? ORDER BY created_at DESC LIMIT 1")
            .bind("%"+phone.slice(-10)).first();
          if(customer)await env.DB.prepare("UPDATE crm_contacts SET customer_id=? WHERE id=? AND customer_id IS NULL").bind(customer.id,contact.id).run();
        }
        let conversation=await env.DB.prepare("SELECT id FROM crm_conversations WHERE contact_id=? AND channel='whatsapp' AND status<>'closed' ORDER BY updated_at DESC LIMIT 1").bind(contact.id).first();
        if(!conversation){
          const conversationId=randomId();
          await env.DB.prepare("INSERT INTO crm_conversations(id,contact_id,channel,status,last_message_at,last_inbound_at,window_expires_at,unread_count) VALUES(?,?,'whatsapp','open',?,?,?,0)")
            .bind(conversationId,contact.id,occurredAt,occurredAt,new Date(Date.parse(occurredAt)+24*60*60*1000).toISOString()).run();
          conversation={id:conversationId};
        }
        const inserted=await env.DB.prepare(`INSERT OR IGNORE INTO crm_messages
          (id,conversation_id,provider_message_id,direction,message_type,body,status,payload_json,provider_timestamp,created_at)
          VALUES(?,?,?,'inbound',?,?,'received',?,?,?)`)
          .bind(randomId(),conversation.id,String(msg.id||""),messageType,body,JSON.stringify(msg),occurredAt,occurredAt).run();
        if(inserted.meta?.changes){
          await env.DB.prepare("UPDATE crm_conversations SET last_message_at=?,last_inbound_at=?,window_expires_at=?,unread_count=unread_count+1,updated_at=CURRENT_TIMESTAMP WHERE id=?")
            .bind(occurredAt,occurredAt,new Date(Date.parse(occurredAt)+24*60*60*1000).toISOString(),conversation.id).run();
          inbound++;
        }
      }
      for(const status of value.statuses||[]){
        const stamp=Number(status.timestamp||0),at=Number.isFinite(stamp)&&stamp>0?new Date(stamp*1000).toISOString():new Date().toISOString();
        const state=String(status.status||"").toLowerCase();
        if(!["sent","delivered","read","failed"].includes(state))continue;
        const result=await env.DB.prepare(`UPDATE crm_messages SET status=?,
          sent_at=CASE WHEN ?='sent' THEN COALESCE(sent_at,?) ELSE sent_at END,
          delivered_at=CASE WHEN ?='delivered' THEN COALESCE(delivered_at,?) ELSE delivered_at END,
          read_at=CASE WHEN ?='read' THEN COALESCE(read_at,?) ELSE read_at END,
          error_code=CASE WHEN ?='failed' THEN ? ELSE error_code END
          WHERE provider_message_id=? AND direction='outbound'`)
          .bind(state,state,at,state,at,state,at,state,String(status.errors?.[0]?.code||""),String(status.id||"")).run();
        if(result.meta?.changes)statusUpdates+=result.meta.changes;
      }
    }
  }
  return {inbound,statusUpdates};
}

async function recordCustomerConsent(env,accountId,channel,given,request){
  await env.DB.prepare("INSERT INTO customer_consent_events(id,customer_account_id,channel,consent_given,source,notice_version,ip_hash) VALUES(?,?,?,?,?,?,?)")
    .bind(randomId(),accountId,channel,given?1:0,"customer-account",CUSTOMER_PRIVACY_VERSION,await customerIpHash(request)).run();
}

async function route(request, env) {
  if (!env.DB) return json({ error: "Banco D1 não configurado." }, 503);
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/?/, "").replace(/^\/+|\/+$/g, "");
  const method = request.method.toUpperCase();

  // Webhook oficial WhatsApp Business Platform.
  if(path==="whatsapp/webhook" && method==="GET"){
    const verifyToken=String(env.WHATSAPP_WEBHOOK_VERIFY_TOKEN||"");
    const mode=url.searchParams.get("hub.mode")||"";
    const supplied=url.searchParams.get("hub.verify_token")||"";
    const challenge=url.searchParams.get("hub.challenge")||"";
    if(!verifyToken||mode!=="subscribe"||!challenge||!timingSafeEqual(supplied,verifyToken))
      return new Response("Webhook verification failed.",{status:403,headers:{"content-type":"text/plain; charset=utf-8"}});
    return new Response(challenge,{status:200,headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store"}});
  }
  if(path==="whatsapp/webhook" && method==="POST"){
    const appSecret=String(env.META_APP_SECRET||"");
    if(!appSecret)return json({error:"Webhook WhatsApp não configurado."},503);
    const raw=await request.text();
    if(raw.length>1000000)return json({error:"Payload excede o limite permitido."},413);
    const signature=String(request.headers.get("x-hub-signature-256")||"");
    const supplied=signature.startsWith("sha256=")?signature.slice(7):"";
    const expected=await hmacHex(appSecret,raw);
    if(!supplied||!timingSafeEqual(supplied.toLowerCase(),expected))
      return json({error:"Assinatura do webhook inválida."},401);
    let payload;
    try{payload=JSON.parse(raw)}catch{return json({error:"Payload JSON inválido."},400)}
    if(payload?.object!=="whatsapp_business_account"||!Array.isArray(payload?.entry))
      return json({error:"Evento WhatsApp inválido."},400);
    const eventId=await sha256(raw);
    const wabaId=text(payload.entry[0]?.id,80)||null;
    const changes=payload.entry.flatMap(entry=>Array.isArray(entry?.changes)?entry.changes:[]);
    const eventTypes=[...new Set(changes.map(change=>text(change?.field,80)).filter(Boolean))].join(",");
    const phoneNumberId=text(changes.find(change=>change?.value?.metadata?.phone_number_id)?.value?.metadata?.phone_number_id,80)||null;
    await env.DB.prepare(`INSERT OR IGNORE INTO whatsapp_webhook_events
      (id,waba_id,phone_number_id,event_type,payload_json) VALUES(?,?,?,?,?)`)
      .bind(eventId,wabaId,phoneNumberId,eventTypes||"unknown",raw).run();
    const crm=await ingestWhatsAppCrmPayload(env,payload);
    return json({received:true,crm});
  }

  // Callback OAuth2 público: state de uso único, tokens criptografados no D1.
  if(path==="melhor-envio/oauth/callback" && method==="GET"){
    const code=url.searchParams.get("code"), state=url.searchParams.get("state"), oauthError=url.searchParams.get("error");
    if(oauthError) return new Response("Autorização do Melhor Envio não concluída. Volte ao painel administrativo e tente novamente.",{status:400,headers:{"content-type":"text/plain; charset=utf-8"}});
    if(!code||!state) return new Response("Retorno OAuth inválido.",{status:400});
    try{
      const stateHash=await sha256(state);
      const stateRow=await env.DB.prepare("SELECT id,expires_at FROM oauth_states WHERE provider='melhor_envio' AND state_hash=? AND used_at IS NULL").bind(stateHash).first();
      if(!stateRow||Date.parse(stateRow.expires_at)<=Date.now()) return new Response("Solicitação OAuth expirada. Inicie a conexão novamente pelo painel.",{status:400});
      const stateClaim=await env.DB.prepare("UPDATE oauth_states SET used_at=CURRENT_TIMESTAMP WHERE id=? AND used_at IS NULL AND expires_at>CURRENT_TIMESTAMP").bind(stateRow.id).run();
      if(!stateClaim.meta?.changes) return new Response("Solicitação OAuth já utilizada ou expirada. Inicie a conexão novamente pelo painel.",{status:400});
      const redirectUri=String(env.MELHORENVIO_REDIRECT_URI||"");
      if(!redirectUri||redirectUri!==meCallbackUrl(request)) return new Response("Callback divergente. O endereço cadastrado no aplicativo deve ser idêntico ao callback do ambiente.",{status:400});
      const tokens=await meOAuthTokenRequest(env,{grant_type:"authorization_code",code});
      await meStoreTokens(env,tokens);
      return Response.redirect(`${new URL(request.url).origin}/admin/?melhor_envio=connected`,303);
    }catch(error){
      console.error("[WOG] Callback OAuth Melhor Envio:",error?.message||error);
      return new Response("Não foi possível concluir a autorização. Confira os Secrets e os logs do Cloudflare.",{status:502});
    }
  }

  // Webhook público Melhor Envio: valida assinatura HMAC-SHA256 do corpo bruto.
  if(path==="melhor-envio/webhook" && method==="POST"){
    const secret=String(env.MELHORENVIO_CLIENT_SECRET||"");
    if(!secret) return json({error:"Webhook Melhor Envio não configurado."},503);
    const raw=await request.text();
    const signature=String(request.headers.get("x-me-signature")||"").trim();
    const expected=await hmacBase64(secret,raw);
    const expectedHex=await hmacHex(secret,raw);
    if(!signature || (!timingSafeEqual(signature,expected) && !timingSafeEqual(signature.toLowerCase(),expectedHex)))
      return json({error:"Assinatura do webhook inválida."},401);
    let event; try{event=JSON.parse(raw)}catch{return json({error:"Payload do webhook inválido."},400)}
    const providerId=text(event?.data?.id,120), eventName=text(event?.event,80), providerStatus=text(event?.data?.status||eventName.split(".").pop(),60).toLowerCase();
    if(!providerId||!eventName.startsWith("order.")) return json({error:"Evento de etiqueta inválido."},400);
    const shipment=await env.DB.prepare("SELECT id,order_id,provider_order_status,tracking_code,status FROM shipments WHERE provider_order_id=? LIMIT 1").bind(providerId).first();
    if(!shipment) return json({ok:true,ignored:true,message:"Etiqueta ainda não vinculada à base local."});
    const localStatus=meLocalShipmentStatus(providerStatus);
    if(!localStatus) return json({error:"Status do Melhor Envio não reconhecido."},422);
    const eventId=await sha256(raw);
    await env.DB.prepare("INSERT OR IGNORE INTO tracking_events(id,shipment_id,status,description,occurred_at) VALUES(?,?,?,?,?)")
      .bind(eventId,shipment.id,localStatus,eventName,event?.data?.[providerStatus+"_at"]||event?.data?.created_at||new Date().toISOString()).run();
    // Webhooks podem chegar fora de ordem. Nunca regredir uma etiqueta já avançada.
    if(meShipmentStatusIsStale(shipment.status,localStatus))
      return json({ok:true,ignored:true,reason:"stale_event",currentStatus:shipment.status});
    const tracking=String(event?.data?.tracking||"");
    const trackingUrl=String(event?.data?.tracking_url||"");
    const shipmentUpdate=await env.DB.prepare(`UPDATE shipments SET provider_order_status=?,status=?,tracking_code=COALESCE(NULLIF(?,''),tracking_code),tracking_url=COALESCE(NULLIF(?,''),tracking_url),
      label_purchased_at=CASE WHEN ?='released' THEN COALESCE(label_purchased_at,?) ELSE label_purchased_at END,
      label_generated_at=CASE WHEN ?='generated' THEN COALESCE(label_generated_at,?) ELSE label_generated_at END,
      shipped_at=CASE WHEN ?='posted' THEN COALESCE(shipped_at,?) ELSE shipped_at END,
      delivered_at=CASE WHEN ?='delivered' THEN COALESCE(delivered_at,?) ELSE delivered_at END,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status=?`)
      .bind(providerStatus,localStatus,tracking,trackingUrl,
        providerStatus,event?.data?.paid_at||new Date().toISOString(),
        providerStatus,event?.data?.generated_at||new Date().toISOString(),
        providerStatus,event?.data?.posted_at||new Date().toISOString(),
        providerStatus,event?.data?.delivered_at||new Date().toISOString(),shipment.id,shipment.status).run();
    if(!shipmentUpdate.meta?.changes) return json({ok:true,ignored:true,reason:"concurrent_update"});
    await env.DB.prepare("UPDATE orders SET shipping_status=?,status=CASE WHEN ?='delivered' THEN 'delivered' WHEN ?='posted' AND payment_status='paid' THEN 'shipped' ELSE status END,updated_at=CURRENT_TIMESTAMP WHERE id=?")
      .bind(localStatus,providerStatus,providerStatus,shipment.order_id).run();
    return json({ok:true});
  }

  // Webhooks são chamadas servidor-servidor e normalmente não enviam Origin.
  // Todas as demais mutações continuam protegidas por validação de mesma origem.
  const isMercadoPagoWebhook = path === "payments/mercadopago/webhook" && method === "POST";
  const isMelhorEnvioWebhook = path === "melhor-envio/webhook" && method === "POST";
  const isWhatsAppWebhook = path === "whatsapp/webhook" && method === "POST";
  if (["POST","PUT","PATCH","DELETE"].includes(method) && !isMercadoPagoWebhook && !isMelhorEnvioWebhook && !isWhatsAppWebhook && !sameOrigin(request))
    return json({ error: "Origem da solicitação não autorizada." }, 403);

  if (path === "admin/status" && method === "GET") {
    const row = await env.DB.prepare("SELECT COUNT(*) AS total FROM admin_users").first();
    return json({ setupRequired: (row?.total || 0) === 0 });
  }

  if (path === "admin/bootstrap" && method === "POST") {
    const body = await requireBody(request);
    return body ? ensureBootstrap(env, request, body) : json({ error: "JSON inválido." }, 400);
  }

  if (path === "admin/login" && method === "POST") {
    const body = await requireBody(request);
    if (!body) return json({ error: "JSON inválido." }, 400);
    if (!await loginAllowed(env, request)) return json({ error: "Muitas tentativas. Aguarde 15 minutos." }, 429, { "retry-after": "900" });
    const email = text(body.email, 190).toLowerCase(), password = String(body.password || "");
    const user = await env.DB.prepare("SELECT * FROM admin_users WHERE email=? LIMIT 1").bind(email).first();
    if (!user || user.status !== "active" || !await verifyPassword(password, user.password_hash)) {
      await recordFailure(env, request);
      return json({ error: "E-mail ou senha inválidos." }, 401);
    }
    await clearFailures(env, request);
    const token = await createSession(env, user, request);
    return json({ ok: true, user: { id: user.id, email: user.email, fullName: user.full_name } },
      200, { "set-cookie": cookie(token, SESSION_HOURS * 3600) });
  }



  if(path==="customer/account/password-reset/request" && method==="POST"){
    const body=await requireBody(request),email=text(body?.email,190).toLowerCase();
    if(!email||!/^\S+@\S+\.\S+$/.test(email))return json({error:"Informe um e-mail válido."},400);
    if(!env.RESEND_API_KEY||!env.WOG_EMAIL_FROM)
      return json({error:"A recuperação automática ainda depende da configuração do serviço de envio de e-mails. Entre em contato com a WOG COMPUTER."},503);
    const account=await env.DB.prepare("SELECT id FROM customer_accounts WHERE email_normalized=? AND status='active'").bind(email).first();
    if(account){
      const token=b64url(crypto.getRandomValues(new Uint8Array(32))),tokenHash=await sha256(token),id=randomId();
      await env.DB.prepare("UPDATE customer_password_resets SET used_at=CURRENT_TIMESTAMP WHERE customer_account_id=? AND used_at IS NULL").bind(account.id).run();
      await env.DB.prepare("INSERT INTO customer_password_resets(id,customer_account_id,token_hash,expires_at) VALUES(?,?,?,datetime('now','+30 minutes'))")
        .bind(id,account.id,tokenHash).run();
      const link=new URL("/minha-conta/redefinir-senha/",request.url);link.searchParams.set("token",token);
      const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{
        "Authorization":`Bearer ${env.RESEND_API_KEY}`,"Content-Type":"application/json"
      },body:JSON.stringify({from:env.WOG_EMAIL_FROM,to:[email],subject:"Redefinição de senha — WOG COMPUTER",
        text:`Recebemos uma solicitação para redefinir a senha da sua conta WOG COMPUTER. Acesse o link em até 30 minutos: ${link.toString()} Se você não solicitou, ignore esta mensagem.`})});
      if(!response.ok){
        await env.DB.prepare("UPDATE customer_password_resets SET used_at=CURRENT_TIMESTAMP WHERE id=?").bind(id).run();
        console.error("[WOG] Falha ao enviar redefinição de senha:",response.status);
        return json({error:"Não foi possível enviar o e-mail de recuperação. Tente novamente mais tarde."},502);
      }
    }
    return json({ok:true,message:"Se houver uma conta ativa com esse e-mail, enviaremos as instruções de recuperação."});
  }
  if(path==="customer/account/password-reset/confirm" && method==="POST"){
    const body=await requireBody(request),token=text(body?.token,180),password=String(body?.password||"");
    if(!token||password.length<10||password.length>128)return json({error:"Informe o código e uma nova senha com pelo menos 10 caracteres."},400);
    const tokenHash=await sha256(token),row=await env.DB.prepare(`SELECT r.id,r.customer_account_id FROM customer_password_resets r
      JOIN customer_accounts a ON a.id=r.customer_account_id
      WHERE r.token_hash=? AND r.used_at IS NULL AND r.expires_at>CURRENT_TIMESTAMP AND a.status='active'`).bind(tokenHash).first();
    if(!row)return json({error:"Link inválido ou expirado. Solicite uma nova recuperação."},400);
    await env.DB.batch([
      env.DB.prepare("UPDATE customer_accounts SET password_hash=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(await passwordHash(password),row.customer_account_id),
      env.DB.prepare("UPDATE customer_password_resets SET used_at=CURRENT_TIMESTAMP WHERE id=?").bind(row.id),
      env.DB.prepare("UPDATE customer_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE customer_account_id=? AND revoked_at IS NULL").bind(row.customer_account_id)
    ]);
    return json({ok:true,message:"Senha redefinida. Entre novamente com sua nova senha."});
  }


  if(path==="customer/account/email-verification/resend" && method==="POST"){
    const body=await requireBody(request),email=text(body?.email,190).toLowerCase(),password=String(body?.password||"");
    if(!email||!password)return json({error:"Informe e-mail e senha."},400);
    if(!await customerLoginAllowed(env,request))return json({error:"Muitas tentativas. Aguarde 15 minutos."},429,{"retry-after":"900"});
    const account=await env.DB.prepare("SELECT id,password_hash,status,email_verified_at FROM customer_accounts WHERE email_normalized=?").bind(email).first();
    if(!account||account.status!=="active"||!await verifyPassword(password,account.password_hash)){
      await customerRecordFailure(env,request);
      return json({ok:true,message:"Se os dados corresponderem a uma conta pendente, enviaremos um novo link de confirmação."});
    }
    if(account.email_verified_at)return json({ok:true,message:"Este e-mail já está confirmado. Você pode entrar na sua conta."});
    const result=await issueCustomerEmailVerification(env,account.id,email,request);
    if(!result.sent)return json({error:result.configured?"Não foi possível enviar o e-mail. Tente novamente mais tarde.":"O serviço de envio de e-mail ainda não está configurado."},503);
    return json({ok:true,message:"Novo link de confirmação enviado. Verifique sua caixa de entrada e spam."});
  }
  if(path==="customer/account/email-verification/request" && method==="POST"){
    const customer=await currentCustomer(request,env);
    if(!customer)return json({error:"Faça login para continuar."},401);
    const account=await env.DB.prepare("SELECT email_verified_at FROM customer_accounts WHERE id=?").bind(customer.account_id).first();
    if(account?.email_verified_at)return json({ok:true,message:"Seu e-mail já está confirmado."});
    const result=await issueCustomerEmailVerification(env,customer.account_id,customer.email,request);
    if(!result.sent)return json({error:result.configured?"Não foi possível enviar o e-mail. Tente novamente mais tarde.":"O envio de e-mail ainda não está configurado."},503);
    return json({ok:true,message:"Enviamos um novo link de confirmação para seu e-mail."});
  }
  if(path==="customer/account/email-change/request" && method==="POST"){
    const customer=await currentCustomer(request,env);if(!customer)return json({error:"Faça login para continuar."},401);
    const body=await requireBody(request),newEmail=text(body?.newEmail,190).toLowerCase(),password=String(body?.password||"");
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)||!password)return json({error:"Informe um novo e-mail válido e confirme sua senha."},400);
    const account=await env.DB.prepare("SELECT password_hash FROM customer_accounts WHERE id=?").bind(customer.account_id).first();
    if(!account||!await verifyPassword(password,account.password_hash))return json({error:"Senha incorreta. O e-mail não foi alterado."},403);
    if(newEmail===customer.email.toLowerCase())return json({error:"Este já é o e-mail atual da conta."},400);
    const duplicate=await env.DB.prepare("SELECT id FROM customer_accounts WHERE email_normalized=? AND id<>?").bind(newEmail,customer.account_id).first();
    if(duplicate)return json({error:"Este e-mail já está vinculado a outra conta."},409);
    const token=b64url(crypto.getRandomValues(new Uint8Array(32)));
    await env.DB.prepare("UPDATE customer_email_change_requests SET used_at=CURRENT_TIMESTAMP WHERE customer_account_id=? AND used_at IS NULL").bind(customer.account_id).run();
    await env.DB.prepare("INSERT INTO customer_email_change_requests(id,customer_account_id,new_email_normalized,token_hash,expires_at) VALUES(?,?,?,?,datetime('now','+24 hours'))")
      .bind(randomId(),customer.account_id,newEmail,await sha256(token)).run();
    const link=new URL("/minha-conta/verificar-email/",request.url);link.searchParams.set("token",token);link.searchParams.set("change","1");
    const sent=await sendCustomerEmail(env,{to:newEmail,subject:"Confirme seu novo e-mail — WOG COMPUTER",text:`Para confirmar a alteração do e-mail da sua conta WOG COMPUTER, acesse este link em até 24 horas: ${link.toString()} Se você não solicitou a alteração, ignore esta mensagem.`,html:`<p>Confirme o novo endereço de e-mail da sua conta WOG COMPUTER.</p><p><a href="${link.toString()}">Confirmar novo e-mail</a></p><p>O link expira em 24 horas.</p>`});
    if(!sent.sent)return json({error:sent.configured?"Não foi possível enviar a confirmação. Tente novamente mais tarde.":"O serviço de e-mail não está configurado."},503);
    return json({ok:true,message:"Enviamos um link de confirmação para o novo e-mail. O endereço atual continua válido até a confirmação."});
  }
  if(path==="customer/account/email-verification/confirm" && method==="POST"){
    const body=await requireBody(request),token=text(body?.token,180);
    if(!token)return json({error:"Link de confirmação inválido."},400);
    const tokenHash=await sha256(token);
    const change=await env.DB.prepare(`SELECT r.id,r.customer_account_id,r.new_email_normalized FROM customer_email_change_requests r
      JOIN customer_accounts a ON a.id=r.customer_account_id WHERE r.token_hash=? AND r.used_at IS NULL AND r.expires_at>CURRENT_TIMESTAMP AND a.status='active'`).bind(tokenHash).first();
    if(change){
      const duplicate=await env.DB.prepare("SELECT id FROM customer_accounts WHERE email_normalized=? AND id<>?").bind(change.new_email_normalized,change.customer_account_id).first();
      if(duplicate)return json({error:"Este e-mail já foi utilizado por outra conta. Solicite uma nova alteração."},409);
      await env.DB.batch([
        env.DB.prepare("UPDATE customer_accounts SET email_normalized=?,email_verified_at=CURRENT_TIMESTAMP,email_marketing_consent=0,email_consent_at=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(change.new_email_normalized,change.customer_account_id),
        env.DB.prepare("UPDATE customers SET email=?,updated_at=CURRENT_TIMESTAMP WHERE id=(SELECT customer_id FROM customer_accounts WHERE id=?)").bind(change.new_email_normalized,change.customer_account_id),
        env.DB.prepare("UPDATE customer_email_change_requests SET used_at=CURRENT_TIMESTAMP WHERE id=?").bind(change.id),
        env.DB.prepare("UPDATE customer_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE customer_account_id=? AND revoked_at IS NULL").bind(change.customer_account_id)
      ]);
      await recordCustomerConsent(env,change.customer_account_id,"email",false,request);
      return json({ok:true,message:"Novo e-mail confirmado. Entre novamente com o endereço atualizado."},200,{"set-cookie":customerCookie("",0)});
    }
    const row=await env.DB.prepare(`SELECT v.id,v.customer_account_id FROM customer_email_verifications v
      JOIN customer_accounts a ON a.id=v.customer_account_id
      WHERE v.token_hash=? AND v.used_at IS NULL AND v.expires_at>CURRENT_TIMESTAMP AND a.status='active'`).bind(tokenHash).first();
    if(!row)return json({error:"O link é inválido ou expirou. Solicite outro e-mail de confirmação."},400);
    await env.DB.batch([
      env.DB.prepare("UPDATE customer_accounts SET email_verified_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(row.customer_account_id),
      env.DB.prepare("UPDATE customer_email_verifications SET used_at=CURRENT_TIMESTAMP WHERE id=?").bind(row.id)
    ]);
    return json({ok:true,message:"E-mail confirmado com sucesso. Agora você já pode entrar na sua conta."});
  }
  if(path==="customer/account/phone-verification/request" && method==="POST"){
    const customer=await currentCustomer(request,env);
    if(!customer)return json({error:"Faça login para continuar."},401);
    const account=await env.DB.prepare("SELECT phone_verified_at FROM customer_accounts WHERE id=?").bind(customer.account_id).first();
    if(account?.phone_verified_at)return json({ok:true,message:"Seu WhatsApp já está confirmado."});
    return json({ok:false,verificationPending:true,
      message:"A confirmação do cadastro é feita pelo link enviado ao seu e-mail. A validação do telefone pelo WhatsApp está temporariamente suspensa e não impede o uso da sua conta."},202);
  }
  if(path==="customer/account/phone-verification/confirm" && method==="POST"){
    const customer=await currentCustomer(request,env);
    if(!customer)return json({error:"Faça login para continuar."},401);
    const body=await requireBody(request),code=text(body?.code,6);
    if(!/^\d{6}$/.test(code))return json({error:"Informe o código de seis dígitos."},400);
    const row=await env.DB.prepare(`SELECT id,phone_e164,code_hash,attempts FROM customer_phone_verifications
      WHERE customer_account_id=? AND verified_at IS NULL AND expires_at>CURRENT_TIMESTAMP
      ORDER BY created_at DESC LIMIT 1`).bind(customer.account_id).first();
    if(!row||row.attempts>=5)return json({error:"Código inválido ou expirado. Solicite outro código."},400);
    const hash=await sha256(customer.account_id+"|"+code);
    if(!timingSafeEqual(hash,row.code_hash)){
      await env.DB.prepare("UPDATE customer_phone_verifications SET attempts=attempts+1 WHERE id=?").bind(row.id).run();
      return json({error:"Código incorreto. Confira e tente novamente."},400);
    }
    const currentPhone=normalizePhoneE164(customer.phone);
    if(currentPhone!==row.phone_e164)return json({error:"O telefone foi alterado. Solicite um novo código."},409);
    await env.DB.batch([
      env.DB.prepare("UPDATE customer_phone_verifications SET verified_at=CURRENT_TIMESTAMP WHERE id=?").bind(row.id),
      env.DB.prepare("UPDATE customer_accounts SET phone_verified_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(customer.account_id)
    ]);
    return json({ok:true,message:"Número de WhatsApp confirmado com sucesso."});
  }

  // Área do Cliente — autenticação pública isolada das sessões administrativas.
  if(path==="customer/account/session" && method==="GET"){
    const customer=await currentCustomer(request,env);
    if(!customer)return json({authenticated:false});
    return json({authenticated:true,customer:{
      name:customer.name,email:customer.email,phone:customer.phone||"",
      birthDate:customer.birth_date||"",phoneVerified:!!customer.phone_verified_at,
      emailMarketingConsent:!!customer.email_marketing_consent,
      whatsappMarketingConsent:!!customer.whatsapp_marketing_consent
    }});
  }
  if(path==="customer/account/register" && method==="POST"){
    const body=await requireBody(request);
    if(!body)return json({error:"Dados inválidos."},400);
    const name=text(body.name,160),email=text(body.email,190).toLowerCase(),
      phone=text(body.phone,30),password=String(body.password||""),
      birthDate=text(body.birthDate,10)||null;
    if(!name||!/^\S+@\S+\.\S+$/.test(email)||!normalizePhoneE164(phone)||password.length<10||password.length>128||body.privacyAccepted!==true)
      return json({error:"Informe nome, e-mail, telefone, senha com pelo menos 10 caracteres e aceite os termos para criar a conta."},400);
    if(!validBirthDate(birthDate))return json({error:"Data de nascimento inválida."},400);
    const existingAccount=await env.DB.prepare("SELECT id FROM customer_accounts WHERE email_normalized=?").bind(email).first();
    if(existingAccount)return json({error:"Já existe uma conta com este e-mail. Faça login."},409);
    let customer=await env.DB.prepare("SELECT id FROM customers WHERE lower(email)=? ORDER BY created_at LIMIT 1").bind(email).first();
    const customerId=customer?.id||randomId();
    const accountId=randomId();
    const emailConsent=body.emailMarketingConsent===true,whatsappConsent=body.whatsappMarketingConsent===true;
    try{
      if(!customer){
        await env.DB.prepare("INSERT INTO customers(id,name,email,phone,status) VALUES(?,?,?,?,'active')")
          .bind(customerId,name,email,phone).run();
      }else{
        await env.DB.prepare("UPDATE customers SET name=?,phone=COALESCE(NULLIF(? ,''),phone),updated_at=CURRENT_TIMESTAMP WHERE id=?")
          .bind(name,phone,customerId).run();
      }
      await env.DB.prepare(`INSERT INTO customer_accounts
        (id,customer_id,email_normalized,password_hash,birth_date,email_marketing_consent,
         whatsapp_marketing_consent,email_consent_at,whatsapp_consent_at,privacy_notice_version,terms_version,email_verified_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,NULL)`)
        .bind(accountId,customerId,email,await passwordHash(password),birthDate,emailConsent?1:0,
          whatsappConsent?1:0,emailConsent?new Date().toISOString():null,
          whatsappConsent?new Date().toISOString():null,CUSTOMER_PRIVACY_VERSION,CUSTOMER_TERMS_VERSION).run();
      await recordCustomerConsent(env,accountId,"email",emailConsent,request);
      await recordCustomerConsent(env,accountId,"whatsapp",whatsappConsent,request);
    }catch(error){
      console.error("[WOG] Cadastro de cliente:",error?.message||error);
      return json({error:"Não foi possível concluir o cadastro. Confira os dados ou tente novamente."},409);
    }
    const verification=await issueCustomerEmailVerification(env,accountId,email,request);
    return json({ok:true,verificationSent:verification.sent,
      message:verification.sent?"Cadastro recebido. Confirme seu e-mail pelo link que enviamos antes de entrar.":"Cadastro recebido, mas o envio de confirmação ainda não está configurado. A WOG deverá configurar o serviço de e-mail e você poderá solicitar um novo link.",
      customer:{name,email,phone,birthDate}},201);
  }
  if(path==="customer/account/login" && method==="POST"){
    const body=await requireBody(request);
    if(!body)return json({error:"Dados inválidos."},400);
    if(!await customerLoginAllowed(env,request))return json({error:"Muitas tentativas. Aguarde 15 minutos."},429,{"retry-after":"900"});
    const email=text(body.email,190).toLowerCase(),password=String(body.password||"");
    const account=await env.DB.prepare("SELECT id,password_hash,status,email_verified_at FROM customer_accounts WHERE email_normalized=?").bind(email).first();
    if(account&&account.status==="active"&&!account.email_verified_at&&await verifyPassword(password,account.password_hash)){
      await customerRecordFailure(env,request);
      return json({error:"Confirme seu endereço de e-mail pelo link enviado antes de entrar. Se necessário, solicite um novo link."},403);
    }
    if(!account||account.status!=="active"||!account.email_verified_at||!await verifyPassword(password,account.password_hash)){
      await customerRecordFailure(env,request);
      return json({error:"E-mail ou senha inválidos."},401);
    }
    await customerClearFailures(env,request);
    const token=await createCustomerSession(env,account.id);
    return json({ok:true,message:"Login realizado."},200,{"set-cookie":customerCookie(token,CUSTOMER_SESSION_DAYS*86400)});
  }
  if(path==="customer/account/logout" && method==="POST"){
    const customer=await currentCustomer(request,env);
    if(customer)await env.DB.prepare("UPDATE customer_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE id=?").bind(customer.session_id).run();
    return json({ok:true},200,{"set-cookie":customerCookie("",0)});
  }
  if(path==="customer/account/profile" && (method==="GET"||method==="PUT")){
    const customer=await currentCustomer(request,env);
    if(!customer)return json({error:"Faça login para continuar."},401);
    if(method==="GET"){
      const [profile,addresses]=await Promise.all([
        env.DB.prepare("SELECT person_type,document_type,document_masked,legal_name,trade_name,state_registration,municipal_registration,taxpayer_indicator FROM customer_profiles WHERE customer_id=?").bind(customer.customer_id).first().catch(()=>null),
        env.DB.prepare("SELECT id,address_label,address_type,recipient,postal_code,street,number,complement,district,city,state,is_default FROM customer_addresses WHERE customer_id=? ORDER BY is_default DESC,created_at DESC").bind(customer.customer_id).all().catch(()=>({results:[]}))
      ]);
      return json({customer:{name:customer.name,email:customer.email,phone:customer.phone||"",birthDate:customer.birth_date||"",phoneVerified:!!customer.phone_verified_at,emailMarketingConsent:!!customer.email_marketing_consent,whatsappMarketingConsent:!!customer.whatsapp_marketing_consent,personType:profile?.person_type||"individual",documentType:profile?.document_type||"",documentMasked:profile?.document_masked||"",legalName:profile?.legal_name||"",tradeName:profile?.trade_name||"",stateRegistration:profile?.state_registration||"",municipalRegistration:profile?.municipal_registration||"",taxpayerIndicator:profile?.taxpayer_indicator||""},addresses:addresses.results||[]});
    }
    const body=await requireBody(request);
    if(!body)return json({error:"Dados inválidos."},400);
    const name=text(body.name,160),phone=text(body.phone,30),birthDate=text(body.birthDate,10)||null;
    if(!name||!normalizePhoneE164(phone)||!validBirthDate(birthDate))return json({error:"Confira o nome, telefone com DDD e data de nascimento."},400);
    const existingProfile=await env.DB.prepare("SELECT * FROM customer_profiles WHERE customer_id=?").bind(customer.customer_id).first().catch(()=>null);
    const personType=["individual","company"].includes(body.personType)?body.personType:(existingProfile?.person_type||"individual");
    const legalName=text(body.legalName,180)||null,tradeName=text(body.tradeName,180)||null,
      stateRegistration=text(body.stateRegistration,40)||null,municipalRegistration=text(body.municipalRegistration,40)||null,
      taxpayerIndicator=["contributor","exempt","non_contributor"].includes(body.taxpayerIndicator)?body.taxpayerIndicator:null;
    if(personType==="company"&&!legalName)return json({error:"Informe a razão social para o cadastro de pessoa jurídica."},400);
    const documentDigits=String(body.document||"").replace(/\D/g,"");
    let documentEnc=existingProfile?.document_enc||null,documentHash=existingProfile?.document_hash||null,documentMasked=existingProfile?.document_masked||null,documentType=existingProfile?.document_type||null;
    if(documentDigits){
      if(!isValidCpfCnpj(documentDigits))return json({error:"CPF/CNPJ inválido. Confira os números informados."},400);
      if(!env.WOG_PII_ENCRYPTION_KEY)return json({error:"A proteção de dados fiscais ainda não está configurada neste ambiente."},503);
      documentType=documentDigits.length===11?"cpf":"cnpj";
      documentEnc=await wogPiiEncrypt(env,documentDigits);documentHash=await sha256(documentDigits);
      documentMasked=documentDigits.length===11?documentDigits.replace(/^(\d{3})\d{6}(\d{2})$/,"$1.***.***-$2"):documentDigits.replace(/^(\d{2})\d{8}(\d{4})$/,"$1.****.****/$2");
    }
    const emailConsent=body.emailMarketingConsent===true,whatsappConsent=body.whatsappMarketingConsent===true;
    const before=await env.DB.prepare("SELECT email_marketing_consent,whatsapp_marketing_consent FROM customer_accounts WHERE id=?").bind(customer.account_id).first();
    const phoneChanged=normalizePhoneE164(phone)!==normalizePhoneE164(customer.phone);
    try{
      await env.DB.batch([
        env.DB.prepare("UPDATE customers SET name=?,phone=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(name,phone,customer.customer_id),
        env.DB.prepare(`UPDATE customer_accounts SET birth_date=?,email_marketing_consent=?,whatsapp_marketing_consent=?,
          email_consent_at=CASE WHEN email_marketing_consent<>? THEN ? ELSE email_consent_at END,
          whatsapp_consent_at=CASE WHEN whatsapp_marketing_consent<>? THEN ? ELSE whatsapp_consent_at END,
          phone_verified_at=CASE WHEN ?=1 THEN NULL ELSE phone_verified_at END,updated_at=CURRENT_TIMESTAMP WHERE id=?`)
          .bind(birthDate,emailConsent?1:0,whatsappConsent?1:0,emailConsent?1:0,new Date().toISOString(),whatsappConsent?1:0,new Date().toISOString(),phoneChanged?1:0,customer.account_id),
        env.DB.prepare(`INSERT INTO customer_profiles(customer_id,person_type,document_type,document_enc,document_hash,document_masked,legal_name,trade_name,state_registration,municipal_registration,taxpayer_indicator)
          VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(customer_id) DO UPDATE SET person_type=excluded.person_type,document_type=excluded.document_type,
          document_enc=excluded.document_enc,document_hash=excluded.document_hash,document_masked=excluded.document_masked,legal_name=excluded.legal_name,trade_name=excluded.trade_name,
          state_registration=excluded.state_registration,municipal_registration=excluded.municipal_registration,taxpayer_indicator=excluded.taxpayer_indicator,updated_at=CURRENT_TIMESTAMP`)
          .bind(customer.customer_id,personType,documentType,documentEnc,documentHash,documentMasked,legalName,tradeName,stateRegistration,municipalRegistration,taxpayerIndicator)
      ]);
    }catch(error){
      if(String(error?.message||"").includes("UNIQUE"))return json({error:"Este CPF/CNPJ já está vinculado a outro cadastro."},409);
      console.error("[WOG] Falha ao atualizar perfil comercial do cliente:",error?.message||error);return json({error:"Não foi possível atualizar o cadastro agora."},500);
    }
    if(Number(before?.email_marketing_consent||0)!==(emailConsent?1:0))await recordCustomerConsent(env,customer.account_id,"email",emailConsent,request);
    if(Number(before?.whatsapp_marketing_consent||0)!==(whatsappConsent?1:0))await recordCustomerConsent(env,customer.account_id,"whatsapp",whatsappConsent,request);
    await env.DB.prepare("INSERT INTO customer_profile_audit(id,customer_id,actor_type,actor_id,action,changed_fields_json,ip_hash) VALUES(?,? ,'customer',?,'profile.update',?,?)")
      .bind(randomId(),customer.customer_id,customer.account_id,JSON.stringify(["name","phone","birthDate","personType","document","legalName","tradeName","stateRegistration","municipalRegistration","taxpayerIndicator","consents"]),await customerIpHash(request)).run();
    return json({ok:true,message:"Cadastro e preferências atualizados com segurança."});
  }

  if(path==="customer/account/addresses" && (method==="GET"||method==="POST")){
    const customer=await currentCustomer(request,env);if(!customer)return json({error:"Faça login para continuar."},401);
    if(method==="GET"){const {results=[]}=await env.DB.prepare("SELECT id,address_label,address_type,recipient,postal_code,street,number,complement,district,city,state,is_default FROM customer_addresses WHERE customer_id=? ORDER BY is_default DESC,created_at DESC").bind(customer.customer_id).all();return json({addresses:results});}
    const body=await requireBody(request);if(!body)return json({error:"Dados inválidos."},400);
    const postalCode=String(body.postalCode||"").replace(/\D/g,""),street=text(body.street,180),number=text(body.number,30),district=text(body.district,100),city=text(body.city,100),state=text(body.state,2).toUpperCase();
    if(postalCode.length!==8||!street||!number||!district||!city||!/^[A-Z]{2}$/.test(state))return json({error:"Informe CEP, rua, número, bairro, cidade e UF válidos."},400);
    const id=randomId(),makeDefault=body.isDefault===true;
    const statements=[];if(makeDefault)statements.push(env.DB.prepare("UPDATE customer_addresses SET is_default=0,updated_at=CURRENT_TIMESTAMP WHERE customer_id=?").bind(customer.customer_id));
    statements.push(env.DB.prepare(`INSERT INTO customer_addresses(id,customer_id,recipient,postal_code,street,number,complement,district,city,state,is_default,address_label,address_type,created_at,updated_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)`).bind(id,customer.customer_id,text(body.recipient,160)||customer.name,postalCode,street,number,text(body.complement,120)||null,district,city,state,makeDefault?1:0,text(body.label,60)||"Endereço",["delivery","billing","both"].includes(body.addressType)?body.addressType:"delivery"));
    await env.DB.batch(statements);return json({ok:true,id,message:"Endereço cadastrado."},201);
  }
  const customerAddressMatch=path.match(/^customer\/account\/addresses\/([a-f0-9-]+)$/i);
  if(customerAddressMatch && (method==="PUT"||method==="DELETE")){
    const customer=await currentCustomer(request,env);if(!customer)return json({error:"Faça login para continuar."},401);
    const id=customerAddressMatch[1],owned=await env.DB.prepare("SELECT id,is_default FROM customer_addresses WHERE id=? AND customer_id=?").bind(id,customer.customer_id).first();
    if(!owned)return json({error:"Endereço não encontrado."},404);
    if(method==="DELETE"){await env.DB.prepare("DELETE FROM customer_addresses WHERE id=? AND customer_id=?").bind(id,customer.customer_id).run();if(owned.is_default){const next=await env.DB.prepare("SELECT id FROM customer_addresses WHERE customer_id=? ORDER BY created_at DESC LIMIT 1").bind(customer.customer_id).first();if(next)await env.DB.prepare("UPDATE customer_addresses SET is_default=1,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(next.id).run();}return json({ok:true,message:"Endereço removido."});}
    const body=await requireBody(request);if(!body)return json({error:"Dados inválidos."},400);
    const postalCode=String(body.postalCode||"").replace(/\D/g,""),street=text(body.street,180),number=text(body.number,30),district=text(body.district,100),city=text(body.city,100),state=text(body.state,2).toUpperCase();
    if(postalCode.length!==8||!street||!number||!district||!city||!/^[A-Z]{2}$/.test(state))return json({error:"Informe CEP, rua, número, bairro, cidade e UF válidos."},400);
    const statements=[];if(body.isDefault===true)statements.push(env.DB.prepare("UPDATE customer_addresses SET is_default=0,updated_at=CURRENT_TIMESTAMP WHERE customer_id=?").bind(customer.customer_id));
    statements.push(env.DB.prepare(`UPDATE customer_addresses SET recipient=?,postal_code=?,street=?,number=?,complement=?,district=?,city=?,state=?,address_label=?,address_type=?,is_default=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND customer_id=?`)
      .bind(text(body.recipient,160)||customer.name,postalCode,street,number,text(body.complement,120)||null,district,city,state,text(body.label,60)||"Endereço",["delivery","billing","both"].includes(body.addressType)?body.addressType:"delivery",body.isDefault===true?1:owned.is_default,id,customer.customer_id));
    await env.DB.batch(statements);return json({ok:true,message:"Endereço atualizado."});
  }

  if(path==="customer/account/closure-request" && method==="POST"){
    const customer=await currentCustomer(request,env);if(!customer)return json({error:"Faça login para continuar."},401);
    const body=await requireBody(request),password=String(body?.password||"");if(!password)return json({error:"Confirme sua senha para solicitar o encerramento da conta."},400);
    const account=await env.DB.prepare("SELECT password_hash,status FROM customer_accounts WHERE id=?").bind(customer.account_id).first();
    if(!account||!await verifyPassword(password,account.password_hash))return json({error:"Senha incorreta. A solicitação não foi registrada."},403);
    const pending=await env.DB.prepare("SELECT id FROM customer_account_requests WHERE customer_account_id=? AND request_type='account_closure' AND status='pending'").bind(customer.account_id).first();
    if(pending)return json({ok:true,message:"Já existe uma solicitação de encerramento em análise."});
    await env.DB.batch([
      env.DB.prepare("INSERT INTO customer_account_requests(id,customer_account_id,request_type,status,previous_account_status,details_json) VALUES(?,?,'account_closure','pending',?,?)").bind(randomId(),customer.account_id,account.status,JSON.stringify({requestedFrom:"customer_portal"})),
      env.DB.prepare("UPDATE customer_accounts SET status='blocked',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(customer.account_id),
      env.DB.prepare("UPDATE customer_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE customer_account_id=? AND revoked_at IS NULL").bind(customer.account_id)
    ]);
    await sendCustomerEmail(env,{to:customer.email,subject:"Solicitação de encerramento recebida — WOG COMPUTER",text:"Recebemos sua solicitação de encerramento da conta. A equipe analisará os dados e obrigações de conservação aplicáveis antes de concluir o atendimento.",html:"<p>Recebemos sua solicitação de encerramento da conta WOG COMPUTER. A equipe analisará os dados e obrigações de conservação aplicáveis antes de concluir o atendimento.</p>"});
    return json({ok:true,message:"Solicitação recebida. O acesso à conta foi encerrado enquanto a equipe analisa o pedido."},202,{"set-cookie":customerCookie("",0)});
  }
  // Histórico de pedidos vinculado à conta autenticada do cliente.
  if(path==="customer/orders" && method==="GET"){
    const account=await currentCustomer(request,env);
    if(!account)return json({error:"Faça login para consultar seus pedidos."},401);
    const {results=[]}=await env.DB.prepare(`SELECT id,order_number,status,subtotal_cents,shipping_cents,discount_cents,
      total_cents,payment_status,shipping_status,shipping_method,created_at,updated_at
      FROM orders WHERE customer_id=? ORDER BY created_at DESC LIMIT 100`).bind(account.customer_id).all();
    return json({orders:results});
  }
  const customerOrderMatch=path.match(/^customer\/orders\/([A-Za-z0-9-]+)$/);
  if(customerOrderMatch && method==="GET"){
    const account=await currentCustomer(request,env);
    if(!account)return json({error:"Faça login para consultar seus pedidos."},401);
    const order=await env.DB.prepare(`SELECT id,order_number,status,subtotal_cents,shipping_cents,discount_cents,
      total_cents,payment_status,shipping_status,shipping_method,shipping_address_json,created_at,updated_at
      FROM orders WHERE order_number=? AND customer_id=?`).bind(customerOrderMatch[1],account.customer_id).first();
    if(!order)return json({error:"Pedido não encontrado."},404);
    const items=await env.DB.prepare("SELECT product_name_snapshot,sku_snapshot,quantity,unit_price_cents,total_cents FROM order_items WHERE order_id=?").bind(order.id).all();
    const shipments=await env.DB.prepare("SELECT id,carrier,tracking_code,status,shipped_at,delivered_at FROM shipments WHERE order_id=? ORDER BY rowid DESC").bind(order.id).all();
    const tracking=await env.DB.prepare(`SELECT te.status,te.description,te.occurred_at FROM tracking_events te
      JOIN shipments s ON s.id=te.shipment_id WHERE s.order_id=? ORDER BY te.occurred_at DESC LIMIT 100`).bind(order.id).all();
    return json({order,items:items.results||[],shipments:shipments.results||[],tracking:tracking.results||[]});
  }

  // Lista de desejos exige conta autenticada; não armazena dados sensíveis de pagamento.
  if(path==="customer/wishlist" && ["GET","POST"].includes(method)){
    const account=await currentCustomer(request,env);
    if(!account)return json({error:"Entre na sua conta para salvar favoritos."},401);
    if(method==="GET"){
      const {results=[]}=await env.DB.prepare(`SELECT w.variant_id AS variantId,w.created_at,
        p.name,p.slug,v.sku,v.price_cents AS priceCents,v.sale_price_cents AS salePriceCents,
        CASE WHEN v.is_active=1 AND p.status='ativo' AND (v.stock_quantity-v.reserved_quantity)>0 THEN 1 ELSE 0 END AS available,
        (SELECT image_url FROM product_images i WHERE i.product_id=p.id ORDER BY sort_order,i.id LIMIT 1) AS imageUrl
        FROM customer_wishlist_items w JOIN product_variants v ON v.id=w.variant_id
        JOIN products p ON p.id=v.product_id WHERE w.customer_account_id=? ORDER BY w.created_at DESC`).bind(account.account_id).all();
      return json({items:results});
    }
    const body=await requireBody(request),variantId=text(body?.variantId,80);
    if(!variantId)return json({error:"Produto inválido."},400);
    const exists=await env.DB.prepare("SELECT id FROM product_variants WHERE id=?").bind(variantId).first();
    if(!exists)return json({error:"Produto não encontrado."},404);
    await env.DB.prepare("INSERT OR IGNORE INTO customer_wishlist_items(id,customer_account_id,variant_id) VALUES(?,?,?)")
      .bind(randomId(),account.account_id,variantId).run();
    return json({ok:true},201);
  }
  const wishlistMatch=path.match(/^customer\/wishlist\/([A-Za-z0-9_-]+)$/);
  if(wishlistMatch && method==="DELETE"){
    const account=await currentCustomer(request,env);
    if(!account)return json({error:"Entre na sua conta para gerenciar favoritos."},401);
    await env.DB.prepare("DELETE FROM customer_wishlist_items WHERE customer_account_id=? AND variant_id=?")
      .bind(account.account_id,wishlistMatch[1]).run();
    return json({ok:true});
  }

  // Carrinho persistente no D1: visitante identificado por cookie HttpOnly; cliente pela conta autenticada.
  if(path==="store/cart" && ["GET","PUT","DELETE"].includes(method)){
    const account=await currentCustomer(request,env);
    const cart=await getStoreCart(request,env,account);
    const headers=cart.setCookie?{"set-cookie":cart.setCookie}:{};
    if(method==="GET"){
      const items=await readStoreCart(env,cart.id);
      return json({authenticated:!!account,customer:account?{name:account.name,email:account.email}:null,items},200,headers);
    }
    if(method==="DELETE"){
      await env.DB.prepare("DELETE FROM cart_items WHERE cart_id=?").bind(cart.id).run();
      return json({ok:true,items:[]},200,headers);
    }
    const body=await requireBody(request);
    if(!body||!Array.isArray(body.items)||body.items.length>30)return json({error:"Itens do carrinho inválidos."},400,headers);
    const items=body.items.map(x=>({variantId:text(x?.variantId,80),quantity:Math.max(1,Math.min(20,Math.floor(Number(x?.quantity)||0)))}));
    if(items.some(x=>!x.variantId)||new Set(items.map(x=>x.variantId)).size!==items.length)return json({error:"Produtos inválidos ou repetidos no carrinho."},400,headers);
    if(items.length){
      const ids=items.map(x=>x.variantId);
      const found=await env.DB.prepare(`SELECT id FROM product_variants WHERE id IN (${ids.map(()=>"?").join(",")})`).bind(...ids).all();
      if((found.results||[]).length!==items.length)return json({error:"Um produto não está mais disponível no catálogo."},409,headers);
    }
    const statements=[env.DB.prepare("DELETE FROM cart_items WHERE cart_id=?").bind(cart.id),
      ...items.map(x=>env.DB.prepare("INSERT INTO cart_items(id,cart_id,variant_id,quantity) VALUES(?,?,?,?)")
        .bind(randomId(),cart.id,x.variantId,x.quantity)),
      env.DB.prepare("UPDATE carts SET updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(cart.id)];
    await env.DB.batch(statements);
    return json({ok:true,items:await readStoreCart(env,cart.id)},200,headers);
  }

  if (path === "store/payment-methods" && method === "GET") {
    const row = await env.DB.prepare("SELECT value_json FROM store_settings WHERE key='payment_methods'").first();
    const defaults = { pix:true, credit_card:true, debit_card:true, boleto:true };
    let configured = {}; try { configured = row ? JSON.parse(row.value_json) : {}; } catch {}
    return json({ methods: { ...defaults, ...configured } });
  }

  // API pública do catálogo: somente produtos publicados (ativos ou indisponíveis).
  // Estoque zero altera a disponibilidade, nunca a visibilidade do cadastro.
  if (path === "store/categories" && method === "GET") {
    const { results = [] } = await env.DB.prepare(
      "SELECT id,parent_id,name,slug,description,image_url,sort_order FROM categories WHERE is_active=1 ORDER BY parent_id,sort_order,name"
    ).all();
    return json({ categories: results });
  }
  if (path === "store/products" && method === "GET") {
    // Libera reservas técnicas de checkouts abandonados antes de exibir disponibilidade.
    await expirePendingReservations(env);
    const q = text(url.searchParams.get("q"), 120).toLocaleLowerCase("pt-BR");
    const category = text(url.searchParams.get("category"), 100);
    const subcategory = text(url.searchParams.get("subcategory"), 100);
    const limit = Math.min(250, Math.max(1, Number(url.searchParams.get("limit") || 60)));
    const offset = Math.max(0, Number(url.searchParams.get("offset") || 0));
    const { results = [] } = await env.DB.prepare(`
      SELECT p.id,p.name,p.slug,p.manufacturer,p.model,p.short_description,p.description,p.status,
        p.is_featured,p.category_id,c.name AS category_name,c.slug AS category_slug,
        pc.name AS parent_category_name,pc.slug AS parent_category_slug,
        v.id AS variant_id,v.sku,v.price_cents,v.sale_price_cents,v.stock_quantity,v.reserved_quantity,
        CASE WHEN (v.stock_quantity-v.reserved_quantity)>0 THEN MAX(0,v.stock_quantity-v.reserved_quantity)
          ELSE COALESCE((SELECT MAX(MAX(0,sp.supplier_stock_quantity-sp.min_stock_buffer))
            FROM supplier_products sp
            JOIN suppliers su ON su.id=sp.supplier_id AND su.status='active'
            JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id
              AND si.provider_code='cj_dropshipping' AND si.status='connected'
            WHERE sp.variant_id=v.id AND sp.dropship_enabled=1
              AND sp.sync_status='ok' AND sp.supplier_stock_status='in_stock'
              AND sp.supplier_stock_quantity>sp.min_stock_buffer
              AND sp.last_stock_sync_at IS NOT NULL
              AND julianday('now')-julianday(sp.last_stock_sync_at)<= (30.0/1440.0)),0)
        END AS available_quantity,
        CASE WHEN v.is_active=1 AND (
          (v.stock_quantity-v.reserved_quantity)>0 OR EXISTS(
            SELECT 1 FROM supplier_products sp
            JOIN suppliers su ON su.id=sp.supplier_id AND su.status='active'
            JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id
              AND si.provider_code='cj_dropshipping' AND si.status='connected'
            WHERE sp.variant_id=v.id AND sp.dropship_enabled=1
              AND sp.sync_status='ok' AND sp.supplier_stock_status='in_stock'
              AND sp.supplier_stock_quantity>sp.min_stock_buffer
              AND sp.last_stock_sync_at IS NOT NULL
              AND julianday('now')-julianday(sp.last_stock_sync_at)<= (30.0/1440.0)
          )
        ) THEN 1 ELSE 0 END AS available,
        (SELECT image_url FROM product_images i WHERE i.product_id=p.id ORDER BY sort_order,id LIMIT 1) AS image_url,
        (SELECT sp.id FROM supplier_products sp
          JOIN suppliers su ON su.id=sp.supplier_id AND su.status='active'
          JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id
            AND si.provider_code='cj_dropshipping' AND si.status='connected'
          WHERE sp.variant_id=v.id AND sp.dropship_enabled=1
          ORDER BY COALESCE(sp.last_stock_sync_at,'') DESC LIMIT 1) AS supplier_product_id,
        (SELECT sp.external_product_id FROM supplier_products sp
          JOIN suppliers su ON su.id=sp.supplier_id AND su.status='active'
          JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id
            AND si.provider_code='cj_dropshipping' AND si.status='connected'
          WHERE sp.variant_id=v.id AND sp.dropship_enabled=1
          ORDER BY COALESCE(sp.last_stock_sync_at,'') DESC LIMIT 1) AS external_product_id,
        (SELECT sp.external_variant_id FROM supplier_products sp
          JOIN suppliers su ON su.id=sp.supplier_id AND su.status='active'
          JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id
            AND si.provider_code='cj_dropshipping' AND si.status='connected'
          WHERE sp.variant_id=v.id AND sp.dropship_enabled=1
          ORDER BY COALESCE(sp.last_stock_sync_at,'') DESC LIMIT 1) AS external_variant_id,
        (SELECT sp.min_stock_buffer FROM supplier_products sp
          JOIN suppliers su ON su.id=sp.supplier_id AND su.status='active'
          JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id
            AND si.provider_code='cj_dropshipping' AND si.status='connected'
          WHERE sp.variant_id=v.id AND sp.dropship_enabled=1
          ORDER BY COALESCE(sp.last_stock_sync_at,'') DESC LIMIT 1) AS min_stock_buffer,
        (SELECT sp.last_stock_sync_at FROM supplier_products sp
          JOIN suppliers su ON su.id=sp.supplier_id AND su.status='active'
          JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id
            AND si.provider_code='cj_dropshipping' AND si.status='connected'
          WHERE sp.variant_id=v.id AND sp.dropship_enabled=1
          ORDER BY COALESCE(sp.last_stock_sync_at,'') DESC LIMIT 1) AS last_stock_sync_at,
        v.attributes_json
      FROM products p
      JOIN categories c ON c.id=p.category_id
      LEFT JOIN categories pc ON pc.id=c.parent_id
      LEFT JOIN product_variants v ON v.product_id=p.id AND v.is_active=1
      WHERE p.status IN ('ativo','indisponivel') AND c.is_active=1
        AND (?='' OR p.name LIKE '%'||?||'%' OR p.manufacturer LIKE '%'||?||'%' OR v.sku LIKE '%'||?||'%')
        AND (?='' OR c.slug=? OR pc.slug=?)
        AND (?='' OR c.slug=?)
      ORDER BY p.is_featured DESC,p.name COLLATE NOCASE
      LIMIT ? OFFSET ?`).bind(q,q,q,q,category,category,category,subcategory,subcategory,limit,offset).all();

    // Atualiza somente vínculos CJ vencidos da página solicitada; o estoque físico WOG permanece intocado.
    let cjAccessToken=null;
    const cjProductCache=new Map();
    for(const item of results){
      if(!item.supplier_product_id||!item.external_product_id||!item.external_variant_id)continue;
      const fresh=item.last_stock_sync_at&&await env.DB.prepare(
        "SELECT CASE WHEN julianday('now')-julianday(?) <= (2.0/1440.0) THEN 1 ELSE 0 END AS fresh"
      ).bind(item.last_stock_sync_at).first().then(row=>Number(row?.fresh)===1);
      if(fresh)continue;
      try{
        let attributes={};try{attributes=JSON.parse(item.attributes_json||"{}")||{};}catch{}
        const originCountryCode=String(attributes.originCountryCode||"").toUpperCase();
        if(!/^[A-Z]{2}$/.test(originCountryCode))throw new Error("CJ_ORIGIN_COUNTRY_NOT_CONFIGURED");
        const apiKey=String(env.CJ_DROPSHIPPING_API_KEY||"").trim();
        if(!apiKey)throw new Error("CJ_API_KEY_NOT_CONFIGURED");
        if(!cjAccessToken){
          const authResponse=await fetch("https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken",{
            method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({apiKey})
          });
          const auth=await authResponse.json().catch(()=>null);
          cjAccessToken=String(auth?.data?.accessToken||"");
          if(!authResponse.ok||auth?.success!==true||!cjAccessToken)throw new Error("CJ_AUTH_FAILED");
        }
        const productId=text(item.external_product_id,200);
        let liveProduct=cjProductCache.get(productId);
        if(!liveProduct){
          const detailResponse=await fetch("https://developers.cjdropshipping.com/api2.0/v1/product/productDetail/query",{
            method:"POST",headers:{"CJ-Access-Token":cjAccessToken,"Content-Type":"application/json"},body:JSON.stringify({id:productId})
          });
          const detail=await detailResponse.json().catch(()=>null);
          if(!detailResponse.ok||(detail?.result!==true&&detail?.success!==true)||!detail?.data)throw new Error("CJ_DETAIL_FAILED");
          liveProduct=detail.data;cjProductCache.set(productId,liveProduct);
        }
        const variants=Array.isArray(liveProduct.variants)?liveProduct.variants:(Array.isArray(liveProduct.stanProducts)?liveProduct.stanProducts:[]);
        const variant=variants.find(row=>String(row.vid||row.id||"")===String(item.external_variant_id));
        const inventoryRows=Array.isArray(liveProduct.variantInventory)?liveProduct.variantInventory:[];
        const fallbackInventory=inventoryRows.find(row=>String(row.vid||"")===String(item.external_variant_id))?.inventory;
        const inventory=Array.isArray(variant?.inventories)?variant.inventories:(Array.isArray(fallbackInventory)?fallbackInventory:[]);
        const stockRow=inventory.find(row=>String(row.countryCode||"").toUpperCase()===originCountryCode);
        const quantity=Number(stockRow?.totalInventory??stockRow?.inventory);
        if(!variant||!stockRow||!Number.isFinite(quantity)||quantity<0)throw new Error("CJ_INVENTORY_NOT_CONFIRMED");
        const safeQuantity=Math.floor(quantity),buffer=Math.max(0,Number(item.min_stock_buffer)||0);
        const remoteAvailable=Math.max(0,safeQuantity-buffer);
        const remoteStatus=remoteAvailable>0?"in_stock":"out_of_stock";
        await env.DB.batch([
          env.DB.prepare("UPDATE supplier_products SET supplier_stock_quantity=?,supplier_stock_status=?,last_stock_sync_at=CURRENT_TIMESTAMP,sync_status='ok' WHERE id=?")
            .bind(safeQuantity,remoteStatus,item.supplier_product_id),
          env.DB.prepare("INSERT INTO supplier_inventory_snapshots(id,supplier_product_id,quantity,availability,source_updated_at) VALUES(?,?,?,?,?)")
            .bind(randomId(),item.supplier_product_id,safeQuantity,remoteStatus,text(stockRow.updatedAt||stockRow.updateTime,80)||null)
        ]);
        item.supplier_stock_quantity=safeQuantity;
        item.last_stock_sync_at=new Date().toISOString();
        const physicalAvailable=Math.max(0,Number(item.stock_quantity||0)-Number(item.reserved_quantity||0));
        item.available_quantity=physicalAvailable>0?physicalAvailable:remoteAvailable;
        item.available=Number(item.available_quantity>0?1:0);
      }catch(error){
        await env.DB.prepare("UPDATE supplier_products SET sync_status='stale' WHERE id=?").bind(item.supplier_product_id).run();
        if(Number(item.stock_quantity||0)-Number(item.reserved_quantity||0)<=0){
          item.available_quantity=0;item.available=0;
        }
        console.warn("[WOG STORE] CJ catalog inventory refresh failed:",{
          supplierProductId:item.supplier_product_id,code:String(error?.message||"CJ_INVENTORY_REFRESH_FAILED").slice(0,80)
        });
      }
    }
    return json({ products: results, limit, offset });
  }
  const publicProductMatch = path.match(/^store\/products\/([a-z0-9-]+)$/i);
  if (publicProductMatch && method === "GET") {
    // Dropshipping: refresh remoto ao abrir o detalhe, sem tocar no saldo físico WOG.
    await expirePendingReservations(env);
    const supplierLink = await env.DB.prepare(`
      SELECT sp.id,sp.external_product_id,sp.external_variant_id,sp.min_stock_buffer,
        sp.last_stock_sync_at,pv.attributes_json
      FROM products p
      JOIN product_variants pv ON pv.product_id=p.id AND pv.is_active=1
      JOIN supplier_products sp ON sp.variant_id=pv.id AND sp.dropship_enabled=1
      JOIN suppliers su ON su.id=sp.supplier_id AND su.status='active'
      JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id
        AND si.provider_code='cj_dropshipping' AND si.status='connected'
      WHERE p.slug=? AND sp.external_product_id IS NOT NULL AND sp.external_variant_id IS NOT NULL
      ORDER BY COALESCE(sp.last_stock_sync_at,'') DESC LIMIT 1
    `).bind(publicProductMatch[1]).first();
    // Janela curta para evitar chamadas repetidas em cada render/refresh; checkout sempre valida ao vivo.
    const inventoryIsFresh = supplierLink?.last_stock_sync_at &&
      await env.DB.prepare("SELECT CASE WHEN julianday('now')-julianday(?) <= (2.0/1440.0) THEN 1 ELSE 0 END AS fresh")
        .bind(supplierLink.last_stock_sync_at).first().then(row=>Number(row?.fresh)===1);
    if(supplierLink && !inventoryIsFresh){
      let attributes={};try{attributes=JSON.parse(supplierLink.attributes_json||"{}")||{};}catch{}
      const originCountryCode=String(attributes.originCountryCode||"").toUpperCase();
      const productId=text(supplierLink.external_product_id,200);
      const externalVariantId=text(supplierLink.external_variant_id,200);
      const apiKey=String(env.CJ_DROPSHIPPING_API_KEY||"").trim();
      try{
        if(!apiKey)throw new Error("CJ_API_KEY_NOT_CONFIGURED");
        if(!/^[A-Z]{2}$/.test(originCountryCode))throw new Error("CJ_ORIGIN_COUNTRY_NOT_CONFIGURED");
        const authResponse=await fetch("https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken",{
          method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({apiKey})
        });
        const auth=await authResponse.json().catch(()=>null);
        const accessToken=String(auth?.data?.accessToken||"");
        if(!authResponse.ok||auth?.success!==true||!accessToken)throw new Error("CJ_AUTH_"+String(auth?.code||authResponse.status));
        const detailResponse=await fetch("https://developers.cjdropshipping.com/api2.0/v1/product/productDetail/query",{
          method:"POST",headers:{"CJ-Access-Token":accessToken,"Content-Type":"application/json"},body:JSON.stringify({id:productId})
        });
        const detail=await detailResponse.json().catch(()=>null);
        if(!detailResponse.ok||(detail?.result!==true&&detail?.success!==true)||!detail?.data)throw new Error("CJ_DETAIL_"+String(detail?.code||detailResponse.status));
        const product=detail.data;
        const variants=Array.isArray(product.variants)?product.variants:(Array.isArray(product.stanProducts)?product.stanProducts:[]);
        const variant=variants.find(row=>String(row.vid||row.id||"")===externalVariantId);
        const inventoryRows=Array.isArray(product.variantInventory)?product.variantInventory:[];
        const fallbackInventory=inventoryRows.find(row=>String(row.vid||"")===externalVariantId)?.inventory;
        const inventory=Array.isArray(variant?.inventories)?variant.inventories:(Array.isArray(fallbackInventory)?fallbackInventory:[]);
        const stockRow=inventory.find(row=>String(row.countryCode||"").toUpperCase()===originCountryCode);
        const quantity=Number(stockRow?.totalInventory??stockRow?.inventory);
        if(!variant||!stockRow||!Number.isFinite(quantity)||quantity<0)throw new Error("CJ_INVENTORY_NOT_CONFIRMED");
        const safeQuantity=Math.floor(quantity);
        const buffer=Math.max(0,Number(supplierLink.min_stock_buffer)||0);
        const availability=safeQuantity>buffer?"in_stock":"out_of_stock";
        await env.DB.batch([
          env.DB.prepare("UPDATE supplier_products SET supplier_stock_quantity=?,supplier_stock_status=?,last_stock_sync_at=CURRENT_TIMESTAMP,sync_status='ok' WHERE id=?")
            .bind(safeQuantity,availability,supplierLink.id),
          env.DB.prepare("INSERT INTO supplier_inventory_snapshots(id,supplier_product_id,quantity,availability,source_updated_at) VALUES(?,?,?,?,?)")
            .bind(randomId(),supplierLink.id,safeQuantity,availability,text(stockRow.updatedAt||stockRow.updateTime,80)||null)
        ]);
      }catch(error){
        // Falha de consulta não pode transformar um saldo remoto antigo em disponibilidade.
        await env.DB.prepare("UPDATE supplier_products SET sync_status='stale' WHERE id=?").bind(supplierLink.id).run();
        console.warn("[WOG STORE] CJ live inventory refresh failed:",{
          supplierProductId:supplierLink.id,code:String(error?.message||"CJ_INVENTORY_REFRESH_FAILED").slice(0,80)
        });
      }
    }
    const { results = [] } = await env.DB.prepare(`
      SELECT p.id,p.name,p.slug,p.manufacturer,p.model,p.short_description,p.description,p.status,
        c.name AS category_name,c.slug AS category_slug,pc.name AS parent_category_name,
        v.sku,v.price_cents,v.sale_price_cents,v.stock_quantity,v.reserved_quantity,
        CASE WHEN (v.stock_quantity-v.reserved_quantity)>0 THEN MAX(0,v.stock_quantity-v.reserved_quantity)
          ELSE COALESCE((SELECT MAX(MAX(0,sp.supplier_stock_quantity-sp.min_stock_buffer))
            FROM supplier_products sp
            JOIN suppliers su ON su.id=sp.supplier_id AND su.status='active'
            JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id
              AND si.provider_code='cj_dropshipping' AND si.status='connected'
            WHERE sp.variant_id=v.id AND sp.dropship_enabled=1
              AND sp.sync_status='ok' AND sp.supplier_stock_status='in_stock'
              AND sp.supplier_stock_quantity>sp.min_stock_buffer
              AND sp.last_stock_sync_at IS NOT NULL
              AND julianday('now')-julianday(sp.last_stock_sync_at)<= (30.0/1440.0)),0)
        END AS available_quantity,
        CASE WHEN v.is_active=1 AND (
          (v.stock_quantity-v.reserved_quantity)>0 OR EXISTS(
            SELECT 1 FROM supplier_products sp
            JOIN suppliers su ON su.id=sp.supplier_id AND su.status='active'
            JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id
              AND si.provider_code='cj_dropshipping' AND si.status='connected'
            WHERE sp.variant_id=v.id AND sp.dropship_enabled=1
              AND sp.sync_status='ok' AND sp.supplier_stock_status='in_stock'
              AND sp.supplier_stock_quantity>sp.min_stock_buffer
              AND sp.last_stock_sync_at IS NOT NULL
              AND julianday('now')-julianday(sp.last_stock_sync_at)<= (30.0/1440.0)
          )
        ) THEN 1 ELSE 0 END AS available
      FROM products p JOIN categories c ON c.id=p.category_id
      LEFT JOIN categories pc ON pc.id=c.parent_id
      LEFT JOIN product_variants v ON v.product_id=p.id AND v.is_active=1
      WHERE p.slug=? AND p.status IN ('ativo','indisponivel') LIMIT 1`).bind(publicProductMatch[1]).all();
    if (!results.length) return json({error:"Produto não encontrado."},404);
    const images = await env.DB.prepare("SELECT image_url,alt_text,image_type FROM product_images WHERE product_id=? ORDER BY sort_order,id").bind(results[0].id).all();
    return json({product:results[0],images:images.results||[]});
  }


  // Webhook Mercado Pago: verifica assinatura e consulta o pagamento na API oficial.
  if (path === "payments/mercadopago/webhook" && method === "POST") {
    if(!env.MP_ACCESS_TOKEN||!env.MP_WEBHOOK_SECRET)return json({error:"Gateway não configurado."},503);
    const body=await requireBody(request), dataId=url.searchParams.get("data.id")||body?.data?.id;
    if(!await verifyMpWebhook(request,env,dataId))return json({error:"Assinatura inválida."},401);
    try{await expirePendingReservations(env);await updateOrderFromMpOrder(env,dataId,body?.id ? `${body.id}:${body?.action || "order"}` : `${dataId}:${body?.action || "order"}`);return json({received:true});}
    catch{return json({error:"Falha ao processar notificação."},500);}
  }


  if (path === "store/shipping/profile" && method === "POST") {
    const body=await requireBody(request),items=Array.isArray(body?.items)?body.items.slice(0,30):[];
    if(!items.length)return json({error:"Carrinho vazio."},400);
    const ids=items.map(item=>text(item?.variantId,80));
    if(ids.some(id=>!id)||new Set(ids).size!==ids.length)return json({error:"Itens inválidos."},400);
    const rows=await env.DB.prepare("SELECT v.id,v.stock_quantity,v.reserved_quantity,(SELECT sp.dropship_enabled FROM supplier_products sp JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id AND si.provider_code='cj_dropshipping' WHERE sp.variant_id=v.id ORDER BY sp.last_stock_sync_at DESC LIMIT 1) AS dropship_enabled,(SELECT si.status FROM supplier_products sp JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id AND si.provider_code='cj_dropshipping' WHERE sp.variant_id=v.id ORDER BY sp.last_stock_sync_at DESC LIMIT 1) AS integration_status,v.attributes_json FROM product_variants v WHERE v.id IN ("+ids.map(()=>"?").join(",")+")").bind(...ids).all();
    if((rows.results||[]).length!==ids.length)return json({error:"Produto não encontrado."},404);
    const byId=new Map((rows.results||[]).map(row=>[row.id,row])),drops=[],own=[];
    for(const item of items){const row=byId.get(text(item.variantId,80)),qty=Math.max(1,Math.min(20,Math.floor(Number(item.quantity)||1)));if(!row)return json({mode:"unavailable",message:"Produto não encontrado."});const localAvailable=Math.max(0,Number(row.stock_quantity||0)-Number(row.reserved_quantity||0));if(localAvailable>=qty){own.push(row);continue;}if(Number(row.dropship_enabled)!==1)return json({mode:"unavailable",message:"Um produto está sem estoque próprio e não possui dropshipping liberado."});if(row.integration_status!=="connected")return json({mode:"unavailable",message:"A integração do fornecedor não está conectada."});drops.push(row);}
    const origins=new Set();
    for(const row of drops){let a={};try{a=JSON.parse(row.attributes_json||"{}")||{};}catch{}const origin=String(a.originCountryCode||"").toUpperCase();if(!/^[A-Z]{2}$/.test(origin))return json({mode:"unavailable",message:"O país de origem de um produto CJ não está configurado."});origins.add(origin);}
    if(origins.size>1)return json({mode:"unavailable",message:"Os produtos CJ do carrinho usam armazéns de origem diferentes. Para evitar cotação ou expedição incorreta, mantenha-os em grupos de origem compatíveis."});
    return json({mode:own.length&&drops.length?"mixed":drops.length?"cj":"wog",
      groups:{wog:own.map(row=>row.id),cj:drops.map(row=>row.id)},
      originCountryCode:drops.length?[...origins][0]:null,
      message:own.length&&drops.length?"Seu carrinho terá entregas independentes: WOG COMPUTER e fornecedor CJ, com um único pagamento.":drops.length?"Entrega e frete calculados diretamente pela CJ.":"Produtos do estoque WOG COMPUTER."});
  }
  if (path === "store/shipping/cj-quote" && method === "POST") {
    const body=await requireBody(request),cep=text(body?.postalCode,9).replace(/\D/g,""),items=Array.isArray(body?.items)?body.items.slice(0,30):[];
    if(cep.length!==8)return json({error:"Informe um CEP brasileiro válido."},400);
    if(!items.length)return json({error:"Carrinho vazio."},400);
    const ids=items.map(item=>text(item?.variantId,80));
    if(ids.some(id=>!id)||new Set(ids).size!==ids.length)return json({error:"Itens inválidos."},400);
    const rows=await env.DB.prepare("SELECT v.id,v.attributes_json,sp.external_product_id,sp.external_variant_id,si.status AS integration_status FROM product_variants v JOIN supplier_products sp ON sp.variant_id=v.id JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id AND si.provider_code='cj_dropshipping' WHERE v.id IN ("+ids.map(()=>"?").join(",")+") AND sp.dropship_enabled=1 ORDER BY sp.last_stock_sync_at DESC").bind(...ids).all();
    const byId=new Map();for(const row of rows.results||[])if(!byId.has(row.id))byId.set(row.id,row);
    if(byId.size!==ids.length)return json({error:"Todos os itens precisam estar vinculados ao dropshipping CJ."},409);
    const products=[],origins=new Set();let exchangeRate=0;
    for(const item of items){const row=byId.get(text(item.variantId,80));if(!row||row.integration_status!=="connected")return json({error:"Integração CJ indisponível para um dos produtos."},503);let a={};try{a=JSON.parse(row.attributes_json||"{}")||{};}catch{}const origin=String(a.originCountryCode||"").toUpperCase(),rate=Number(a.exchangeRate||0);if(!/^[A-Z]{2}$/.test(origin)||!row.external_product_id||!row.external_variant_id||!Number.isFinite(rate)||rate<=0)return json({error:"Origem, variante ou câmbio de referência ausente no cadastro do produto CJ."},409);origins.add(origin);if(!exchangeRate)exchangeRate=rate;products.push({quantity:Math.max(1,Math.min(20,Math.floor(Number(item.quantity)||1))),vid:row.external_variant_id});}
    if(origins.size!==1)return json({error:"Os itens têm armazéns de origem diferentes. Faça pedidos separados para consultar os fretes."},409);
    const apiKey=String(env.CJ_DROPSHIPPING_API_KEY||"").trim();if(!apiKey)return json({error:"Integração CJ sem credencial no ambiente Preview."},503);
    try{
      const ar=await fetch("https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({apiKey})}),auth=await ar.json().catch(()=>null),token=String(auth?.data?.accessToken||"");
      if(!ar.ok||auth?.success!==true||!token)throw new Error("CJ_AUTH_FAILED");
      const fr=await fetch("https://developers.cjdropshipping.com/api2.0/v1/logistic/freightCalculate",{method:"POST",headers:{"CJ-Access-Token":token,"Content-Type":"application/json"},body:JSON.stringify({startCountryCode:[...origins][0],endCountryCode:"BR",zip:cep,products})}),freight=await fr.json().catch(()=>null);
      if(!fr.ok||(freight?.result!==true&&freight?.success!==true))throw new Error("CJ_FREIGHT_FAILED");
      const quotes=(Array.isArray(freight?.data)?freight.data:[]).map(row=>{const usd=Number(row.totalPostageFee??((Number(row.logisticPrice)||0)+(Number(row.taxesFee)||0)+(Number(row.clearanceOperationFee)||0))),name=text(row.logisticName||row.option?.enName||row.channel?.enName,200);return{id:name,name,company:"CJ Dropshipping",price:Number.isFinite(usd)&&usd>=0?Number((usd*exchangeRate).toFixed(2)):null,currency:"BRL",originalPriceUsd:Number.isFinite(usd)?usd:null,delivery_time:text(row.logisticAging||row.arrivalTime||row.option?.arrivalTime,80)};}).filter(row=>row.id&&row.price!==null);
      if(!quotes.length)return json({error:"A CJ não retornou método de envio para este produto e CEP."},422);
      return json({quotes,provider:"cj_dropshipping",originCountryCode:[...origins][0],destinationCountryCode:"BR",exchangeRate,message:"Frete estimado pela CJ em reais usando o câmbio de referência registrado no produto. O valor será recalculado antes da criação do pedido."});
    }catch(error){console.error("[WOG CHECKOUT] CJ freight quote failed:",error?.message||error);return json({error:"Não foi possível consultar o frete da CJ agora. Tente novamente."},502);}
  }

  // Cotação Melhor Envio; o servidor consulta novamente no checkout antes de criar o pedido.
  if (path === "store/shipping/quote" && method === "POST") {
    const melhorEnvioUrl = getMelhorEnvioSandboxUrl(env);
    const originCep = String(env.MELHORENVIO_FROM_POSTAL_CODE || "").replace(/\D/g, "");
    let melhorEnvioToken = null;
    try { melhorEnvioToken = await getMelhorEnvioAccessToken(env); } catch (error) {
      console.error("[WOG] Falha ao obter token Melhor Envio:", error?.message || error);
      return json({error:"Autorização do Melhor Envio indisponível. Conecte ou renove o aplicativo no painel."},503);
    }
    if (!melhorEnvioToken || originCep.length !== 8 || !melhorEnvioUrl) {
      return json({
        error: "Frete de homologação não configurado. Verifique o token, o CEP de origem com 8 dígitos e o endpoint sandbox do Melhor Envio; ou escolha retirada na loja."
      }, 503);
    }

    const body = await requireBody(request);
    if (!body) return json({ error: "Dados da cotação inválidos." }, 400);
    const cep = text(body.postalCode, 9).replace(/\D/g, "");
    if (cep.length !== 8) return json({ error: "CEP de destino inválido." }, 400);

    const items = Array.isArray(body.items) ? body.items.slice(0, 30) : [];
    if (!items.length) return json({ error: "Informe os produtos para cotação." }, 400);

    const variantIds = items.map(item => text(item?.variantId, 80));
    if (variantIds.some(id => !id) || new Set(variantIds).size !== variantIds.length) {
      return json({ error: "Itens inválidos ou repetidos para cotação." }, 400);
    }

    const rows = await env.DB.prepare(`SELECT v.id,v.weight_grams,v.package_height_cm,
        v.package_width_cm,v.package_length_cm,v.price_cents
      FROM product_variants v
      WHERE v.id IN (${variantIds.map(() => "?").join(",")})`)
      .bind(...variantIds).all();
    const variants = rows.results || [];
    if (variants.length !== variantIds.length) {
      return json({ error: "Um ou mais produtos não foram encontrados para cotação." }, 400);
    }

    const invalidLogistics = variants.some(v =>
      !Number.isFinite(Number(v.weight_grams)) || Number(v.weight_grams) <= 0 ||
      !Number.isFinite(Number(v.package_width_cm)) || Number(v.package_width_cm) <= 0 ||
      !Number.isFinite(Number(v.package_height_cm)) || Number(v.package_height_cm) <= 0 ||
      !Number.isFinite(Number(v.package_length_cm)) || Number(v.package_length_cm) <= 0 ||
      !Number.isFinite(Number(v.price_cents)) || Number(v.price_cents) < 0
    );
    if (invalidLogistics) {
      return json({
        error: "Há produto com peso, dimensões ou preço inválido. Confira a ficha logística e informe as medidas da embalagem individual em centímetros e o peso em gramas."
      }, 409);
    }

    const products = items.map(item => {
      const variant = variants.find(v => v.id === item.variantId);
      const quantity = Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1)));
      return {
        id: String(variant.id),
        width: Number(variant.package_width_cm),
        height: Number(variant.package_height_cm),
        length: Number(variant.package_length_cm),
        weight: Number(variant.weight_grams) / 1000,
        insurance_value: Number(variant.price_cents) / 100,
        quantity
      };
    });

    const payload = {
      from: { postal_code: originCep },
      to: { postal_code: cep },
      products,
      options: { receipt: false, own_hand: false }
    };

    let response, result;
    try {
      response = await fetch(melhorEnvioUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${melhorEnvioToken}`,
          "Content-Type": "application/json",
          Accept: "application/json",
          "User-Agent": "WOG COMPUTER (comercial@wogcomputer.com.br)"
        },
        body: JSON.stringify(payload)
      });
      result = await response.json().catch(() => null);
    } catch (error) {
      console.error("[WOG V5] Falha de comunicação com Melhor Envio:", error?.message || error);
      return json({ error: "Não foi possível conectar ao Melhor Envio. Tente novamente em instantes." }, 502);
    }

    if (!response.ok) {
      console.error("[WOG V5] Melhor Envio recusou a cotação:", {
        httpStatus: response.status,
        response: result
      });
      const apiMessage = typeof result?.message === "string" ? text(result.message, 240) : "";
      return json({
        error: "O Melhor Envio recusou a cotação. Confira o CEP de origem, o CEP de destino e os dados logísticos dos produtos.",
        details: apiMessage || `Resposta HTTP ${response.status}.`
      }, 502);
    }

    const serviceResults = Array.isArray(result) ? result : [];
    const quotes = serviceResults
      .filter(service => !service?.error)
      .map(service => ({
        id: service.id,
        name: service.name,
        company: service.company?.name || "",
        price: Number(service.custom_price ?? service.price),
        delivery_time: service.custom_delivery_time ?? service.delivery_time
      }))
      .filter(quote => quote.id != null && Number.isFinite(quote.price) && quote.price >= 0);

    if (!quotes.length) {
      const failures = serviceResults
        .filter(service => service?.error)
        .slice(0, 5)
        .map(service => ({
          service: text(service.name || service.company?.name || "Transportadora", 80),
          reason: typeof service.error === "string"
            ? text(service.error, 240)
            : text(JSON.stringify(service.error), 240)
        }));
      console.warn("[WOG V5] Nenhum serviço disponível no Melhor Envio:", failures);
      return json({
        error: "O Melhor Envio não encontrou transportadoras disponíveis para este envio. Confira as dimensões e o peso da embalagem, os CEPs e os serviços habilitados no Sandbox.",
        details: failures
      }, 422);
    }

    return json({ quotes });
  }

  // Consulta segura do Pix: autentica o comprador e consulta a Order no Mercado Pago.
  if(path==="store/checkout/pix-status" && method==="GET"){
    const customer=await currentCustomer(request,env);
    if(!customer)return json({error:"Sessão do cliente expirada. Entre novamente na Área do Cliente."},401);
    const orderNumber=text(url.searchParams.get("orderNumber"),40);
    if(!orderNumber)return json({error:"Número do pedido não informado."},400);
    const order=await env.DB.prepare("SELECT id,order_number,payment_status,status FROM orders WHERE order_number=? AND customer_id=? LIMIT 1")
      .bind(orderNumber,customer.customer_id).first();
    if(!order)return json({error:"Pedido não encontrado para esta conta."},404);
    const payment=await env.DB.prepare("SELECT id,raw_reference,status FROM payments WHERE order_id=? AND provider='mercadopago' ORDER BY created_at DESC LIMIT 1")
      .bind(order.id).first();
    if(!payment?.raw_reference)return json({error:"Referência do pagamento ainda não disponível."},409);
    if(order.payment_status==="paid")return json({ok:true,paid:true,orderNumber:order.order_number});
    let response,data;
    try{
      response=await fetch("https://api.mercadopago.com/v1/orders/"+encodeURIComponent(payment.raw_reference),{
        headers:{Authorization:"Bearer "+env.MP_ACCESS_TOKEN,Accept:"application/json"}
      });
      data=await response.json().catch(()=>({}));
    }catch(error){
      console.warn("[WOG PIX STATUS] Consulta temporariamente indisponível:",String(error?.message||error).slice(0,120));
      return json({ok:true,pending:true,retry:true,orderNumber:order.order_number},200);
    }
    if(!response.ok){
      const retry=response.status===429||response.status>=500;
      console.warn("[WOG PIX STATUS] Consulta da Order recusada pelo Mercado Pago:",{
        httpStatus:response.status,providerError:String(data?.error||"").slice(0,80)
      });
      return json({ok:false,pending:retry,retry,orderNumber:order.order_number,
        providerHttpStatus:response.status,
        error:response.status===401||response.status===403
          ?"O Mercado Pago recusou a credencial de consulta. O administrador precisa revisar MP_ACCESS_TOKEN no Preview."
          :response.status===404
            ?"A Order não foi localizada no Mercado Pago. Não inicie outra cobrança antes de conferir o pedido."
            :retry
              ?"O Mercado Pago está temporariamente indisponível. Vamos tentar consultar novamente."
              :"Não foi possível consultar a Order no Mercado Pago. O pedido foi preservado; procure o atendimento WOG."},retry?503:502);
    }
    const payments=Array.isArray(data?.transactions?.payments)?data.transactions.payments:[];
    const transaction=payments.find(row=>String(row?.payment_method?.id||"").toLowerCase()==="pix"||
      String(row?.payment_method?.type||"").toLowerCase()==="bank_transfer")||payments[0]||null;
    // A Orders API documenta os dados Pix em transactions.payments[].payment_method.
    // Mantemos fallbacks defensivos sem registrar nem expor dados pessoais.
    const method=transaction?.payment_method||data?.payment_method||data?.transaction?.payment_method||{};
    const qrCode=String(method.qr_code||transaction?.qr_code||data?.qr_code||"");
    const qrCodeBase64=String(method.qr_code_base64||transaction?.qr_code_base64||data?.qr_code_base64||"");
    const ticketUrl=String(method.ticket_url||transaction?.ticket_url||data?.ticket_url||"");
    if(qrCode||qrCodeBase64||ticketUrl){
      return json({ok:true,pending:false,paid:false,orderNumber:order.order_number,providerOrderId:data.id,
        pix:{qrCode,qrCodeBase64,ticketUrl,paymentStatus:transaction?.status||data.status||"action_required",
          paymentStatusDetail:transaction?.status_detail||data.status_detail||"waiting_transfer",
          expiresAt:transaction?.date_of_expiration||transaction?.expiration_time||data.expiration_time||null}});
    }
    const providerStatus=String(data.status||transaction?.status||"processing");
    const providerDetail=String(data.status_detail||transaction?.status_detail||"");
    if(["failed","canceled","cancelled","expired","rejected"].includes(String(transaction?.status||data.status||"").toLowerCase())){
      return json({ok:false,pending:false,failed:true,orderNumber:order.order_number,
        providerStatus,providerDetail,message:"O Mercado Pago não conseguiu concluir a geração deste Pix. Consulte o pedido antes de iniciar outra cobrança."},200);
    }
    return json({ok:true,pending:true,retry:true,orderNumber:order.order_number,
      providerStatus,providerDetail,transactionFound:!!transaction,
      paymentMethodId:String(method.id||""),
      pixDataAvailable:{qrCode:!!qrCode,qrCodeBase64:!!qrCodeBase64,ticketUrl:!!ticketUrl}},200);
  }

  // Checkout: preço e estoque sempre conferidos no D1; nenhum valor do navegador é confiado.
  if (path === "store/checkout" && method === "POST") {
    await expirePendingReservations(env);
    const body=await requireBody(request);
    if(!body)return json({error:"Dados inválidos."},400);
    if(!env.MP_ACCESS_TOKEN)return json({error:"Pagamento ainda não configurado. O administrador deve cadastrar as credenciais do Mercado Pago."},503);
    const authenticatedCustomer=await currentCustomer(request,env);
    if(!authenticatedCustomer)return json({error:"Para concluir uma compra, entre ou crie sua conta na Área do Cliente."},401);
    const suppliedCustomer=body.customer||{};
    const customerProfile=await env.DB.prepare("SELECT person_type,document_type,document_enc,document_masked FROM customer_profiles WHERE customer_id=?").bind(authenticatedCustomer.customer_id).first().catch(()=>null);
    if(!customerProfile?.document_enc)return json({error:"Complete seu cadastro com CPF/CNPJ na Área do Cliente antes de concluir a compra."},409);
    const addressCount=await env.DB.prepare("SELECT COUNT(*) AS total FROM customer_addresses WHERE customer_id=?").bind(authenticatedCustomer.customer_id).first();
    if(Number(addressCount?.total||0)<1)return json({error:"Cadastre ao menos um endereço na Área do Cliente antes de concluir a compra."},409);
    const customer={name:authenticatedCustomer.name,email:authenticatedCustomer.email,phone:authenticatedCustomer.phone,document:suppliedCustomer.document};
    const name=text(customer.name,160),email=text(customer.email,190).toLowerCase(),phone=text(customer.phone,30);
    if(!name||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!phone)return json({error:"Confira nome, e-mail e telefone do cadastro."},400);
    let recipientDocument=String(customer.document||"").replace(/\D/g,"");
    if(!recipientDocument){try{recipientDocument=await wogPiiDecrypt(env,customerProfile.document_enc)}catch(error){console.error("[WOG] Falha ao ler documento fiscal cadastrado:",error?.message||error);return json({error:"Não foi possível ler com segurança o CPF/CNPJ cadastrado. Atualize seu cadastro ou contate a administração."},503)}}
    if(!isValidCpfCnpj(recipientDocument))return json({error:"O CPF/CNPJ do cadastro está inválido. Atualize os dados antes de concluir a compra."},409);
    const recipientDocumentType=recipientDocument.length===11?"cpf":"cnpj";
    let recipientDocumentEnc=null;
    try{recipientDocumentEnc=await wogPiiEncrypt(env,recipientDocument)}
    catch(error){console.error("[WOG] Falha ao proteger documento fiscal:",error?.message||error);return json({error:"Não foi possível proteger os dados fiscais. O pedido não foi criado; contate a administração."},503)}
    const method=["pix","credit_card","debit_card","boleto"].includes(body.paymentMethod)?body.paymentMethod:"pix";
    const paymentSetting=await env.DB.prepare("SELECT value_json FROM store_settings WHERE key='payment_methods'").first();
    let enabledMethods={pix:true,credit_card:true,debit_card:true,boleto:true};
    try { if(paymentSetting) enabledMethods={...enabledMethods,...JSON.parse(paymentSetting.value_json)}; } catch {}
    if(enabledMethods[method]!==true) return json({error:"Esta forma de pagamento está temporariamente indisponível."},400);
    const items=Array.isArray(body.items)?body.items.slice(0,30):[];
    if(!items.length)return json({error:"Carrinho vazio."},400);
    const ids=items.map(x=>text(x.variantId,80));
    if(ids.some(x=>!x)||new Set(ids).size!==ids.length)return json({error:"Itens inválidos ou repetidos."},400);
    const variants=await env.DB.prepare(`SELECT v.id,v.product_id,v.sku,v.price_cents,v.cost_price_cents,v.stock_quantity,v.reserved_quantity,v.is_active,
      p.name,p.status,
      (SELECT sp.id FROM supplier_products sp JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id AND si.provider_code='cj_dropshipping' AND si.status='connected' WHERE sp.variant_id=v.id AND sp.dropship_enabled=1 ORDER BY sp.last_stock_sync_at DESC LIMIT 1) AS supplier_product_id,
      (SELECT sp.supplier_id FROM supplier_products sp JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id AND si.provider_code='cj_dropshipping' AND si.status='connected' WHERE sp.variant_id=v.id AND sp.dropship_enabled=1 ORDER BY sp.last_stock_sync_at DESC LIMIT 1) AS supplier_id,
      (SELECT sp.dropship_enabled FROM supplier_products sp JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id AND si.provider_code='cj_dropshipping' AND si.status='connected' WHERE sp.variant_id=v.id AND sp.dropship_enabled=1 ORDER BY sp.last_stock_sync_at DESC LIMIT 1) AS dropship_enabled,
      (SELECT sp.supplier_stock_quantity FROM supplier_products sp JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id AND si.provider_code='cj_dropshipping' AND si.status='connected' WHERE sp.variant_id=v.id AND sp.dropship_enabled=1 ORDER BY sp.last_stock_sync_at DESC LIMIT 1) AS supplier_stock_quantity,
      (SELECT sp.supplier_stock_status FROM supplier_products sp JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id AND si.provider_code='cj_dropshipping' AND si.status='connected' WHERE sp.variant_id=v.id AND sp.dropship_enabled=1 ORDER BY sp.last_stock_sync_at DESC LIMIT 1) AS supplier_stock_status,
      (SELECT sp.min_stock_buffer FROM supplier_products sp JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id AND si.provider_code='cj_dropshipping' AND si.status='connected' WHERE sp.variant_id=v.id AND sp.dropship_enabled=1 ORDER BY sp.last_stock_sync_at DESC LIMIT 1) AS min_stock_buffer,
      (SELECT sp.last_stock_sync_at FROM supplier_products sp JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id AND si.provider_code='cj_dropshipping' AND si.status='connected' WHERE sp.variant_id=v.id AND sp.dropship_enabled=1 ORDER BY sp.last_stock_sync_at DESC LIMIT 1) AS last_stock_sync_at,
      (SELECT sp.sync_status FROM supplier_products sp JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id AND si.provider_code='cj_dropshipping' AND si.status='connected' WHERE sp.variant_id=v.id AND sp.dropship_enabled=1 ORDER BY sp.last_stock_sync_at DESC LIMIT 1) AS sync_status,
      (SELECT sp.external_product_id FROM supplier_products sp JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id AND si.provider_code='cj_dropshipping' AND si.status='connected' WHERE sp.variant_id=v.id AND sp.dropship_enabled=1 ORDER BY sp.last_stock_sync_at DESC LIMIT 1) AS external_product_id,
      (SELECT sp.external_variant_id FROM supplier_products sp JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id AND si.provider_code='cj_dropshipping' AND si.status='connected' WHERE sp.variant_id=v.id AND sp.dropship_enabled=1 ORDER BY sp.last_stock_sync_at DESC LIMIT 1) AS external_variant_id,
      v.attributes_json,
      (SELECT si.id FROM supplier_products sp JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id AND si.provider_code='cj_dropshipping' AND si.status='connected' WHERE sp.variant_id=v.id AND sp.dropship_enabled=1 ORDER BY sp.last_stock_sync_at DESC LIMIT 1) AS supplier_integration_id,
      (SELECT si.status FROM supplier_products sp JOIN supplier_integrations si ON si.supplier_id=sp.supplier_id AND si.provider_code='cj_dropshipping' WHERE sp.variant_id=v.id AND sp.dropship_enabled=1 ORDER BY sp.last_stock_sync_at DESC LIMIT 1) AS supplier_integration_status
      FROM product_variants v JOIN products p ON p.id=v.product_id
      WHERE v.id IN (${ids.map(()=>"?").join(",")})`).bind(...ids).all();
    if((variants.results||[]).length!==items.length)return json({error:"Um ou mais produtos não estão disponíveis."},409);
    let subtotal=0,normalized=[],cjAccessToken=null;
     const cjDetailCache=new Map();
     for(const it of items){
       const v=variants.results.find(x=>x.id===it.variantId),qty=Math.max(1,Math.min(20,Math.floor(Number(it.quantity)||0)));
       if(!v)return json({error:"Um ou mais produtos não estão disponíveis."},409);
       const physicalAvailable=Number(v.stock_quantity||0)-Number(v.reserved_quantity||0);
       let remoteAvailable=Number(v.supplier_stock_quantity||0)-Number(v.min_stock_buffer||0);
       let remoteConfirmed=false;
       const physicalReady=physicalAvailable>=qty;
       // O estoque sincronizado é informativo. Dropshipping exige consulta CJ em tempo real.
       if(!physicalReady&&Number(v.dropship_enabled)===1){
         let attributes={};try{attributes=JSON.parse(v.attributes_json||"{}")||{};}catch{}
         const originCountryCode=String(attributes.originCountryCode||"").toUpperCase();
         const productId=text(v.external_product_id,200),externalVariantId=text(v.external_variant_id,200);
         if(v.supplier_integration_status!=="connected"||!productId||!externalVariantId||!/^[A-Z]{2}$/.test(originCountryCode))
           return json({error:`Não foi possível confirmar o estoque real de ${v.name} na CJ. O produto não pode ser vendido neste momento.`},503);
         if(!cjAccessToken){
           const apiKey=String(env.CJ_DROPSHIPPING_API_KEY||"").trim();
           if(!apiKey)return json({error:"A consulta de estoque CJ está temporariamente indisponível. Nenhuma cobrança foi iniciada."},503);
           try{
             const authResponse=await fetch("https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({apiKey})});
             const auth=await authResponse.json().catch(()=>null);
             cjAccessToken=String(auth?.data?.accessToken||"");
             if(!authResponse.ok||auth?.success!==true||!cjAccessToken)throw new Error("CJ_AUTH_FAILED");
           }catch(error){
             console.error("[WOG CHECKOUT] CJ authentication failed:",error?.message||error);
             return json({error:"Não foi possível consultar o estoque real da CJ. Tente novamente em instantes; nenhuma cobrança foi iniciada."},503);
           }
         }
         let liveProduct=cjDetailCache.get(productId);
         if(!liveProduct){
           try{
             const detailResponse=await fetch("https://developers.cjdropshipping.com/api2.0/v1/product/productDetail/query",{method:"POST",headers:{"CJ-Access-Token":cjAccessToken,"Content-Type":"application/json"},body:JSON.stringify({id:productId})});
             const detail=await detailResponse.json().catch(()=>null);
             if(!detailResponse.ok||(detail?.result!==true&&detail?.success!==true)||!detail?.data)throw new Error("CJ_DETAIL_FAILED");
             liveProduct=detail.data;cjDetailCache.set(productId,liveProduct);
           }catch(error){
             console.error("[WOG CHECKOUT] CJ live inventory lookup failed:",{productId,error:error?.message||error});
             await env.DB.prepare("UPDATE supplier_products SET sync_status='stale' WHERE id=?").bind(v.supplier_product_id).run();
             return json({error:`A CJ não confirmou o estoque de ${v.name} agora. A compra foi interrompida sem cobrança.`},503);
           }
         }
         const liveVariants=Array.isArray(liveProduct.variants)?liveProduct.variants:(Array.isArray(liveProduct.stanProducts)?liveProduct.stanProducts:[]);
         const liveVariant=liveVariants.find(row=>String(row.vid||row.id||"")===externalVariantId);
         const inventoryRows=Array.isArray(liveProduct.variantInventory)?liveProduct.variantInventory:[];
         const fallbackInventory=inventoryRows.find(row=>String(row.vid||"")===externalVariantId)?.inventory;
         const inventory=Array.isArray(liveVariant?.inventories)?liveVariant.inventories:(Array.isArray(fallbackInventory)?fallbackInventory:[]);
         const stockRow=inventory.find(row=>String(row.countryCode||"").toUpperCase()===originCountryCode);
         const liveQuantity=Number(stockRow?.totalInventory??stockRow?.inventory);
         if(!liveVariant||!stockRow||!Number.isFinite(liveQuantity)||liveQuantity<0){
           await env.DB.prepare("UPDATE supplier_products SET sync_status='stale' WHERE id=?").bind(v.supplier_product_id).run();
           return json({error:`A CJ não confirmou a quantidade disponível de ${v.name} no armazém selecionado. Nenhuma cobrança foi iniciada.`},503);
         }
         const safeQuantity=Math.floor(liveQuantity),buffer=Math.max(0,Number(v.min_stock_buffer)||0);
         remoteAvailable=Math.max(0,safeQuantity-buffer);
         const remoteStatus=remoteAvailable>0?"in_stock":"out_of_stock";
         await env.DB.batch([
           env.DB.prepare("UPDATE supplier_products SET supplier_stock_quantity=?,supplier_stock_status=?,last_stock_sync_at=CURRENT_TIMESTAMP,sync_status='ok' WHERE id=?").bind(safeQuantity,remoteStatus,v.supplier_product_id),
           env.DB.prepare("INSERT INTO supplier_inventory_snapshots(id,supplier_product_id,quantity,availability,unit_cost_cents,currency,source_updated_at) VALUES(?,?,?,?,?,?,?)")
             .bind(randomId(),v.supplier_product_id,safeQuantity,remoteStatus,v.cost_price_cents??null,"USD",text(stockRow.updatedAt||stockRow.updateTime,80)||null)
         ]);
         remoteConfirmed=true;
       }
       const dropshipReady=Boolean(Number(v.dropship_enabled)===1&&v.supplier_integration_status==="connected"&&remoteConfirmed&&remoteAvailable>=qty);
       if(v.is_active!==1||v.status!=="ativo"||(!physicalReady&&!dropshipReady)||v.price_cents<=0)
         return json({error:`${v.name} está sem estoque suficiente no fornecedor ou indisponível. A CJ foi consultada em tempo real; nenhuma cobrança foi iniciada.`},409);
       subtotal+=v.price_cents*qty;normalized.push({...v,quantity:qty,total:v.price_cents*qty,is_dropship:!physicalReady&&dropshipReady});
     }
     let shipping=0,shippingMethod="pickup",address=null,orderServiceId=null;
    const deliveryGroups=[];
    const ownItems=normalized.filter(item=>!item.is_dropship),cjItems=normalized.filter(item=>item.is_dropship);
    const suppliedGroups=body.shipping?.groups&&typeof body.shipping.groups==="object"?body.shipping.groups:null;
    const legacyMethod=String(body.shipping?.method||"");
    const groupInput=suppliedGroups||{
      ...(ownItems.length?{wog:{method:legacyMethod==="melhor_envio"?"melhor_envio":"pickup",serviceId:body.shipping?.serviceId,postalCode:body.shipping?.postalCode,address:body.shipping?.address}}:{}),
      ...(cjItems.length?{cj:{method:"cj_dropshipping",serviceId:body.shipping?.serviceId,postalCode:body.shipping?.postalCode,address:body.shipping?.address}}:{})
    };
    const destinationFor=input=>({...((input&&typeof input==="object")?input.address||{}:{}),postalCode:text(input?.postalCode,9).replace(/\D/g,"")});
    const validateDestination=dest=>dest.postalCode.length===8&&text(dest.street,180)&&text(dest.number,30)&&text(dest.district,100)&&text(dest.city,100)&&text(dest.state,2);
    if(ownItems.length){
      const input=groupInput.wog;
      if(!input||!["pickup","melhor_envio"].includes(String(input.method||"")))return json({error:"Selecione a forma de entrega dos produtos WOG."},400);
      if(input.method==="pickup"){
        deliveryGroups.push({key:"wog",kind:"wog",supplierId:null,providerCode:"wog",method:"pickup",shippingCents:0,serviceId:null,address:{},quote:{method:"pickup"},items:ownItems});
      }else{
        const dest=destinationFor(input),cep=dest.postalCode;
        if(!validateDestination(dest))return json({error:"Informe CEP e endereço completo para a entrega dos produtos WOG."},400);
        const melhorEnvioUrl=getMelhorEnvioSandboxUrl(env);let token=null;
        try{token=await getMelhorEnvioAccessToken(env)}catch{return json({error:"Autorização do Melhor Envio indisponível. Reconecte o aplicativo Sandbox."},503)}
        const originCep=String(env.MELHORENVIO_FROM_POSTAL_CODE||"").replace(/\D/g,"");
        if(!token||originCep.length!==8||!melhorEnvioUrl)return json({error:"Frete WOG não configurado no Preview. Escolha retirada ou configure o Melhor Envio Sandbox."},503);
        const idsWog=ownItems.map(x=>x.id);
        const rowsWog=await env.DB.prepare(`SELECT id,weight_grams,package_height_cm,package_width_cm,package_length_cm,price_cents FROM product_variants WHERE id IN (${idsWog.map(()=>"?").join(",")})`).bind(...idsWog).all();
        if((rowsWog.results||[]).length!==ownItems.length||rowsWog.results.some(v=>!v.weight_grams||!v.package_width_cm||!v.package_height_cm||!v.package_length_cm))return json({error:"Há produto WOG sem peso ou dimensões logísticas válidas."},409);
        const quoteProducts=ownItems.map(item=>{const v=rowsWog.results.find(row=>row.id===item.id);return{id:item.id,width:Number(v.package_width_cm),height:Number(v.package_height_cm),length:Number(v.package_length_cm),weight:Number(v.weight_grams)/1000,insurance_value:Number(v.price_cents)/100,quantity:item.quantity}});
        const response=await fetch(melhorEnvioUrl,{method:"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json",Accept:"application/json","User-Agent":"WOG COMPUTER (comercial@wogcomputer.com.br)"},body:JSON.stringify({from:{postal_code:originCep},to:{postal_code:cep},products:quoteProducts,options:{receipt:false,own_hand:false}})});
        const quoteData=await response.json().catch(()=>[]);
        const selected=(Array.isArray(quoteData)?quoteData:[]).find(row=>String(row.id)===String(input.serviceId)&&!row.error);
        if(!response.ok||!selected||!Number.isFinite(Number(selected.custom_price??selected.price)))return json({error:"A cotação do Melhor Envio para os produtos WOG expirou ou não está disponível. Calcule novamente."},409);
        const cents=Math.round(Number(selected.custom_price??selected.price)*100);
        deliveryGroups.push({key:"wog",kind:"wog",supplierId:null,providerCode:"wog",method:"melhor_envio",shippingCents:cents,serviceId:String(selected.id),address:dest,quote:{id:selected.id,name:selected.name,company:selected.company?.name||"",priceCents:cents,deliveryTime:selected.custom_delivery_time??selected.delivery_time},items:ownItems});
      }
    }
    if(cjItems.length){
      const input=groupInput.cj;
      if(!input||input.method!=="cj_dropshipping")return json({error:"A entrega dos produtos CJ deve ser cotada diretamente com o fornecedor."},400);
      const dest=destinationFor(input),cep=dest.postalCode;
      if(!validateDestination(dest))return json({error:"Informe CEP e endereço completo para a entrega dos produtos CJ."},400);
      const origins=new Set(),suppliers=new Set(),cjProducts=[];let exchangeRate=0;
      for(const item of cjItems){let attrs={};try{attrs=JSON.parse(item.attributes_json||"{}")||{}}catch{}const origin=String(attrs.originCountryCode||"").toUpperCase(),rate=Number(attrs.exchangeRate||0);if(!/^[A-Z]{2}$/.test(origin)||!item.external_variant_id||!Number.isFinite(rate)||rate<=0)return json({error:"Origem, variante ou câmbio de referência ausente em um produto CJ."},409);origins.add(origin);suppliers.add(item.supplier_id);if(!exchangeRate)exchangeRate=rate;cjProducts.push({quantity:item.quantity,vid:item.external_variant_id})}
      if(origins.size!==1||suppliers.size!==1)return json({error:"Os produtos CJ precisam pertencer ao mesmo fornecedor e armazém de origem para compartilhar uma cotação. Separe a compra até que os grupos múltiplos de fornecedores sejam habilitados."},409);
      const apiKey=String(env.CJ_DROPSHIPPING_API_KEY||"").trim();if(!apiKey)return json({error:"A integração CJ está sem credencial no ambiente Preview."},503);
      try{
        if(!cjAccessToken){
          const ar=await fetch("https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({apiKey})}),auth=await ar.json().catch(()=>null);
          cjAccessToken=String(auth?.data?.accessToken||"");
          if(!ar.ok||auth?.success!==true||!cjAccessToken)throw new Error("CJ_AUTH_FAILED_"+String(auth?.code||ar.status));
        }
        const fr=await fetch("https://developers.cjdropshipping.com/api2.0/v1/logistic/freightCalculate",{method:"POST",headers:{"CJ-Access-Token":cjAccessToken,"Content-Type":"application/json"},body:JSON.stringify({startCountryCode:[...origins][0],endCountryCode:"BR",zip:cep,products:cjProducts})}),freight=await fr.json().catch(()=>null);
        if(!fr.ok||(freight?.result!==true&&freight?.success!==true))throw new Error("CJ_FREIGHT_FAILED_"+String(freight?.code||fr.status));

        const selected=(Array.isArray(freight?.data)?freight.data:[]).find(row=>String(row.logisticName||row.option?.enName||row.channel?.enName||"")===String(input.serviceId));
        const usd=Number(selected?.totalPostageFee??((Number(selected?.logisticPrice)||0)+(Number(selected?.taxesFee)||0)+(Number(selected?.clearanceOperationFee)||0)));
        if(!selected||!Number.isFinite(usd)||usd<0)return json({error:"Método de envio CJ inválido ou cotação expirada. Consulte novamente."},409);
        const cents=Math.round(usd*exchangeRate*100),supplierId=[...suppliers][0];
        deliveryGroups.push({key:"supplier:"+supplierId,kind:"supplier",supplierId,providerCode:"cj_dropshipping",method:"cj_dropshipping",shippingCents:cents,serviceId:String(input.serviceId),address:dest,quote:{name:String(input.serviceId),priceUsd:usd,exchangeRate,priceCents:cents},items:cjItems});
      }catch(error){console.error("[WOG CHECKOUT] CJ mixed freight revalidation failed:",error?.message||error);return json({error:"A CJ não confirmou o frete no fechamento. Nenhuma cobrança foi iniciada; consulte novamente."},503)}
    }
    if(!deliveryGroups.length)return json({error:"Não foi possível montar os grupos de entrega do pedido."},409);
    shipping=deliveryGroups.reduce((sum,group)=>sum+group.shippingCents,0);
    const firstAddress=deliveryGroups.find(group=>group.address&&Object.keys(group.address).length)?.address||null;
    address=firstAddress;
    shippingMethod=deliveryGroups.length>1?"mixed":deliveryGroups[0].method==="pickup"?"retirada":deliveryGroups[0].method;
    orderServiceId=deliveryGroups.length===1&&deliveryGroups[0].method==="melhor_envio"?Number(deliveryGroups[0].serviceId):null;
    const orderId=randomId(),orderNumber=`WOG-${new Date().toISOString().slice(2,10).replace(/-/g,"")}-${crypto.randomUUID().slice(0,6).toUpperCase()}`;
    const total=subtotal+shipping;
    // CRM V5.2.0: reutiliza a ficha pelo e-mail normalizado para evitar duplicar o comprador.
    const existingCustomer=await env.DB.prepare("SELECT id FROM customers WHERE email=? COLLATE NOCASE ORDER BY created_at ASC LIMIT 1").bind(email).first();
    const customerId=authenticatedCustomer?.customer_id||existingCustomer?.id||randomId(),paymentId=randomId();
    const customerStatement=existingCustomer
      ? env.DB.prepare("UPDATE customers SET name=?,phone=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(name,phone,customerId)
      : env.DB.prepare("INSERT INTO customers(id,name,email,phone) VALUES(?,?,?,?)").bind(customerId,name,email,phone);
    const statements=[
      customerStatement,
      env.DB.prepare(`INSERT INTO orders(id,customer_id,order_number,status,subtotal_cents,shipping_cents,total_cents,payment_status,shipping_method,shipping_address_json,shipping_service_id,recipient_document_enc,recipient_document_type)
        VALUES(?,?,?,'pending_payment',?,?,?,'pending',?,?,?,?,?)`).bind(orderId,customerId,orderNumber,subtotal,shipping,total,shippingMethod,JSON.stringify(address||{}),orderServiceId,recipientDocumentEnc,recipientDocumentType)
    ];
    if(deliveryGroups.some(group=>group.method==='melhor_envio'||group.method==='cj_dropshipping')&&address){
      const postalCode=text(address.postalCode||address.postal_code,9).replace(/\D/g,"");
      statements.push(env.DB.prepare(`INSERT INTO customer_addresses(id,customer_id,recipient,postal_code,street,number,complement,district,city,state,is_default)
        SELECT ?,?,?,?,?,?,?,?,?,?,CASE WHEN EXISTS(SELECT 1 FROM customer_addresses WHERE customer_id=?) THEN 0 ELSE 1 END
        WHERE NOT EXISTS(SELECT 1 FROM customer_addresses WHERE customer_id=? AND postal_code=? AND street=? AND number=?)`)
        .bind(randomId(),customerId,name,postalCode,text(address.street,180),text(address.number,30),text(address.complement,120),text(address.district,100),text(address.city,100),text(address.state,2),customerId,customerId,postalCode,text(address.street,180),text(address.number,30)));
    }
    const reservationChecks=[],fulfillmentGroups=new Map(),orderItemByVariant=new Map();
    for(const v of normalized){
      if(!v.is_dropship){
        reservationChecks.push({item:v,index:statements.length});
        statements.push(env.DB.prepare("UPDATE product_variants SET reserved_quantity=reserved_quantity+? WHERE id=? AND (stock_quantity-reserved_quantity)>=?").bind(v.quantity,v.id,v.quantity));
      }
      const orderItemId=randomId();
      orderItemByVariant.set(v.id,orderItemId);
      statements.push(env.DB.prepare("INSERT INTO order_items(id,order_id,variant_id,product_name_snapshot,sku_snapshot,quantity,unit_price_cents,total_cents) VALUES(?,?,?,?,?,?,?,?)")
        .bind(orderItemId,orderId,v.id,v.name,v.sku,v.quantity,v.price_cents,v.total));
      if(v.is_dropship&&v.supplier_id&&v.supplier_product_id){
        if(!fulfillmentGroups.has(v.supplier_id))fulfillmentGroups.set(v.supplier_id,{supplierId:v.supplier_id,integrationId:v.supplier_integration_id||null,items:[]});
        fulfillmentGroups.get(v.supplier_id).items.push({orderItemId,supplierProductId:v.supplier_product_id,quantity:v.quantity,unitCostCents:Number(v.cost_price_cents||0)});
      }
    }
    for(const group of deliveryGroups){
      const deliveryGroupId=randomId();
      statements.push(env.DB.prepare("INSERT INTO order_delivery_groups(id,order_id,group_key,fulfillment_type,supplier_id,provider_code,delivery_method,shipping_cents,service_id,address_json,quote_snapshot_json,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,'pending')")
        .bind(deliveryGroupId,orderId,group.key,group.kind,group.supplierId,group.providerCode,group.method,group.shippingCents,group.serviceId,JSON.stringify(group.address||{}),JSON.stringify(group.quote||{})));
      for(const item of group.items){
        const orderItemId=orderItemByVariant.get(item.id);
        if(!orderItemId)throw new Error("ORDER_DELIVERY_ITEM_NOT_FOUND");
        statements.push(env.DB.prepare("INSERT INTO order_delivery_group_items(id,delivery_group_id,order_item_id,quantity) VALUES(?,?,?,?)")
          .bind(randomId(),deliveryGroupId,orderItemId,item.quantity));
      }
    }
    for(const group of fulfillmentGroups.values()){
      const fulfillmentId=randomId(),fulfillmentNumber=`WOG-F-${orderNumber}-${fulfillmentId.slice(0,6).toUpperCase()}`;
      statements.push(env.DB.prepare("INSERT INTO supplier_order_fulfillments(id,order_id,supplier_id,integration_id,fulfillment_number,idempotency_key,status,currency,supplier_cost_cents,shipping_cost_cents) VALUES(?,?,?,?,?,?,'pending','BRL',?,?)")
        .bind(fulfillmentId,orderId,group.supplierId,group.integrationId,fulfillmentNumber,`${orderId}:${group.supplierId}`,group.items.reduce((sum,item)=>sum+item.unitCostCents*item.quantity,0),(deliveryGroups.find(delivery=>delivery.kind==="supplier"&&delivery.supplierId===group.supplierId)?.shippingCents||0)));
      for(const item of group.items)statements.push(env.DB.prepare("INSERT INTO supplier_order_fulfillment_items(id,fulfillment_id,order_item_id,supplier_product_id,quantity,unit_cost_cents,total_cost_cents) VALUES(?,?,?,?,?,?,?)")
        .bind(randomId(),fulfillmentId,item.orderItemId,item.supplierProductId,item.quantity,item.unitCostCents,item.unitCostCents*item.quantity));
    }
    statements.push(env.DB.prepare("INSERT INTO payments(id,order_id,provider,method,status,amount_cents) VALUES(?,?,'mercadopago',?,'pending',?)").bind(paymentId,orderId,method,total));
    let reservationResults;
    try {
      reservationResults = await env.DB.batch(statements);
    } catch (error) {
      console.error("[WOG V5] Falha ao gravar pedido/reserva:", error?.stack || error);
      return json({error:"Não foi possível reservar o estoque. Atualize o carrinho e tente novamente."},409);
    }
    // UPDATE ... WHERE estoque_suficiente pode afetar zero linhas sem gerar erro SQL.
    // Conferimos cada UPDATE para impedir pedido com estoque não reservado.
    const failedReservation = reservationChecks.some(check =>
      !(reservationResults?.[check.index]?.meta?.changes > 0)
    );
    if (failedReservation) {
      const releases = reservationChecks.map(check => {
        const changed = reservationResults?.[check.index]?.meta?.changes > 0;
        return changed ? env.DB.prepare(
          "UPDATE product_variants SET reserved_quantity=MAX(0,reserved_quantity-?) WHERE id=?"
        ).bind(check.item.quantity, check.item.id) : null;
      }).filter(Boolean);
      if (releases.length) await env.DB.batch(releases);
      await env.DB.prepare("UPDATE orders SET status='stock_conflict',payment_status='failed',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(orderId).run();
      await env.DB.prepare("UPDATE supplier_order_fulfillments SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE order_id=? AND status='pending'").bind(orderId).run();
      await env.DB.prepare("UPDATE order_delivery_groups SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE order_id=? AND status='pending'").bind(orderId).run();
      return json({error:"O estoque mudou durante a finalização. Atualize o carrinho e tente novamente."},409);
    }
    // Checkout Pro via Orders API (POST /v1/orders). O Mercado Pago exige
    // X-Idempotency-Key e retorna checkout_url para redirecionamento externo.
    const mpItems=normalized.map(v=>({
      external_code:v.sku,
      title:v.name,
      quantity:v.quantity,
      unit_price:(v.price_cents/100).toFixed(2)
    }));
    if(shipping>0)mpItems.push({
      external_code:"WOG-FRETE",
      title:"Frete",
      quantity:1,
      unit_price:(shipping/100).toFixed(2)
    });
    const origin=url.origin;
    const excludedTypes={
      pix:["credit_card","debit_card","ticket"],
      credit_card:["debit_card","ticket","bank_transfer"],
      debit_card:["credit_card","ticket","bank_transfer"],
      boleto:["credit_card","debit_card","bank_transfer"]
    }[method];
    const payerName=name.trim().split(/\s+/);
    const phoneDigits=phone.replace(/\D/g,"");
    const payer={
      email,
      first_name:payerName[0] || name,
      ...(payerName.length>1 ? {last_name:payerName.slice(1).join(" ")} : {}),
      ...(phoneDigits.length>=10 ? {phone:{
        area_code:phoneDigits.slice(-11,-9),
        number:phoneDigits.slice(-9)
      }} : {})
    };
    const orderPayload=method==="pix" ? {
      type:"online",
      processing_mode:"automatic",
      // Pix precisa retornar os dados de transferência na criação da Order.
      // automatic_async estava mantendo a transação em in_process sem QR Code.
      capture_mode:"automatic",
      total_amount:(total/100).toFixed(2),
      external_reference:orderId,
      description:`Pedido ${orderNumber} - WOG COMPUTER`,
      payer,
      transactions:{
        payments:[{
          amount:(total/100).toFixed(2),
          payment_method:{id:"pix",type:"bank_transfer"},
          expiration_time:"P1D"
        }]
      },
      config:{
        location:{
          state_id:"BR-"+String(address?.state||"ES").trim().toUpperCase()
        }
      }
    } : {
      type:"online",
      processing_mode:"manual",
      capture_mode:"automatic_async",
      total_amount:(total/100).toFixed(2),
      external_reference:orderId,
      description:`Pedido ${orderNumber} - WOG COMPUTER`,
      payer,
      items:mpItems,
      config:{
        online:{
          success_url:`${origin}/loja/obrigado/?pedido=${encodeURIComponent(orderNumber)}`,
          pending_url:`${origin}/loja/obrigado/?pedido=${encodeURIComponent(orderNumber)}`,
          failure_url:`${origin}/loja/checkout/?pedido=${encodeURIComponent(orderNumber)}`,
          auto_return:"approved"
        },
        payment_method:{
          max_installments:method==="credit_card"?12:1,
          not_allowed_types:excludedTypes
        }
      }
    };
    let mp, mpData;
    try {
      mp=await fetch("https://api.mercadopago.com/v1/orders",{
        method:"POST",
        headers:{
          Authorization:`Bearer ${env.MP_ACCESS_TOKEN}`,
          "Content-Type":"application/json",
          Accept:"application/json",
          "X-Idempotency-Key":paymentId
        },
        body:JSON.stringify(orderPayload)
      });
      mpData=await mp.json().catch(()=>({}));
      // Diagnóstico seguro: registra somente a modalidade solicitada e a
      // configuração de meios de pagamento devolvida pelo Mercado Pago.
      console.info("[WOG V5.1] Orders API checkout criado:",{
        requestedMethod:method,
        providerOrderId:mpData?.id||null,
        orderStatus:mpData?.status||null,
        paymentMethodConfig:mpData?.config?.payment_method||null
      });
    } catch (error) {
      console.error("[WOG V5] Falha de comunicação com Mercado Pago Orders:",error?.stack||error);
      await env.DB.prepare("UPDATE product_variants SET reserved_quantity=MAX(0,reserved_quantity-(SELECT COALESCE(SUM(oi.quantity),0) FROM order_items oi WHERE oi.order_id=? AND oi.variant_id=product_variants.id AND NOT EXISTS(SELECT 1 FROM supplier_order_fulfillment_items sfi WHERE sfi.order_item_id=oi.id))) WHERE id IN (SELECT oi.variant_id FROM order_items oi WHERE oi.order_id=? AND NOT EXISTS(SELECT 1 FROM supplier_order_fulfillment_items sfi WHERE sfi.order_item_id=oi.id))").bind(orderId,orderId).run();
      await env.DB.prepare("UPDATE orders SET status='payment_setup_error',payment_status='failed',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(orderId).run();
      await env.DB.prepare("UPDATE supplier_order_fulfillments SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE order_id=? AND status='pending'").bind(orderId).run();
      await env.DB.prepare("UPDATE order_delivery_groups SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE order_id=? AND status='pending'").bind(orderId).run();
      return json({error:"Não foi possível conectar ao Mercado Pago. A reserva de estoque foi liberada; tente novamente."},502);
    }
    const pixPayments=Array.isArray(mpData?.transactions?.payments)?mpData.transactions.payments:[];
    const pixTransaction=method==="pix"?(pixPayments.find(row=>String(row?.payment_method?.id||"").toLowerCase()==="pix"||
      String(row?.payment_method?.type||"").toLowerCase()==="bank_transfer")||pixPayments[0]||null):null;
    const pixMethod=pixTransaction?.payment_method||mpData?.payment_method||mpData?.transaction?.payment_method||{};
    const pixQrCode=String(pixMethod.qr_code||pixTransaction?.qr_code||mpData?.qr_code||"");
    const pixQrCodeBase64=String(pixMethod.qr_code_base64||pixTransaction?.qr_code_base64||mpData?.qr_code_base64||"");
    const pixTicketUrl=String(pixMethod.ticket_url||pixTransaction?.ticket_url||mpData?.ticket_url||"");
    let checkoutUrlIsTrusted=false;
    try {
      const checkoutUrl=new URL(String(mpData.checkout_url||""));
      checkoutUrlIsTrusted=checkoutUrl.protocol==="https:" &&
        (checkoutUrl.hostname==="mercadopago.com.br" || checkoutUrl.hostname.endsWith(".mercadopago.com.br"));
    } catch {}
    const paymentReady=method==="pix"?(!!pixQrCode||!!pixTicketUrl):checkoutUrlIsTrusted;
    if(mp.ok&&mpData.id&&method==="pix"&&!paymentReady){
      // Orders API pode processar Pix assincronamente: preservar pedido e reservas
      // e consultar a mesma order até o QR Code ficar disponível.
      await env.DB.prepare("UPDATE payments SET raw_reference=?,updated_at=CURRENT_TIMESTAMP WHERE id=?")
        .bind(String(mpData.id),paymentId).run();
      console.info("[WOG PIX] Order criada; aguardando geração assíncrona do Pix:",{
        providerOrderId:mpData.id,orderStatus:String(mpData.status||"processing")
      });
      return json({ok:true,pixPending:true,orderNumber,providerOrderId:mpData.id,
        message:"Pagamento Pix em processamento. Aguarde a geração do QR Code."},202);
    }
    if(!mp.ok||!mpData.id||!paymentReady){
      console.error("[WOG V5] Mercado Pago Orders recusou a criação ou retornou dados de pagamento incompletos:",{
        httpStatus:mp.status,error:mpData?.error,message:mpData?.message,cause:mpData?.cause,
        requestedMethod:method,pixQrAvailable:!!pixQrCode,pixTicketAvailable:!!pixTicketUrl
      });
      await env.DB.prepare("UPDATE product_variants SET reserved_quantity=MAX(0,reserved_quantity-(SELECT COALESCE(SUM(oi.quantity),0) FROM order_items oi WHERE oi.order_id=? AND oi.variant_id=product_variants.id AND NOT EXISTS(SELECT 1 FROM supplier_order_fulfillment_items sfi WHERE sfi.order_item_id=oi.id))) WHERE id IN (SELECT oi.variant_id FROM order_items oi WHERE oi.order_id=? AND NOT EXISTS(SELECT 1 FROM supplier_order_fulfillment_items sfi WHERE sfi.order_item_id=oi.id))").bind(orderId,orderId).run();
      await env.DB.prepare("UPDATE orders SET status='payment_setup_error',payment_status='failed',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(orderId).run();
      await env.DB.prepare("UPDATE supplier_order_fulfillments SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE order_id=? AND status='pending'").bind(orderId).run();
      await env.DB.prepare("UPDATE order_delivery_groups SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE order_id=? AND status='pending'").bind(orderId).run();
      return json({error:method==="pix"?"O Mercado Pago não retornou o QR Code Pix. Nenhuma cobrança foi concluída; tente novamente ou escolha outro meio.":"O Mercado Pago não conseguiu criar a order. Nenhuma cobrança foi concluída; confira a configuração e tente novamente."},502);
    }
    await env.DB.prepare(
      "UPDATE payments SET raw_reference=?,updated_at=CURRENT_TIMESTAMP WHERE id=?"
    ).bind(String(mpData.id),paymentId).run();
    if(method==="pix"){
      return json({
        ok:true,orderNumber,providerOrderId:mpData.id,
        pix:{
          qrCode:pixQrCode,
          qrCodeBase64:pixQrCodeBase64,
          ticketUrl:pixTicketUrl,
          paymentStatus:pixTransaction?.status||"action_required",
          paymentStatusDetail:pixTransaction?.status_detail||"waiting_transfer",
          expiresAt:pixTransaction?.expiration_time||mpData.expiration_time||null
        }
      });
    }
    return json({ok:true,orderNumber,checkoutUrl:mpData.checkout_url,providerOrderId:mpData.id});
  }

  if (path === "admin/logout" && method === "POST") {
  const user = await currentAdmin(request, env);
    if (user) {
      await env.DB.prepare("UPDATE admin_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE id=?").bind(user.session_id).run();
      await audit(env, user.id, "logout", "admin_user", user.id, {}, request);
    }
    return json({ ok: true }, 200, { "set-cookie": cookie("", 0) });
  }
  if (path === "admin/session" && method === "GET") {
    const user = await currentAdmin(request, env);
    if (!user) return json({ authenticated: false });
    const superAdmin=await isSuperAdministrator(env,user.id);
    const permissionQuery=superAdmin
      ? await env.DB.prepare("SELECT module,action FROM permissions ORDER BY module,action").all()
      : await env.DB.prepare(`SELECT p.module,p.action FROM user_roles ur
          JOIN role_permissions rp ON rp.role_id=ur.role_id JOIN permissions p ON p.id=rp.permission_id
          WHERE ur.user_id=? ORDER BY p.module,p.action`).bind(user.id).all();
    return json({authenticated:true,isSuperAdmin:superAdmin,user:{id:user.id,email:user.email,fullName:user.full_name},permissions:permissionQuery.results||[]});
  }


  // V5.3.0 — catálogo público e entrada de solicitações de orçamento.
  if(path==="services" && method==="GET"){
    const {results=[]}=await env.DB.prepare("SELECT id,service_code,category,name,slug,short_description,description,delivery_mode,pricing_type,price_cents,estimated_days,billing_unit,min_price_cents,recommended_price_cents,max_price_cents,recurrence,commercial_notes FROM wog_services WHERE active=1 ORDER BY sort_order,category,name").all();
    return json({services:results});
  }
  if(path==="service-quote-requests" && method==="POST"){
    const body=await requireBody(request);
    const name=text(body?.customerName,160),email=text(body?.customerEmail,190).toLowerCase(),phone=text(body?.customerPhone,40);
    const description=text(body?.description,5000),serviceId=text(body?.serviceId,80)||null;
    if(!name||!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)||!phone||description.length<15)
      return json({error:"Informe nome, e-mail válido, telefone e descreva a necessidade com pelo menos 15 caracteres."},400);
    if(serviceId&&!await env.DB.prepare("SELECT id FROM wog_services WHERE id=? AND active=1").bind(serviceId).first())
      return json({error:"O serviço selecionado não está disponível."},404);
    const customer=await env.DB.prepare("SELECT id FROM customers WHERE lower(email)=? AND status='active' ORDER BY created_at DESC LIMIT 1").bind(email).first();
    const phoneDigits=phone.replace(/\D/g,""),phoneE164=phone.startsWith("+")?"+"+phoneDigits:(phoneDigits.length>=10&&phoneDigits.length<=11?"+55"+phoneDigits:"+"+phoneDigits);
    if(phoneDigits.length<10||phoneDigits.length>15)return json({error:"Informe um telefone com DDD e número válidos."},400);
    const id=randomId();
    await env.DB.prepare("INSERT INTO service_quote_requests(id,service_id,customer_id,customer_name,customer_email,customer_phone,company_name,description,preferred_contact,status,source) VALUES(?,?,?,?,?,?,?,?,?,'new','store')")
      .bind(id,serviceId,customer?.id||null,name,email,phone, text(body?.companyName,180),description,["whatsapp","email","phone"].includes(body?.preferredContact)?body.preferredContact:"whatsapp").run();
    // Integra a solicitação ao funil comercial existente, sem criar um segundo cadastro de CRM.
    await env.DB.prepare("INSERT INTO crm_contacts(id,customer_id,phone_e164,display_name) VALUES(?,?,?,?) ON CONFLICT(phone_e164) DO UPDATE SET customer_id=COALESCE(excluded.customer_id,crm_contacts.customer_id),display_name=CASE WHEN excluded.display_name<>'' THEN excluded.display_name ELSE crm_contacts.display_name END,updated_at=CURRENT_TIMESTAMP")
      .bind(randomId(),customer?.id||null,phoneE164,name).run();
    const contact=await env.DB.prepare("SELECT id FROM crm_contacts WHERE phone_e164=?").bind(phoneE164).first();
    if(contact)await env.DB.prepare("INSERT INTO crm_leads(id,contact_id,stage_id,title,value_cents,source,notes) VALUES(?,?, 'new',?,0,'site_servicos',?)")
      .bind(randomId(),contact.id,"Solicitação de orçamento — "+text(body?.serviceName||"Serviços WOG",120),"Solicitação #"+id+" · "+email+" · "+description).run();
    return json({ok:true,id,message:"Solicitação recebida. A equipe WOG COMPUTER entrará em contato."},201);
  }
  const user = await currentAdmin(request, env);
  if (!user) return json({ error: "Acesso não autorizado." }, 401);

  // Teste oficial de Pix Orders API: restrito ao alias Preview e opt-in explícito.
  if(path==="admin/payments/mercadopago/pix-sandbox-test" && method==="POST"){
    if(new URL(request.url).hostname!=="wog-v5-3-0-homologacao.wogcomputer-site.pages.dev")
      return json({error:"Teste Pix permitido somente no Preview de homologação."},403);
    if(String(env.MP_PIX_SANDBOX_TEST_ENABLED||"").trim().toLowerCase()!=="true")
      return json({error:"Ative MP_PIX_SANDBOX_TEST_ENABLED=true nas variáveis do Preview e publique uma nova implantação."},403);
    if(!await isSuperAdministrator(env,user.id))
      return json({error:"Somente o superadministrador pode executar o teste Pix."},403);
    const mpTestToken=String(env.MP_ACCESS_TOKEN||"").trim();
    if(!mpTestToken)
      return json({error:"MP_ACCESS_TOKEN não configurado no ambiente Preview."},503);
    // O Mercado Pago documenta APP_USR também para Access Tokens de TESTE.
    // A separação é garantida pelo segredo obtido no seletor Teste, pelo opt-in
    // explícito e pelo bloqueio deste endpoint ao hostname de homologação.
    const externalReference="WOG-PIX-SANDBOX-"+crypto.randomUUID();
    const payload={
      type:"online",
      external_reference:externalReference,
      total_amount:"50.00",
      // Forçar captura automática síncrona: sem isso a Orders API está
      // devolvendo capture_mode=automatic_async e deixando o Pix em in_process,
      // sem gerar qr_code no cenário oficial de teste.
      capture_mode:"automatic",
      payer:{email:"test_payer@example.com",first_name:"APRO"},
      transactions:{payments:[{
        amount:"50.00",
        payment_method:{id:"pix",type:"bank_transfer"}
      }]}
    };
    let response,data;
    try{
      response=await fetch("https://api.mercadopago.com/v1/orders",{
        method:"POST",
        headers:{
          Authorization:"Bearer "+mpTestToken,
          "Content-Type":"application/json",
          Accept:"application/json",
          "X-Idempotency-Key":crypto.randomUUID()
        },
        body:JSON.stringify(payload)
      });
      data=await response.json().catch(()=>({}));
    }catch(error){
      console.error("[WOG MP PIX SANDBOX] Falha de comunicação:",error?.message||error);
      return json({error:"Falha de comunicação com Mercado Pago no teste Pix."},502);
    }
    if(!response.ok||!data?.id){
      console.error("[WOG MP PIX SANDBOX] Order recusada:",{
        httpStatus:response.status,error:data?.error,message:data?.message,cause:data?.cause
      });
      const causes=Array.isArray(data?.cause)?data.cause.map(item=>({
        code:String(item?.code||"").slice(0,80),
        description:String(item?.description||"").slice(0,240)
      })): [];
      const diagnostic=[
        "Mercado Pago recusou o teste Pix.",
        "HTTP "+response.status,
        data?.error?String(data.error).slice(0,100):"",
        data?.message?String(data.message).slice(0,240):"",
        ...causes.map(item=>[item.code,item.description].filter(Boolean).join(": "))
      ].filter(Boolean).join(" | ");
      console.error("[WOG MP PIX SANDBOX] Diagnóstico da recusa:",{httpStatus:response.status,error:data?.error,message:data?.message,cause:causes});
      return json({error:diagnostic,httpStatus:response.status,providerError:data?.error||null,providerMessage:data?.message||null,providerCauses:causes},502);
    }
    // A documentação oficial determina que o teste Pix use os dados predefinidos
    // (payer.first_name=APRO e total_amount=50.00). Não considerar a mera criação
    // da Order como teste concluído: consultar a mesma Order até o QR aparecer.
    const readPixFields=(order)=>{
      const payments=Array.isArray(order?.transactions?.payments)?order.transactions.payments:[];
      const payment=payments.find(row=>String(row?.payment_method?.id||"").toLowerCase()==="pix")||payments[0]||{};
      const method=payment?.payment_method||{};
      return {
        payment,
        paymentMethod:method,
        qrCode:String(method.qr_code||payment.qr_code||""),
        qrCodeBase64:String(method.qr_code_base64||payment.qr_code_base64||""),
        ticketUrl:String(method.ticket_url||payment.ticket_url||"")
      };
    };
    let fields=readPixFields(data);
    for(let attempt=0;attempt<5&&!fields.qrCode&&!fields.ticketUrl;attempt++){
      await new Promise(resolve=>setTimeout(resolve,1500));
      try{
        const check=await fetch("https://api.mercadopago.com/v1/orders/"+encodeURIComponent(data.id),{
          headers:{Authorization:"Bearer "+mpTestToken,Accept:"application/json"}
        });
        const latest=await check.json().catch(()=>({}));
        if(check.ok&&latest?.id===data.id){
          data=latest;
          fields=readPixFields(data);
        }else if(!check.ok){
          console.warn("[WOG MP PIX SANDBOX] Consulta da Order de teste ainda indisponível:",{httpStatus:check.status});
        }
      }catch(error){
        console.warn("[WOG MP PIX SANDBOX] Falha temporária ao consultar Order:",String(error?.message||error).slice(0,100));
      }
    }
    const result={
      testOnly:true,
      orderId:data.id,
      externalReference:externalReference,
      orderStatus:data.status||null,
      orderStatusDetail:data.status_detail||null,
      paymentStatus:fields.payment.status||null,
      paymentStatusDetail:fields.payment.status_detail||null,
      paymentMethod:fields.paymentMethod.id||null,
      paymentType:fields.paymentMethod.type||null,
      ticketUrl:fields.ticketUrl||null,
      qrCode:fields.qrCode||null,
      qrCodeBase64:fields.qrCodeBase64||null
    };
    if(!fields.qrCode&&!fields.ticketUrl){
      return json({ok:false,pending:true,...result,
        message:"A Order de teste foi criada, mas o Mercado Pago ainda não disponibilizou o QR Code. O teste Pix não está aprovado; consulte o status no painel do Mercado Pago antes de repetir."},202);
    }
    return json({ok:true,...result,
      message:"Teste Pix concluído: o Mercado Pago retornou os dados de pagamento. Nenhuma cobrança real foi realizada."},200);
  }

  if(path==="admin/melhor-envio/status" && method==="GET"){
    if(!await requirePermission(env,user,"shipments","view")) return json({error:"Permissão insuficiente."},403);
    const row=await meTokenRow(env).catch(()=>null);
    return json({connected:!!row,expiresAt:row?.expires_at||null,callbackUrl:meCallbackUrl(request),sandbox:true});
  }
  if(path==="admin/melhor-envio/connect" && method==="POST"){
    if(!await requirePermission(env,user,"shipments","update")&&!await requirePermission(env,user,"settings","update"))
      return json({error:"Permissão insuficiente."},403);
    const base=meBase(env), callback=meCallbackUrl(request);
    if(!base||!env.MELHORENVIO_CLIENT_ID||!env.MELHORENVIO_CLIENT_SECRET||!env.MELHORENVIO_TOKEN_ENCRYPTION_KEY)
      return json({error:"Configure MELHORENVIO_CLIENT_ID, MELHORENVIO_CLIENT_SECRET e MELHORENVIO_TOKEN_ENCRYPTION_KEY nos Secrets do Cloudflare antes de conectar."},503);
    if(String(env.MELHORENVIO_REDIRECT_URI||"")!==callback)
      return json({error:"MELHORENVIO_REDIRECT_URI precisa ser exatamente igual ao callback deste ambiente.",callbackUrl:callback},409);
    const state=b64url(crypto.getRandomValues(new Uint8Array(32))), stateHash=await sha256(state), stateId=randomId();
    await env.DB.prepare("INSERT INTO oauth_states(id,provider,state_hash,expires_at) VALUES(?,'melhor_envio',?,datetime('now','+10 minutes'))").bind(stateId,stateHash).run();
    const scopes=["cart-read","cart-write","shipping-calculate","shipping-checkout","shipping-generate","shipping-print","shipping-tracking","orders-read","purchases-read","users-read","ecommerce-shipping"];
    const authorize=new URL(`${base}/oauth/authorize`);
    authorize.searchParams.set("client_id",String(env.MELHORENVIO_CLIENT_ID));
    authorize.searchParams.set("redirect_uri",callback);
    authorize.searchParams.set("response_type","code");
    authorize.searchParams.set("state",state);
    authorize.searchParams.set("scope",scopes.join(" "));
    return json({authorizeUrl:authorize.toString(),callbackUrl:callback});
  }


  if (path === "admin/dashboard" && method === "GET") {
    if(!await requirePermission(env,user,"dashboard","view"))return json({error:"Permissão insuficiente."},403);
    const periodRaw=String(url.searchParams.get("period")||"30d");
    const periods={today:{modifier:"0 days",format:"%Y-%m-%d"}, "7d":{modifier:"-6 days",format:"%Y-%m-%d"}, "30d":{modifier:"-29 days",format:"%Y-%m-%d"}, "90d":{modifier:"-89 days",format:"%Y-%m"}, "6m":{modifier:"-5 months",format:"%Y-%m"}, all:{modifier:null,format:"%Y-%m"}};
    const period=Object.prototype.hasOwnProperty.call(periods,periodRaw)?periodRaw:"30d";
    const config=periods[period];
    const dateFilter=config.modifier? "created_at >= datetime('now','"+config.modifier+"')":"1=1";
    const orderDateFilter=config.modifier? "o.created_at >= datetime('now','"+config.modifier+"')":"1=1";
    const trendFilter=period==="all"?"created_at >= date('now','start of month','-11 months')":dateFilter;
    const groupExpr="strftime('"+config.format+"',created_at)";
    const [orders,paid,pending,awaitingShipping,inTransit,stock,monthly]=await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS total FROM orders WHERE "+dateFilter).first(),
      env.DB.prepare("SELECT COUNT(*) AS total,COALESCE(SUM(total_cents),0) AS revenue,COALESCE(AVG(total_cents),0) AS average_ticket FROM orders WHERE payment_status='paid' AND "+dateFilter).first(),
      env.DB.prepare("SELECT COUNT(*) AS total FROM orders WHERE payment_status IN ('pending','in_process') AND "+dateFilter).first(),
      env.DB.prepare("SELECT COUNT(*) AS total FROM orders WHERE payment_status='paid' AND COALESCE(shipping_status,'pending') IN ('pending','ready','awaiting_shipment') AND "+dateFilter).first(),
      env.DB.prepare("SELECT COUNT(*) AS total FROM shipments s JOIN orders o ON o.id=s.order_id WHERE (s.status IN ('posted','received','in_transit','out_for_delivery') OR s.provider_order_status IN ('posted','received','in_transit','out_for_delivery')) AND "+orderDateFilter).first(),
      env.DB.prepare("SELECT COUNT(*) AS total FROM product_variants WHERE MAX(0,stock_quantity-reserved_quantity)<=minimum_stock").first(),
      env.DB.prepare("SELECT "+groupExpr+" AS month,COUNT(*) AS orders,COALESCE(SUM(total_cents),0) AS revenue FROM orders WHERE payment_status='paid' AND "+trendFilter+" GROUP BY "+groupExpr+" ORDER BY month").all()
    ]);
    return json({period,stats:{orders:Number(orders?.total||0),paid_orders:Number(paid?.total||0),revenue_cents:Number(paid?.revenue||0),average_ticket_cents:Math.round(Number(paid?.average_ticket||0)),pending_payment:Number(pending?.total||0),awaiting_shipping:Number(awaitingShipping?.total||0),in_transit:Number(inTransit?.total||0),low_stock:Number(stock?.total||0)},monthly:monthly.results||[]});
  }

  if (path === "admin/upload-signature" && method === "POST") {
    if (!await requirePermission(env,user,"products","update") &&
        !await requirePermission(env,user,"products","create"))
      return json({error:"Permissão insuficiente."},403);
    if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET)
      return json({error:"Cloudinary não configurado nos secrets do ambiente."},503);
    const folderPrefix=text(env.CLOUDINARY_FOLDER_PREFIX,40);
    if(!/^[A-Z0-9_-]{3,40}$/.test(folderPrefix))
      return json({error:"Prefixo de pasta do Cloudinary não configurado para este ambiente."},503);
    const body=await requireBody(request);
    const requestedFolder = text(body?.folder,180).trim();
    if (!/^PRODUTOS\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)?$/.test(requestedFolder))
      return json({error:"Pasta de upload inválida."},400);
    // Isola arquivos de homologação dos ativos de produção mesmo usando a mesma
    // conta Cloudinary: Preview usa HOMOLOGACAO/; Production pode usar PRODUCAO/.
    const folder=`${folderPrefix}/${requestedFolder}`;
    const timestamp=Math.floor(Date.now()/1000);
    const params={folder,timestamp,upload_preset:"wog_produtos_signed"};
    const signature=await cloudinarySignature(params,env.CLOUDINARY_API_SECRET);
    return json({cloudName:env.CLOUDINARY_CLOUD_NAME,apiKey:env.CLOUDINARY_API_KEY,
      timestamp,folder,uploadPreset:"wog_produtos_signed",signature});
  }

  if(path==="admin/proposal-signature-upload" && method==="POST"){
    if(!await requireBusinessPermission(env,user,"service_quotes","manage"))return json({error:"Permissão insuficiente."},403);
    if(!env.CLOUDINARY_CLOUD_NAME||!env.CLOUDINARY_API_KEY||!env.CLOUDINARY_API_SECRET)return json({error:"Cloudinary não configurado nos secrets do ambiente Preview."},503);
    const prefix=text(env.CLOUDINARY_FOLDER_PREFIX,40);
    if(!/^[A-Z0-9_-]{3,40}$/.test(prefix))return json({error:"Prefixo de pasta do Cloudinary não configurado para este ambiente."},503);
    const folder=prefix+"/DOCUMENTOS/ASSINATURAS",timestamp=Math.floor(Date.now()/1000),params={folder,timestamp,upload_preset:"wog_produtos_signed"};
    const signature=await cloudinarySignature(params,env.CLOUDINARY_API_SECRET);
    return json({cloudName:env.CLOUDINARY_CLOUD_NAME,apiKey:env.CLOUDINARY_API_KEY,timestamp,folder,uploadPreset:"wog_produtos_signed",signature});
  }

  // Visões operacionais do painel: pedidos, clientes, pagamentos, envios e estoque.
  if (path === "admin/orders" && method === "GET") {
    if (!await requirePermission(env,user,"orders","view")) return json({error:"Permissão insuficiente."},403);
    const q=String(url.searchParams.get("q")||"").trim().slice(0,120), like="%"+q+"%";
    const result=await env.DB.prepare("SELECT o.id,o.order_number,o.status,o.payment_status,o.shipping_status,o.subtotal_cents,o.shipping_cents,o.total_cents,o.shipping_method,o.created_at,c.name AS customer_name,c.email AS customer_email,c.phone AS customer_phone FROM orders o LEFT JOIN customers c ON c.id=o.customer_id WHERE (?='' OR o.order_number LIKE ? OR c.name LIKE ? OR c.email LIKE ? OR o.status LIKE ? OR o.payment_status LIKE ? OR CAST(o.total_cents AS TEXT) LIKE ?) ORDER BY o.created_at DESC LIMIT 500").bind(q,like,like,like,like,like,like).all();
    return json({orders:result.results||[]});
  }

  if (path === "admin/record-detail" && method === "GET") {
    const type=String(url.searchParams.get("type")||"").toLowerCase(), id=text(url.searchParams.get("id"),100);
    const permission={order:"orders",customer:"customers",payment:"payments",shipment:"shipments",inventory:"inventory"}[type];
    if(!permission||!id)return json({error:"Tipo ou identificador inválido."},400);
    if(!await requirePermission(env,user,permission,"view"))return json({error:"Permissão insuficiente."},403);
    if(type==="order"){
      const order=await env.DB.prepare("SELECT o.*,c.name AS customer_name,c.email AS customer_email,c.phone AS customer_phone FROM orders o LEFT JOIN customers c ON c.id=o.customer_id WHERE o.id=? LIMIT 1").bind(id).first();
      if(!order)return json({error:"Pedido não encontrado."},404);
      let fiscalDocumentMasked=null;
      if(order.recipient_document_enc){
        try{const digits=await wogPiiDecrypt(env,order.recipient_document_enc);fiscalDocumentMasked=digits.length===11?digits.replace(/^(\d{3})\d{6}(\d{2})$/,"$1.***.***-$2"):digits.replace(/^(\d{2})\d{8}(\d{4})$/,"$1.****.****/$2");}
        catch{fiscalDocumentMasked="Documento salvo, mas indisponível para leitura segura";}
      }
      delete order.recipient_document_enc;
      order.recipient_document_masked=fiscalDocumentMasked;
      order.recipient_document_type=order.recipient_document_type||null;
      const [items,payments,shipments,addresses,deliveryGroups]=await Promise.all([
        env.DB.prepare("SELECT oi.*,v.sku,v.weight_grams,v.package_height_cm,v.package_width_cm,v.package_length_cm,(SELECT image_url FROM product_images pi WHERE pi.product_id=v.product_id ORDER BY sort_order LIMIT 1) AS image_url FROM order_items oi LEFT JOIN product_variants v ON v.id=oi.variant_id WHERE oi.order_id=? ORDER BY oi.rowid").bind(id).all(),
        env.DB.prepare("SELECT * FROM payments WHERE order_id=? ORDER BY created_at DESC").bind(id).all(),
        env.DB.prepare("SELECT * FROM shipments WHERE order_id=? ORDER BY rowid DESC").bind(id).all(),
        order.customer_id?env.DB.prepare("SELECT * FROM customer_addresses WHERE customer_id=? ORDER BY is_default DESC").bind(order.customer_id).all():Promise.resolve({results:[]}),
        env.DB.prepare("SELECT id,group_key,fulfillment_type,supplier_id,provider_code,delivery_method,shipping_cents,service_id,address_json,quote_snapshot_json,status FROM order_delivery_groups WHERE order_id=? ORDER BY created_at,id").bind(id).all()
      ]);
      const paymentEvents=[],trackingEvents=[];
      for(const p of payments.results||[]){const ev=await env.DB.prepare("SELECT * FROM payment_events WHERE payment_id=? ORDER BY created_at DESC").bind(p.id).all();paymentEvents.push(...(ev.results||[]));}
      for(const s of shipments.results||[]){const ev=await env.DB.prepare("SELECT * FROM tracking_events WHERE shipment_id=? ORDER BY occurred_at DESC").bind(s.id).all();trackingEvents.push(...(ev.results||[]));}
      let shippingAddress={};try{shippingAddress=JSON.parse(order.shipping_address_json||"{}")}catch{}
      return json({type,can_reveal_fiscal_document:await isSuperAdministrator(env,user.id),order:{...order,shipping_address:shippingAddress},items:items.results||[],payments:payments.results||[],payment_events:paymentEvents,shipments:shipments.results||[],tracking_events:trackingEvents,delivery_groups:deliveryGroups.results||[],customer_addresses:addresses.results||[],shipping_origin:{name:String(env.MELHORENVIO_FROM_NAME||""),email:String(env.MELHORENVIO_FROM_EMAIL||""),phone:String(env.MELHORENVIO_FROM_PHONE||""),cnpj:String(env.MELHORENVIO_FROM_CNPJ||""),state_registration:String(env.MELHORENVIO_FROM_STATE_REGISTER||""),street:String(env.MELHORENVIO_FROM_ADDRESS||""),number:String(env.MELHORENVIO_FROM_NUMBER||""),complement:String(env.MELHORENVIO_FROM_COMPLEMENT||""),district:String(env.MELHORENVIO_FROM_DISTRICT||""),city:String(env.MELHORENVIO_FROM_CITY||""),postal_code:String(env.MELHORENVIO_FROM_POSTAL_CODE||"").replace(/\D/g,""),state:String(env.MELHORENVIO_FROM_STATE_ABBR||"")}});
    }
    if(type==="customer"){
      const customer=await env.DB.prepare("SELECT id,name,email,phone,status,created_at,updated_at FROM customers WHERE id=?").bind(id).first();
      if(!customer)return json({error:"Cliente não encontrado."},404);
      const [orders,addresses]=await Promise.all([
        env.DB.prepare("SELECT id,order_number,status,payment_status,shipping_status,subtotal_cents,shipping_cents,total_cents,created_at FROM orders WHERE customer_id=? ORDER BY created_at DESC LIMIT 200").bind(id).all(),
        env.DB.prepare("SELECT * FROM customer_addresses WHERE customer_id=? ORDER BY is_default DESC").bind(id).all()
      ]);
      return json({type,customer,orders:orders.results||[],addresses:addresses.results||[]});
    }
    if(type==="payment"){
      const payment=await env.DB.prepare("SELECT p.*,o.order_number,o.customer_id,c.name AS customer_name,c.email AS customer_email FROM payments p JOIN orders o ON o.id=p.order_id LEFT JOIN customers c ON c.id=o.customer_id WHERE p.id=?").bind(id).first();
      if(!payment)return json({error:"Pagamento não encontrado."},404);
      const events=await env.DB.prepare("SELECT * FROM payment_events WHERE payment_id=? ORDER BY created_at DESC").bind(id).all();
      let paymentCard={};
      for(const event of events.results||[]){try{const payload=JSON.parse(event.payload_json||"{}");if(payload.payment_card&&Object.keys(payload.payment_card).length){paymentCard=payload.payment_card;break;}}catch{}}
      return json({type,payment,payment_card:paymentCard,events:events.results||[]});
    }
    if(type==="shipment"){
      const shipment=await env.DB.prepare("SELECT s.*,o.order_number,o.customer_id,o.shipping_address_json,o.shipping_cents,o.shipping_method,c.name AS customer_name,c.email AS customer_email,c.phone AS customer_phone FROM shipments s JOIN orders o ON o.id=s.order_id LEFT JOIN customers c ON c.id=o.customer_id WHERE s.id=?").bind(id).first();
      if(!shipment)return json({error:"Envio não encontrado."},404);
      let address={};try{address=JSON.parse(shipment.shipping_address_json||"{}")}catch{}
      const events=await env.DB.prepare("SELECT * FROM tracking_events WHERE shipment_id=? ORDER BY occurred_at DESC").bind(id).all();
      return json({type,shipment:{...shipment,shipping_address:address},events:events.results||[],shipping_origin:{name:String(env.MELHORENVIO_FROM_NAME||""),email:String(env.MELHORENVIO_FROM_EMAIL||""),phone:String(env.MELHORENVIO_FROM_PHONE||""),cnpj:String(env.MELHORENVIO_FROM_CNPJ||""),state_registration:String(env.MELHORENVIO_FROM_STATE_REGISTER||""),street:String(env.MELHORENVIO_FROM_ADDRESS||""),number:String(env.MELHORENVIO_FROM_NUMBER||""),complement:String(env.MELHORENVIO_FROM_COMPLEMENT||""),district:String(env.MELHORENVIO_FROM_DISTRICT||""),city:String(env.MELHORENVIO_FROM_CITY||""),postal_code:String(env.MELHORENVIO_FROM_POSTAL_CODE||"").replace(/\D/g,""),state:String(env.MELHORENVIO_FROM_STATE_ABBR||"")}});
    }
    if(type==="inventory"){
      const inventory=await env.DB.prepare("SELECT p.id AS product_id,p.name,p.manufacturer,p.model,v.id AS variant_id,v.sku,v.price_cents,v.cost_price_cents,v.stock_quantity,v.reserved_quantity,MAX(0,v.stock_quantity-v.reserved_quantity) AS available_quantity,v.minimum_stock,v.maximum_stock,v.weight_grams,v.package_height_cm,v.package_width_cm,v.package_length_cm FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.id=?").bind(id).first();
      if(!inventory)return json({error:"Item de estoque não encontrado."},404);
      const movements=await env.DB.prepare("SELECT * FROM inventory_movements WHERE variant_id=? ORDER BY created_at DESC LIMIT 200").bind(id).all();
      return json({type,inventory,movements:movements.results||[]});
    }
  }

  const revealFiscalMatch=path.match(/^admin\/orders\/([a-f0-9-]+)\/reveal-fiscal-document$/i);
  if(revealFiscalMatch && method==="POST"){
    if(!await isSuperAdministrator(env,user?.id))return json({error:"A visualização do documento completo é exclusiva do Superadministrador."},403);
    const order=await env.DB.prepare("SELECT id,order_number,recipient_document_enc,recipient_document_type FROM orders WHERE id=?").bind(revealFiscalMatch[1]).first();
    if(!order)return json({error:"Pedido não encontrado."},404);
    if(!order.recipient_document_enc)return json({error:"Este pedido não possui documento fiscal armazenado."},404);
    let document;
    try{document=await wogPiiDecrypt(env,order.recipient_document_enc)}catch(error){console.error("[WOG] Falha na leitura fiscal autorizada:",error?.message||error);return json({error:"Não foi possível descriptografar o documento com a chave configurada."},503)}
    await audit(env,user.id,"order.fiscal_document.reveal","order",order.id,{orderNumber:order.order_number,documentType:order.recipient_document_type||null},request);
    return json({document,documentType:order.recipient_document_type||null,orderNumber:order.order_number,warning:"Acesso registrado em auditoria. Não copie o documento para canais não autorizados."});
  }

  const orderMatch=path.match(/^admin\/orders\/([a-f0-9-]+)$/i);
  if (orderMatch && method === "PATCH") {
    if (!await requirePermission(env,user,"orders","update")) return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request), status=text(body?.status,40);
    if (!['processing','ready_for_pickup','shipped','cancelled'].includes(status)) return json({error:"Status de pedido inválido."},400);
    if(status==='cancelled')return json({error:"Pedidos pagos não podem ser cancelados diretamente. Utilize um fluxo formal de estorno/devolução e confira o estado de cada entrega antes de alterar estoque ou fulfillment."},409);
    const result=await env.DB.prepare("UPDATE orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND payment_status='paid'").bind(status,orderMatch[1]).run();
    if (!result.meta?.changes) return json({error:"Pedido não encontrado ou ainda não pago."},409);
    await audit(env,user.id,"order.status.update","order",orderMatch[1],{status},request);
    return json({ok:true});
  }

  // Acesso CRM separado das permissões do módulo Clientes.
  if(path==="admin/crm/access" && method==="GET"){
    const [canView,canReply,canManage]=await Promise.all([requirePermission(env,user,"crm","view"),requirePermission(env,user,"crm","reply"),requirePermission(env,user,"crm","manage")]);
    return json({canView,canReply,canManage});
  }

  // CRM Omnichannel — caixa de entrada, respostas na janela de atendimento e funil comercial.
  if(path==="admin/crm/conversations" && method==="GET"){
    if(!await requirePermission(env,user,"crm","view"))return json({error:"Permissão insuficiente."},403);
    const status=["open","pending","closed","all"].includes(url.searchParams.get("status"))?url.searchParams.get("status"):"open";
    const q=text(url.searchParams.get("q"),100),like="%"+q+"%";
    const filter=status==="all"?"":"AND v.status=?";
    const params=status==="all"?[q,like,like]:[q,like,like,status];
    const result=await env.DB.prepare(`SELECT v.id,v.status,v.channel,v.unread_count,v.last_message_at,v.last_inbound_at,v.window_expires_at,
      c.id contact_id,c.display_name,c.phone_e164,c.customer_id,
      (SELECT m.body FROM crm_messages m WHERE m.conversation_id=v.id ORDER BY m.created_at DESC LIMIT 1) last_message,
      (SELECT m.direction FROM crm_messages m WHERE m.conversation_id=v.id ORDER BY m.created_at DESC LIMIT 1) last_direction
      FROM crm_conversations v JOIN crm_contacts c ON c.id=v.contact_id
      WHERE (?='' OR c.display_name LIKE ? OR c.phone_e164 LIKE ?) ${filter}
      ORDER BY COALESCE(v.last_message_at,v.updated_at) DESC LIMIT 200`).bind(...params).all();
    return json({conversations:result.results||[]});
  }
  const crmMessagesMatch=path.match(/^admin\/crm\/conversations\/([a-f0-9-]+)\/messages$/i);
  if(crmMessagesMatch && method==="GET"){
    if(!await requirePermission(env,user,"crm","view"))return json({error:"Permissão insuficiente."},403);
    const conversation=await env.DB.prepare("SELECT id FROM crm_conversations WHERE id=?").bind(crmMessagesMatch[1]).first();
    if(!conversation)return json({error:"Conversa não encontrada."},404);
    const result=await env.DB.prepare("SELECT id,provider_message_id,direction,message_type,body,status,error_code,provider_timestamp,created_at,sent_at,delivered_at,read_at FROM crm_messages WHERE conversation_id=? ORDER BY created_at ASC LIMIT 500").bind(conversation.id).all();
    await env.DB.prepare("UPDATE crm_conversations SET unread_count=0 WHERE id=?").bind(conversation.id).run();
    return json({messages:result.results||[]});
  }
  if(crmMessagesMatch && method==="POST"){
    if(!await requirePermission(env,user,"crm","reply"))return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request),message=text(body?.message,4000);
    if(!message)return json({error:"Digite uma mensagem."},400);
    const conversation=await env.DB.prepare(`SELECT v.id,v.window_expires_at,c.phone_e164 FROM crm_conversations v
      JOIN crm_contacts c ON c.id=v.contact_id WHERE v.id=? AND v.status<>'closed'`).bind(crmMessagesMatch[1]).first();
    if(!conversation)return json({error:"Conversa não encontrada ou encerrada."},404);
    if(!conversation.window_expires_at||Date.parse(conversation.window_expires_at)<=Date.now())
      return json({error:"A janela de atendimento de 24 horas expirou. Para iniciar uma nova conversa, será necessário um modelo aprovado pela Meta."},409);
    if(!env.WHATSAPP_ACCESS_TOKEN||!env.WHATSAPP_PHONE_NUMBER_ID)
      return json({error:"A Cloud API do WhatsApp ainda não está configurada neste ambiente."},503);
    const graphVersion=String(env.WHATSAPP_GRAPH_VERSION||"v27.0");
    const endpoint=`https://graph.facebook.com/${graphVersion}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
    const response=await fetch(endpoint,{method:"POST",headers:{"Authorization":`Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,"Content-Type":"application/json"},
      body:JSON.stringify({messaging_product:"whatsapp",to:conversation.phone_e164.replace("+",""),type:"text",text:{preview_url:false,body:message}})});
    const data=await response.json().catch(()=>({}));
    if(!response.ok){console.error("[WOG CRM] WhatsApp send:",response.status,JSON.stringify(data).slice(0,500));return json({error:"A Meta recusou o envio da mensagem. Confira o número Cloud API e as permissões."},502);}
    const providerId=String(data.messages?.[0]?.id||"");
    const messageId=randomId(),now=new Date().toISOString();
    await env.DB.prepare(`INSERT INTO crm_messages(id,conversation_id,provider_message_id,direction,message_type,body,status,payload_json,provider_timestamp,created_at,sent_at)
      VALUES(?,?,?,'outbound','text',?,'sent',?,?,?,?)`)
      .bind(messageId,conversation.id,providerId||null,message,JSON.stringify(data),now,now,now).run();
    await env.DB.prepare("UPDATE crm_conversations SET last_message_at=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(now,conversation.id).run();
    await env.DB.prepare("UPDATE crm_contacts SET last_outbound_at=?,updated_at=CURRENT_TIMESTAMP WHERE id=(SELECT contact_id FROM crm_conversations WHERE id=?)").bind(now,conversation.id).run();
    try{await audit(env,user.id,"crm.message.send","crm_conversation",conversation.id,{messageId,providerId},request)}catch(error){console.error("[WOG CRM] Falha na auditoria da mensagem:",error?.message||error)}
    return json({ok:true,messageId,providerMessageId:providerId,status:"sent"},201);
  }
  const crmConversationMatch=path.match(/^admin\/crm\/conversations\/([a-f0-9-]+)$/i);
  if(crmConversationMatch && method==="PATCH"){
    if(!await requirePermission(env,user,"crm","manage"))return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request),status=text(body?.status,20),hasAssignedUser=Object.prototype.hasOwnProperty.call(body||{},"assignedUserId"),assignedUserId=body?.assignedUserId===null?null:text(body?.assignedUserId,80);
    if(status&&!["open","pending","closed"].includes(status))return json({error:"Status de conversa inválido."},400);
    if(assignedUserId){
      const exists=await env.DB.prepare("SELECT id FROM admin_users WHERE id=? AND status='active'").bind(assignedUserId).first();
      if(!exists)return json({error:"Atendente não encontrado."},404);
    }
    const result=await env.DB.prepare("UPDATE crm_conversations SET status=COALESCE(NULLIF(?,''),status),assigned_user_id=CASE WHEN ?=1 THEN ? ELSE assigned_user_id END,updated_at=CURRENT_TIMESTAMP WHERE id=?")
      .bind(status||"",hasAssignedUser?1:0,assignedUserId,crmConversationMatch[1]).run();
    if(!result.meta?.changes)return json({error:"Conversa não encontrada."},404);
    return json({ok:true});
  }
  if(path==="admin/crm/stages" && method==="GET"){
    if(!await requirePermission(env,user,"crm","view"))return json({error:"Permissão insuficiente."},403);
    const result=await env.DB.prepare("SELECT id,name,sort_order,color FROM crm_pipeline_stages WHERE is_active=1 ORDER BY sort_order,name").all();
    return json({stages:result.results||[]});
  }
  if(path==="admin/crm/leads" && method==="GET"){
    if(!await requirePermission(env,user,"crm","view"))return json({error:"Permissão insuficiente."},403);
    const result=await env.DB.prepare(`SELECT l.id,l.title,l.value_cents,l.source,l.notes,l.status,l.created_at,l.updated_at,
      s.id stage_id,s.name stage_name,s.color stage_color,c.id contact_id,c.display_name,c.phone_e164,
      v.id conversation_id
      FROM crm_leads l JOIN crm_pipeline_stages s ON s.id=l.stage_id
      JOIN crm_contacts c ON c.id=l.contact_id LEFT JOIN crm_conversations v ON v.id=l.conversation_id
      ORDER BY l.updated_at DESC LIMIT 500`).all();
    return json({leads:result.results||[]});
  }
  if(path==="admin/crm/leads" && method==="POST"){
    if(!await requirePermission(env,user,"crm","manage"))return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request),contactId=text(body?.contactId,80),stageId=text(body?.stageId,40)||"new",title=text(body?.title,180),rawValue=Number(body?.valueCents||0),valueCents=Number.isFinite(rawValue)?Math.max(0,Math.floor(rawValue)):0;
    if(!contactId||!title)return json({error:"Informe contato e título da oportunidade."},400);
    const contact=await env.DB.prepare("SELECT id FROM crm_contacts WHERE id=?").bind(contactId).first();
    const stage=await env.DB.prepare("SELECT id FROM crm_pipeline_stages WHERE id=? AND is_active=1").bind(stageId).first();
    if(!contact||!stage)return json({error:"Contato ou etapa do funil inválidos."},400);
    const id=randomId();
    await env.DB.prepare("INSERT INTO crm_leads(id,contact_id,conversation_id,stage_id,title,value_cents,source,notes) VALUES(?,?,?,?,?,?,?,?)")
      .bind(id,contactId,body?.conversationId||null,stageId,title,valueCents,text(body?.source,40)||"manual",text(body?.notes,2000)).run();
    await audit(env,user.id,"crm.lead.create","crm_lead",id,{contactId,stageId,valueCents},request);
    return json({ok:true,id},201);
  }
  const crmLeadMatch=path.match(/^admin\/crm\/leads\/([a-f0-9-]+)$/i);
  if(crmLeadMatch && method==="PATCH"){
    if(!await requirePermission(env,user,"crm","manage"))return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request),stageId=text(body?.stageId,40),status=text(body?.status,20),hasNotes=Object.prototype.hasOwnProperty.call(body||{},"notes"),notes=text(body?.notes,2000);
    if(stageId&&!await env.DB.prepare("SELECT id FROM crm_pipeline_stages WHERE id=? AND is_active=1").bind(stageId).first())return json({error:"Etapa inválida."},400);
    if(status&&!["open","won","lost"].includes(status))return json({error:"Status de oportunidade inválido."},400);
    const result=await env.DB.prepare("UPDATE crm_leads SET stage_id=COALESCE(NULLIF(?,''),stage_id),status=COALESCE(NULLIF(?,''),status),notes=CASE WHEN ?=1 THEN ? ELSE notes END,updated_at=CURRENT_TIMESTAMP WHERE id=?")
      .bind(stageId,status,hasNotes?1:0,notes,crmLeadMatch[1]).run();
    if(!result.meta?.changes)return json({error:"Oportunidade não encontrada."},404);
    await audit(env,user.id,"crm.lead.update","crm_lead",crmLeadMatch[1],{stageId,status},request);
    return json({ok:true});
  }

  if(path==="admin/customers/marketing-audience" && method==="GET"){
    if(!await requirePermission(env,user,"customers","view"))return json({error:"Permissão insuficiente."},403);
    const channel=["email","whatsapp"].includes(url.searchParams.get("channel"))?url.searchParams.get("channel"):"email";
    const consentColumn=channel==="email"?"email_marketing_consent":"whatsapp_marketing_consent";
    const contactColumn=channel==="email"?"a.email_normalized":"c.phone";
    const verificationFilter=channel==="email"?"AND a.email_verified_at IS NOT NULL":"AND a.phone_verified_at IS NOT NULL";
    const {results=[]}=await env.DB.prepare(`SELECT a.customer_id,c.name,${contactColumn} AS contact,a.birth_date,
      a.email_marketing_consent,a.whatsapp_marketing_consent
      FROM customer_accounts a JOIN customers c ON c.id=a.customer_id
      WHERE a.status='active' AND a.${consentColumn}=1 ${verificationFilter}
      ORDER BY c.name LIMIT 1000`).all();
    return json({channel,customers:results});
  }
  if(path==="admin/customers/birthdays" && method==="GET"){
    if(!await requirePermission(env,user,"customers","view"))return json({error:"Permissão insuficiente."},403);
    const month=String(Number(url.searchParams.get("month")||new Date().getMonth()+1)).padStart(2,"0");
    if(!/^(0[1-9]|1[0-2])$/.test(month))return json({error:"Mês inválido."},400);
    const {results=[]}=await env.DB.prepare(`SELECT c.id,c.name,c.email,c.phone,a.birth_date,
      a.email_marketing_consent,a.whatsapp_marketing_consent
      FROM customer_accounts a JOIN customers c ON c.id=a.customer_id
      WHERE a.status='active' AND strftime('%m',a.birth_date)=?
      ORDER BY strftime('%d',a.birth_date),c.name`).bind(month).all();
    return json({month,customers:results});
  }

  if(path==="admin/customers/closure-requests" && method==="GET"){
    if(!await requirePermission(env,user,"customers","manage"))return json({error:"Permissão insuficiente."},403);
    const {results=[]}=await env.DB.prepare(`SELECT r.id,r.customer_account_id,r.status,r.created_at,r.updated_at,a.email_normalized AS email,c.name,c.phone
      FROM customer_account_requests r JOIN customer_accounts a ON a.id=r.customer_account_id JOIN customers c ON c.id=a.customer_id
      WHERE r.request_type='account_closure' ORDER BY r.created_at DESC LIMIT 200`).all();
    return json({requests:results});
  }
  const closureRequestMatch=path.match(/^admin\/customers\/closure-requests\/([a-f0-9-]+)$/i);
  if(closureRequestMatch && method==="PATCH"){
    if(!await requirePermission(env,user,"customers","manage"))return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request),decision=body?.decision;
    if(!["approve","reject"].includes(decision))return json({error:"Informe approve ou reject."},400);
    const requestId=closureRequestMatch[1];
    const requestRow=await env.DB.prepare(`SELECT r.*,a.customer_id,a.email_normalized FROM customer_account_requests r
      JOIN customer_accounts a ON a.id=r.customer_account_id WHERE r.id=? AND r.request_type='account_closure' AND r.status='pending'`).bind(requestId).first();
    if(!requestRow)return json({error:"Solicitação pendente não encontrada."},404);
    if(decision==="reject"){
      await env.DB.batch([
        env.DB.prepare("UPDATE customer_account_requests SET status='rejected',reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(user.id,requestId),
        env.DB.prepare("UPDATE customer_accounts SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(requestRow.previous_account_status||"active",requestRow.customer_account_id)
      ]);
      await audit(env,user.id,"customer.account_closure.rejected","customer_account",requestRow.customer_account_id,{requestId},request);
      return json({ok:true,message:"Solicitação recusada. O status anterior da conta foi restaurado."});
    }
    const anonymizedEmail=`closed+${requestRow.customer_account_id}@privacy.invalid`;
    await env.DB.batch([
      env.DB.prepare("UPDATE customer_accounts SET email_normalized=?,password_hash=?,status='blocked',birth_date=NULL,email_marketing_consent=0,whatsapp_marketing_consent=0,email_consent_at=NULL,whatsapp_consent_at=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(anonymizedEmail,await passwordHash(b64url(crypto.getRandomValues(new Uint8Array(32)))),requestRow.customer_account_id),
      env.DB.prepare("UPDATE customers SET name='Cliente com conta encerrada',email=?,phone=NULL,document_hash=NULL,status='inactive',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(anonymizedEmail,requestRow.customer_id),
      env.DB.prepare("DELETE FROM customer_profiles WHERE customer_id=?").bind(requestRow.customer_id),
      env.DB.prepare("DELETE FROM customer_addresses WHERE customer_id=?").bind(requestRow.customer_id),
      env.DB.prepare("UPDATE customer_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE customer_account_id=? AND revoked_at IS NULL").bind(requestRow.customer_account_id),
      env.DB.prepare("UPDATE customer_email_verifications SET used_at=CURRENT_TIMESTAMP WHERE customer_account_id=? AND used_at IS NULL").bind(requestRow.customer_account_id),
      env.DB.prepare("UPDATE customer_email_change_requests SET used_at=CURRENT_TIMESTAMP WHERE customer_account_id=? AND used_at IS NULL").bind(requestRow.customer_account_id),
      env.DB.prepare("UPDATE customer_password_resets SET used_at=CURRENT_TIMESTAMP WHERE customer_account_id=? AND used_at IS NULL").bind(requestRow.customer_account_id),
      env.DB.prepare("UPDATE customer_account_requests SET status='completed',reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(user.id,requestId)
    ]);
    await audit(env,user.id,"customer.account_closure.completed","customer_account",requestRow.customer_account_id,{requestId,ordersPreserved:true},request);
    return json({ok:true,message:"Conta encerrada e dados cadastrais anonimizados. Pedidos e registros que exigem conservação legal foram preservados."});
  }

  const customerFiscalRevealMatch=path.match(/^admin\/customers\/([a-f0-9-]+)\/reveal-fiscal-document$/i);
  if(customerFiscalRevealMatch && method==="POST"){
    if(!await isSuperAdministrator(env,user?.id))return json({error:"A visualização do CPF/CNPJ completo é exclusiva do Superadministrador."},403);
    const id=customerFiscalRevealMatch[1];
    const profile=await env.DB.prepare("SELECT document_enc,document_type FROM customer_profiles WHERE customer_id=?").bind(id).first();
    if(!profile)return json({error:"Perfil fiscal do cliente não encontrado."},404);
    if(!profile.document_enc)return json({error:"Este cliente não possui CPF/CNPJ armazenado."},404);
    let document;
    try{document=await wogPiiDecrypt(env,profile.document_enc)}catch(error){console.error("[WOG] Falha na leitura fiscal autorizada do cliente:",error?.message||error);return json({error:"Não foi possível descriptografar o documento com a chave configurada."},503)}
    await audit(env,user.id,"customer.fiscal_document.reveal","customer",id,{documentType:profile.document_type||null},request);
    await env.DB.prepare("INSERT INTO customer_profile_audit(id,customer_id,actor_type,actor_id,action,changed_fields_json,ip_hash) VALUES(?,?,'admin',?,'admin.fiscal_document.reveal','[]',?)").bind(randomId(),id,user.id,await ipHash(request)).run();
    return json({document,documentType:profile.document_type||null,warning:"Acesso registrado na auditoria. Não copie o documento para canais não autorizados."});
  }

  const customerAdminMatch=path.match(/^admin\/customers\/([a-f0-9-]+)$/i);
  if(customerAdminMatch && method==="GET"){
    if(!await requirePermission(env,user,"customers","view"))return json({error:"Permissão insuficiente."},403);
    const id=customerAdminMatch[1];
    const [customer,profile,addresses,account,orders,consentEvents,profileAudit]=await Promise.all([
      env.DB.prepare("SELECT id,name,email,phone,document_hash,status,created_at,updated_at FROM customers WHERE id=?").bind(id).first(),
      env.DB.prepare("SELECT person_type,document_type,document_masked,legal_name,trade_name,state_registration,municipal_registration,taxpayer_indicator,created_at,updated_at FROM customer_profiles WHERE customer_id=?").bind(id).first().catch(()=>null),
      env.DB.prepare("SELECT id,address_label,address_type,recipient,postal_code,street,number,complement,district,city,state,is_default,created_at,updated_at FROM customer_addresses WHERE customer_id=? ORDER BY is_default DESC,created_at DESC").bind(id).all().catch(()=>({results:[]})),
      env.DB.prepare("SELECT id,status,birth_date,email_marketing_consent,whatsapp_marketing_consent,email_consent_at,whatsapp_consent_at,privacy_notice_version,terms_version,email_verified_at,phone_verified_at,created_at,updated_at,last_login_at FROM customer_accounts WHERE customer_id=?").bind(id).first().catch(()=>null),
      env.DB.prepare("SELECT id,order_number,status,payment_status,shipping_status,subtotal_cents,shipping_cents,discount_cents,total_cents,shipping_method,recipient_document_type,recipient_document_masked,created_at,updated_at FROM orders WHERE customer_id=? ORDER BY created_at DESC LIMIT 200").bind(id).all().catch(()=>({results:[]})),
      env.DB.prepare("SELECT channel,consent_given,source,notice_version,created_at FROM customer_consent_events WHERE customer_account_id=(SELECT id FROM customer_accounts WHERE customer_id=?) ORDER BY created_at DESC LIMIT 200").bind(id).all().catch(()=>({results:[]})),
      env.DB.prepare("SELECT actor_type,action,changed_fields_json,created_at FROM customer_profile_audit WHERE customer_id=? ORDER BY created_at DESC LIMIT 200").bind(id).all().catch(()=>({results:[]}))
    ]);
    if(!customer)return json({error:"Cliente não encontrado."},404);
    return json({customer,profile:profile||null,addresses:addresses.results||[],account:account||null,orders:orders.results||[],consent_events:consentEvents.results||[],profile_audit:profileAudit.results||[],can_reveal_fiscal_document:await isSuperAdministrator(env,user.id)&&!!profile?.document_type&&!!profile?.document_masked});
  }
  if(customerAdminMatch && method==="PUT"){
    if(!await requirePermission(env,user,"customers","update"))return json({error:"Permissão insuficiente."},403);
    const id=customerAdminMatch[1],body=await requireBody(request);if(!body)return json({error:"Dados inválidos."},400);
    const existing=await env.DB.prepare("SELECT id,email FROM customers WHERE id=?").bind(id).first();if(!existing)return json({error:"Cliente não encontrado."},404);
    const name=text(body.name,160),phone=text(body.phone,30),email=text(body.email,190).toLowerCase();
    if(!name||!/^\\S+@\\S+\\.\\S+$/.test(email)||!normalizePhoneE164(phone))return json({error:"Informe nome, e-mail e telefone válidos."},400);
    const account=await env.DB.prepare("SELECT id,email_normalized FROM customer_accounts WHERE customer_id=?").bind(id).first();
    let emailChangePending=false;
    if(account&&email!==String(account.email_normalized||"").toLowerCase()){
      const duplicate=await env.DB.prepare("SELECT id FROM customer_accounts WHERE email_normalized=? AND id<>?").bind(email,account.id).first();
      if(duplicate)return json({error:"O e-mail informado já pertence a outra conta."},409);
      const token=b64url(crypto.getRandomValues(new Uint8Array(32)));
      await env.DB.prepare("UPDATE customer_email_change_requests SET used_at=CURRENT_TIMESTAMP WHERE customer_account_id=? AND used_at IS NULL").bind(account.id).run();
      await env.DB.prepare("INSERT INTO customer_email_change_requests(id,customer_account_id,new_email_normalized,token_hash,expires_at) VALUES(?,?,?,?,datetime('now','+24 hours'))").bind(randomId(),account.id,email,await sha256(token)).run();
      const link=new URL("/minha-conta/verificar-email/",request.url);link.searchParams.set("token",token);link.searchParams.set("change","1");
      const sent=await sendCustomerEmail(env,{to:email,subject:"Confirme a atualização do e-mail — WOG COMPUTER",text:`A administração solicitou a atualização do e-mail da sua conta. Confirme em até 24 horas: ${link.toString()}`,html:`<p>A administração solicitou a atualização do e-mail da sua conta WOG COMPUTER.</p><p><a href="${link.toString()}">Confirmar novo e-mail</a></p>`});
      if(!sent.sent)return json({error:sent.configured?"Não foi possível enviar a confirmação para o novo e-mail.":"O serviço de e-mail não está configurado."},503);
      emailChangePending=true;
    }
    const oldProfile=await env.DB.prepare("SELECT * FROM customer_profiles WHERE customer_id=?").bind(id).first().catch(()=>null);
    const personType=["individual","company"].includes(body.personType)?body.personType:(oldProfile?.person_type||"individual");
    const legalName=body.legalName!==undefined?(text(body.legalName,180)||null):(oldProfile?.legal_name||null),
      tradeName=body.tradeName!==undefined?(text(body.tradeName,180)||null):(oldProfile?.trade_name||null),
      stateRegistration=body.stateRegistration!==undefined?(text(body.stateRegistration,40)||null):(oldProfile?.state_registration||null),
      municipalRegistration=body.municipalRegistration!==undefined?(text(body.municipalRegistration,40)||null):(oldProfile?.municipal_registration||null),
      taxpayerIndicator=["contributor","exempt","non_contributor"].includes(body.taxpayerIndicator)?body.taxpayerIndicator:(oldProfile?.taxpayer_indicator||null);
    if(personType==="company"&&!legalName)return json({error:"Informe a razão social para pessoa jurídica."},400);
    let documentEnc=oldProfile?.document_enc||null,documentHash=oldProfile?.document_hash||null,documentMasked=oldProfile?.document_masked||null,documentType=oldProfile?.document_type||null;
    const digits=String(body.document||"").replace(/\D/g,"");
    if(digits){if(!isValidCpfCnpj(digits))return json({error:"CPF/CNPJ inválido."},400);if(!env.WOG_PII_ENCRYPTION_KEY)return json({error:"Chave de proteção fiscal não configurada."},503);documentType=digits.length===11?"cpf":"cnpj";documentEnc=await wogPiiEncrypt(env,digits);documentHash=await sha256(digits);documentMasked=digits.length===11?digits.replace(/^(\\d{3})\\d{6}(\\d{2})$/,"$1.***.***-$2"):digits.replace(/^(\\d{2})\\d{8}(\\d{4})$/,"$1.****.****/$2");}
    await env.DB.prepare("UPDATE customers SET name=?,email=?,phone=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(name,account?existing.email:email,phone,id).run();
    await env.DB.prepare(`INSERT INTO customer_profiles(customer_id,person_type,document_type,document_enc,document_hash,document_masked,legal_name,trade_name,state_registration,municipal_registration,taxpayer_indicator)
      VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(customer_id) DO UPDATE SET person_type=excluded.person_type,document_type=excluded.document_type,document_enc=excluded.document_enc,document_hash=excluded.document_hash,document_masked=excluded.document_masked,legal_name=excluded.legal_name,trade_name=excluded.trade_name,state_registration=excluded.state_registration,municipal_registration=excluded.municipal_registration,taxpayer_indicator=excluded.taxpayer_indicator,updated_at=CURRENT_TIMESTAMP`)
      .bind(id,personType,documentType,documentEnc,documentHash,documentMasked,legalName,tradeName,stateRegistration,municipalRegistration,taxpayerIndicator);
    if(account)await env.DB.prepare("UPDATE customer_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE customer_account_id=? AND revoked_at IS NULL").bind(account.id).run();
    await env.DB.prepare("INSERT INTO customer_profile_audit(id,customer_id,actor_type,actor_id,action,changed_fields_json,ip_hash) VALUES(?,? ,'admin',?,'admin.profile.update',?,?)").bind(randomId(),id,user.id,JSON.stringify(["name","phone","personType","document","legalName","tradeName","stateRegistration","municipalRegistration","taxpayerIndicator",...(emailChangePending?["email_change_requested"]:[])]),await ipHash(request)).run();
    await audit(env,user.id,"customer.profile.update","customer",id,{fields:["name","phone","personType","document","legalName","tradeName","stateRegistration","municipalRegistration","taxpayerIndicator"],emailChangePending},request);
    return json({ok:true,message:emailChangePending?"Dados atualizados. Enviamos uma confirmação para o novo e-mail; ele só será alterado após a validação.":"Dados cadastrais atualizados. Sessões do cliente foram encerradas por segurança."});
  }
  if (path === "admin/customers" && method === "GET") {
    if (!await requirePermission(env,user,"customers","view")) return json({error:"Permissão insuficiente."},403);
    const q=String(url.searchParams.get("q")||"").trim().slice(0,120), like="%"+q+"%";
    const result=await env.DB.prepare("SELECT c.id,c.name,c.email,c.phone,c.status,c.created_at,COUNT(o.id) AS orders_count,COALESCE(SUM(CASE WHEN o.payment_status='paid' THEN o.total_cents ELSE 0 END),0) AS paid_total_cents FROM customers c LEFT JOIN orders o ON o.customer_id=c.id WHERE (?='' OR c.name LIKE ? OR c.email LIKE ? OR c.phone LIKE ?) GROUP BY c.id ORDER BY c.created_at DESC LIMIT 500").bind(q,like,like,like).all();
    return json({customers:result.results||[]});
  }
  if (path === "admin/payments" && method === "GET") {
    if (!await requirePermission(env,user,"payments","view")) return json({error:"Permissão insuficiente."},403);
    const q=String(url.searchParams.get("q")||"").trim().slice(0,120), like="%"+q+"%";
    const result=await env.DB.prepare("SELECT p.id,p.order_id,p.provider,p.provider_payment_id,p.method,p.status,p.amount_cents,p.created_at,o.order_number,c.name AS customer_name,c.email AS customer_email FROM payments p JOIN orders o ON o.id=p.order_id LEFT JOIN customers c ON c.id=o.customer_id WHERE (?='' OR o.order_number LIKE ? OR p.provider_payment_id LIKE ? OR p.provider LIKE ? OR p.method LIKE ? OR p.status LIKE ? OR c.name LIKE ? OR c.email LIKE ?) ORDER BY p.created_at DESC LIMIT 500").bind(q,like,like,like,like,like,like,like).all();
    return json({payments:result.results||[]});
  }
  if (path === "admin/shipments" && method === "GET") {
    if (!await requirePermission(env,user,"shipments","view")) return json({error:"Permissão insuficiente."},403);
    const shipmentColumns=await env.DB.prepare("PRAGMA table_info(shipments)").all();
    const required=["tracking_url","provider_order_id","provider_order_status","service_id","label_purchased_at","label_generated_at","label_printed_at","updated_at"];
    const present=new Set((shipmentColumns.results||[]).map(x=>x.name));
    const missing=required.filter(name=>!present.has(name));
    if(missing.length)return json({error:"A estrutura de etiquetas do D1 está incompleta. Aplique a migration 0005_melhor_envio_oauth_shipments.sql antes de abrir Envios.",missing, migration:"0005_melhor_envio_oauth_shipments.sql"},503);
    const q=String(url.searchParams.get("q")||"").trim().slice(0,120), like="%"+q+"%";
    const result=await env.DB.prepare("SELECT s.id,s.order_id,s.carrier,s.tracking_code,s.status,s.shipping_label_url,s.tracking_url,s.provider_order_id,s.provider_order_status,s.service_id,s.label_purchased_at,s.label_generated_at,s.label_printed_at,s.shipped_at,s.delivered_at,o.order_number,c.name AS customer_name,c.email AS customer_email FROM shipments s JOIN orders o ON o.id=s.order_id LEFT JOIN customers c ON c.id=o.customer_id WHERE (?='' OR o.order_number LIKE ? OR c.name LIKE ? OR c.email LIKE ? OR s.carrier LIKE ? OR s.tracking_code LIKE ? OR s.status LIKE ? OR s.provider_order_status LIKE ?) ORDER BY o.created_at DESC LIMIT 500").bind(q,like,like,like,like,like,like,like).all();
    return json({shipments:result.results||[]});
  }

  // Consulta os dados logísticos e cadastrais do pedido sem alterar pedido, pagamento ou estoque.
  if (path === "admin/shipping/order-details" && method === "GET") {
    if (!await requirePermission(env,user,"shipments","view")) return json({error:"Permissão insuficiente."},403);
    const orderId=text(url.searchParams.get("orderId"),80);
    if(!orderId)return json({error:"Informe o pedido."},400);
    const order=await env.DB.prepare(`SELECT o.id,o.order_number,o.payment_status,o.shipping_method,o.shipping_address_json,o.shipping_service_id,c.name,c.email,c.phone
      FROM orders o JOIN customers c ON c.id=o.customer_id WHERE o.id=?`).bind(orderId).first();
    if(!order)return json({error:"Pedido não encontrado."},404);
    const wogGroup=await env.DB.prepare("SELECT id,service_id,address_json FROM order_delivery_groups WHERE order_id=? AND fulfillment_type='wog' AND delivery_method='melhor_envio' LIMIT 1").bind(orderId).first();
    let address={};try{address=JSON.parse(wogGroup?.address_json||order.shipping_address_json||"{}")}catch{return json({error:"Endereço salvo no pedido inválido."},409)}
    const {results:items=[]}=wogGroup
      ? await env.DB.prepare(`SELECT oi.product_name_snapshot,oi.quantity,oi.variant_id,v.weight_grams,v.package_height_cm,v.package_width_cm,v.package_length_cm
          FROM order_delivery_group_items dgi JOIN order_items oi ON oi.id=dgi.order_item_id LEFT JOIN product_variants v ON v.id=oi.variant_id WHERE dgi.delivery_group_id=?`).bind(wogGroup.id).all()
      : await env.DB.prepare(`SELECT oi.product_name_snapshot,oi.quantity,oi.variant_id,v.weight_grams,v.package_height_cm,v.package_width_cm,v.package_length_cm
          FROM order_items oi LEFT JOIN product_variants v ON v.id=oi.variant_id WHERE oi.order_id=?`).bind(orderId).all();
    if(!items.length)return json({error:"O pedido não possui itens para calcular o pacote."},409);
    const allWeights=items.every(x=>Number.isFinite(Number(x.weight_grams))&&Number(x.weight_grams)>0);
    const weightGrams=allWeights?items.reduce((sum,x)=>sum+Number(x.weight_grams)*Number(x.quantity),0):null;
    const allDimensions=items.every(x=>[x.package_height_cm,x.package_width_cm,x.package_length_cm].every(v=>Number.isFinite(Number(v))&&Number(v)>0));
    let packageDimensions=null,dimensionNote="As dimensões não puderam ser calculadas com segurança: confira o cadastro logístico dos produtos e informe a embalagem manualmente.";
    if(allDimensions){
      const first=items[0],sameFootprint=items.every(x=>
        Math.abs(Number(x.package_width_cm)-Number(first.package_width_cm))<0.01 &&
        Math.abs(Number(x.package_length_cm)-Number(first.package_length_cm))<0.01);
      if(sameFootprint){
        packageDimensions={widthCm:Number(first.package_width_cm),lengthCm:Number(first.package_length_cm),
          heightCm:items.reduce((sum,x)=>sum+Number(x.package_height_cm)*Number(x.quantity),0)};
        dimensionNote="Dimensões estimadas pela soma vertical dos itens com a mesma base. Confira a embalagem física antes de comprar a etiqueta.";
      }else if(items.length===1){
        packageDimensions={widthCm:Number(first.package_width_cm),lengthCm:Number(first.package_length_cm),heightCm:Number(first.package_height_cm)};
        dimensionNote="Dimensões copiadas do cadastro do produto. Confira a embalagem física antes de comprar a etiqueta.";
      }
    }
    const cepCandidates=[address.postalCode,address.postal_code,address.zipCode,address.zip_code,address.cep,address.zip,address.zipcode,address.address?.postalCode,address.destination?.postalCode,address.shipping?.postalCode];
    const postalCode=cepCandidates.map(v=>String(v||"").replace(/\D/g,"")).find(v=>v.length===8)||"";
    return json({order:{id:order.id,order_number:order.order_number,payment_status:order.payment_status,shipping_method:order.shipping_method,shipping_service_id:wogGroup?.service_id??order.shipping_service_id},
      customer:{name:order.name,email:order.email,phone:order.phone},address:{...address,postalCode:postalCode||address.postalCode||""},
      package:{weightKg:weightGrams===null?null:Number((weightGrams/1000).toFixed(3)),...packageDimensions},
      items:items.map(x=>({name:x.product_name_snapshot,quantity:Number(x.quantity),weightGrams:x.weight_grams??null})),
      notes:[!allWeights?"Peso incompleto no cadastro de um ou mais produtos.":null,!packageDimensions?dimensionNote:dimensionNote].filter(Boolean)});
  }

  if (path === "admin/shipping/eligible-orders" && method === "GET") {
    if (!await requirePermission(env,user,"shipments","view")) return json({error:"Permissão insuficiente."},403);
    const orderColumns=await env.DB.prepare("PRAGMA table_info(orders)").all();
    const orderColumnNames=new Set((orderColumns.results||[]).map(x=>x.name));
    if(!orderColumnNames.has("shipping_service_id"))
      return json({error:"A migration 0006_shipping_label_workflow.sql ainda não foi aplicada no D1 de homologação.",missing:["orders.shipping_service_id"],migration:"0006_shipping_label_workflow.sql"},503);
    const {results=[]}=await env.DB.prepare(`SELECT DISTINCT o.id,o.order_number,COALESCE(o.shipping_service_id,CAST(dg.service_id AS INTEGER)) AS shipping_service_id,COALESCE(dg.address_json,o.shipping_address_json) AS shipping_address_json,COALESCE(dg.shipping_cents,o.shipping_cents) AS shipping_cents,o.total_cents,c.name AS customer_name,c.email AS customer_email,c.phone AS customer_phone
      FROM orders o JOIN customers c ON c.id=o.customer_id LEFT JOIN shipments s ON s.order_id=o.id
      LEFT JOIN order_delivery_groups dg ON dg.order_id=o.id AND dg.fulfillment_type='wog' AND dg.delivery_method='melhor_envio'
      WHERE o.payment_status='paid' AND (o.shipping_method='melhor_envio' OR dg.id IS NOT NULL) AND (s.id IS NULL OR s.status='creation_error')
      ORDER BY o.created_at ASC LIMIT 100`).all();
    return json({orders:results.map(x=>({...x,shipping_address:JSON.parse(x.shipping_address_json||'{}'),service_recovery_required:x.shipping_service_id==null}))});
  }

  // Recupera o serviço de uma compra antiga feita antes da migration 0006.
  // Só grava automaticamente quando uma nova cotação retorna exatamente um serviço
  // cujo preço coincide com o frete já pago. Nunca altera valor, pagamento ou pedido.
  if (path === "admin/shipping/reconcile-service" && method === "POST") {
    if (!await requirePermission(env,user,"shipments","update")) return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request), orderId=text(body?.orderId,80);
    if(!orderId) return json({error:"Informe o pedido que precisa recuperar o serviço de frete."},400);
    const order=await env.DB.prepare(`SELECT id,order_number,payment_status,shipping_method,shipping_cents,shipping_address_json,shipping_service_id
      FROM orders WHERE id=?`).bind(orderId).first();
    if(!order||order.payment_status!=="paid"||order.shipping_method!=="melhor_envio")
      return json({error:"A recuperação só pode ser feita em pedido pago com frete Melhor Envio."},409);
    if(order.shipping_service_id!=null)
      return json({ok:true,alreadySet:true,serviceId:Number(order.shipping_service_id),message:"O serviço original já está registrado no pedido."});
    let address={};
    try{address=JSON.parse(order.shipping_address_json||"{}")}catch(error){
      console.error("[WOG] Recuperação de serviço: endereço do pedido inválido:",error?.message||error);
      return json({error:"O endereço de entrega salvo neste pedido não está em formato válido. Nenhum dado foi alterado."},409);
    }
    const addressCepCandidates=[
      address.postalCode,address.postal_code,address.zipCode,address.zip_code,address.cep,address.zip,address.zipcode,
      address.address?.postalCode,address.address?.postal_code,address.address?.zipCode,address.address?.zip_code,address.address?.cep,
      address.destination?.postalCode,address.destination?.postal_code,address.destination?.zipCode,address.destination?.zip_code,address.destination?.cep,
      address.shipping?.postalCode,address.shipping?.postal_code,address.shipping?.zipCode,address.shipping?.zip_code,address.shipping?.cep
    ];
    const savedDestination=addressCepCandidates.map(value=>String(value||"").replace(/\D/g,"")).find(value=>value.length===8)||"";
    const manualDestination=String(body?.destinationPostalCode||"").replace(/\D/g,"");
    if(manualDestination&&manualDestination.length!==8)
      return json({error:"CEP informado para recuperação inválido. Digite os 8 dígitos do CEP confirmado no pedido."},400);
    const destination=manualDestination||savedDestination;
    const destinationWasManuallyProvided=!!manualDestination;
    const addressNeedsCanonicalCep=String(address.postalCode||"").replace(/\D/g,"").length!==8;
    const origin=String(env.MELHORENVIO_FROM_POSTAL_CODE||"").replace(/\D/g,"");
    const configuredQuoteUrl=String(env.MELHORENVIO_API_URL||"").trim();
    const quoteUrl=getMelhorEnvioSandboxUrl(env);
    let token=null,tokenFailure=false;
    try{token=await getMelhorEnvioAccessToken(env)}catch(error){
      tokenFailure=true;
      console.error("[WOG] Recuperação de serviço: token Melhor Envio:",error?.message||error);
    }
    const missing=[];
    if(!token)missing.push("OAuth Melhor Envio: access token indisponível ou não foi possível renovar/descriptografar a credencial");
    if(origin.length!==8)missing.push("MELHORENVIO_FROM_POSTAL_CODE: CEP de origem ausente ou inválido (precisa ter 8 dígitos)");
    if(destination.length!==8)missing.push("CEP de destino: não foi localizado um CEP válido de 8 dígitos no endereço salvo do pedido");
    if(!quoteUrl)missing.push(configuredQuoteUrl?"MELHORENVIO_API_URL: endereço configurado não corresponde ao endpoint oficial do Sandbox":"MELHORENVIO_API_URL: variável ausente no ambiente Preview");
    if(missing.length){
      console.error("[WOG] Recuperação de serviço: pré-requisitos ausentes",{
        tokenAvailable:!!token,tokenFailure,originDigits:origin.length,destinationDigits:destination.length,
        quoteUrlConfigured:!!configuredQuoteUrl,quoteUrlValid:!!quoteUrl
      });
      return json({
        error:"A recuperação foi interrompida antes de consultar o Melhor Envio. Nenhum dado do pedido ou pagamento foi alterado.",
        missing,
        diagnostic:{tokenAvailable:!!token,originCepValid:origin.length===8,destinationCepValid:destination.length===8,sandboxEndpointValid:!!quoteUrl}
      },503);
    }
    const {results:items=[]}=await env.DB.prepare(`SELECT oi.variant_id,oi.quantity,oi.unit_price_cents,v.weight_grams,v.package_height_cm,v.package_width_cm,v.package_length_cm
      FROM order_items oi LEFT JOIN product_variants v ON v.id=oi.variant_id WHERE oi.order_id=?`).bind(orderId).all();
    if(!items.length||items.some(x=>!x.variant_id||![x.weight_grams,x.package_height_cm,x.package_width_cm,x.package_length_cm].every(v=>Number.isFinite(Number(v))&&Number(v)>0)))
      return json({error:"O pedido não possui dados logísticos completos para recuperar a cotação original. Nenhum dado foi alterado."},409);
    const products=items.map(x=>({id:String(x.variant_id),width:Number(x.package_width_cm),height:Number(x.package_height_cm),length:Number(x.package_length_cm),weight:Number(x.weight_grams)/1000,insurance_value:Number(x.unit_price_cents)/100,quantity:Number(x.quantity)}));
    let response,data;
    try{
      response=await fetch(quoteUrl,{method:"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json",Accept:"application/json","User-Agent":"WOG COMPUTER (comercial@wogcomputer.com.br)"},body:JSON.stringify({from:{postal_code:origin},to:{postal_code:destination},products,options:{receipt:false,own_hand:false}})});
      data=await response.json().catch(()=>null);
    }catch(error){console.error("[WOG] Recuperação de serviço: falha na cotação:",error?.message||error);return json({error:"Falha de comunicação ao consultar o Melhor Envio Sandbox. Nenhum dado do pedido foi alterado. Tente novamente e consulte os logs do Worker se persistir."},502)}
    if(!response.ok||!Array.isArray(data)){
      const providerMessage=text(data?.message||data?.error_description||data?.error||"",220);
      console.error("[WOG] Recuperação de serviço: resposta inválida da cotação",{
        httpStatus:response.status,bodyType:Array.isArray(data)?"array":data===null?"null":typeof data,
        providerMessage:providerMessage||null
      });
      return json({
        error:"O Melhor Envio Sandbox não retornou uma lista de cotações válida (HTTP "+response.status+"). "+(providerMessage||"Confira a autorização OAuth e os dados logísticos do pedido.")+" Nenhum dado do pedido foi alterado."
      },502);
    }
    const candidates=data.filter(x=>!x?.error&&Number.isInteger(Number(x.id))&&Number(x.id)>0&&Number.isFinite(Number(x.custom_price??x.price)))
      .map(x=>({id:Number(x.id),name:text(x.name,120),company:text(x.company?.name,120),price_cents:Math.round(Number(x.custom_price??x.price)*100)}));
    const exact=candidates.filter(x=>x.price_cents===Number(order.shipping_cents));
    if(exact.length!==1)
      return json({ok:false,matched:false,paid_shipping_cents:Number(order.shipping_cents),exact_matches:exact,available_quotes:candidates,
        error:exact.length?"Mais de um serviço tem o mesmo preço pago. Para evitar escolher a transportadora errada, nenhum serviço foi gravado.":"Nenhuma cotação atual corresponde exatamente ao frete pago. Para evitar alterar a compra, nenhum serviço foi gravado."},409);
    const serviceId=exact[0].id;
    // Canonicaliza o CEP no JSON do pedido para que a etapa posterior de etiqueta
    // utilize o mesmo destino confirmado nesta recuperação administrativa.
    const addressToPersist=(destinationWasManuallyProvided||addressNeedsCanonicalCep)
      ? JSON.stringify({...address,postalCode:destination})
      : null;
    const update=await env.DB.prepare("UPDATE orders SET shipping_service_id=?,shipping_address_json=COALESCE(?,shipping_address_json) WHERE id=? AND payment_status='paid' AND shipping_service_id IS NULL")
      .bind(serviceId,addressToPersist,orderId).run();
    if(!update.meta?.changes){
      const current=await env.DB.prepare("SELECT shipping_service_id FROM orders WHERE id=?").bind(orderId).first();
      if(current?.shipping_service_id!=null)return json({ok:true,alreadySet:true,serviceId:Number(current.shipping_service_id)});
      return json({error:"Não foi possível gravar o serviço recuperado. Nenhum outro dado do pedido foi alterado."},409);
    }
    await audit(env,user.id,"shipment.service.recovered","order",orderId,{orderNumber:order.order_number,serviceId,matchedPaidShippingCents:Number(order.shipping_cents),destinationCepSource:destinationWasManuallyProvided?"admin_confirmed":addressNeedsCanonicalCep?"normalized_from_saved_address":"saved_address"},request);
    return json({ok:true,matched:true,serviceId,service:exact[0],message:"Serviço recuperado por correspondência única com o valor de frete já pago. O pedido e o pagamento permaneceram inalterados."});
  }

  if (path === "admin/shipments/create-label" && method === "POST") {
    if (!await requirePermission(env,user,"shipments","update")) return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request); if(!body) return json({error:"Dados inválidos."},400);
    const orderId=text(body.orderId,80), serviceId=Number(body.serviceId), document=String(body.recipientDocument||'').replace(/\D/g,''), invoiceKey=String(body.invoiceKey||'').replace(/\D/g,'');
    const documentType=String(body.documentType||'commercial');
    const nonCommercialConfirmed=body.nonCommercialConfirmed===true;
    const height=Number(body.heightCm),width=Number(body.widthCm),length=Number(body.lengthCm),weight=Number(body.weightKg);
    if(!orderId||!Number.isInteger(serviceId)||serviceId<=0) return json({error:"Selecione o pedido e informe o código do serviço cotado."},400);
    if(!['commercial','non_commercial'].includes(documentType)) return json({error:"Selecione o tipo fiscal do envio."},400);
    if(documentType==='commercial' && invoiceKey.length!==44) return json({error:"Envio comercial exige a chave verdadeira da NF-e com 44 dígitos. Sem NF-e, não classifique uma venda como DC-e."},400);
    if(documentType==='non_commercial' && invoiceKey) return json({error:"Para DC-e, não informe chave de NF-e."},400);
    if(documentType==='non_commercial' && !nonCommercialConfirmed) return json({error:"Confirme que a operação é realmente não comercial e elegível à DC-e."},400);
    if(documentType==='non_commercial' && String(env.MELHORENVIO_FROM_NON_TAXPAYER_ICMS||'').toLowerCase()!=='true')
      return json({error:"DC-e bloqueada: o remetente PJ ainda não foi confirmado como não contribuinte de ICMS. Valide o enquadramento cadastral com a contabilidade antes de habilitar MELHORENVIO_FROM_NON_TAXPAYER_ICMS=true no Preview."},409);
    if(![height,width,length,weight].every(v=>Number.isFinite(v)&&v>0)) return json({error:"Informe altura, largura, comprimento (cm) e peso (kg) válidos do pacote."},400);
    const order=await env.DB.prepare(`SELECT o.id,o.order_number,o.payment_status,o.shipping_method,o.shipping_address_json,o.shipping_service_id,o.subtotal_cents,o.recipient_document_enc,o.recipient_document_type,c.name,c.email,c.phone
      FROM orders o JOIN customers c ON c.id=o.customer_id WHERE o.id=?`).bind(orderId).first();
    const wogDelivery=await env.DB.prepare("SELECT id,service_id,address_json,shipping_cents FROM order_delivery_groups WHERE order_id=? AND fulfillment_type='wog' AND delivery_method='melhor_envio' LIMIT 1").bind(orderId).first();
    if(!order||order.payment_status!=='paid'||(order.shipping_method!=='melhor_envio'&&!wogDelivery)) return json({error:"Somente pedidos pagos com um grupo de entrega WOG pelo Melhor Envio podem gerar etiqueta."},409);
    const savedServiceId=wogDelivery?.service_id??order.shipping_service_id;
    let storedRecipientDocument="";
    if(order.recipient_document_enc){
      try{storedRecipientDocument=await wogPiiDecrypt(env,order.recipient_document_enc)}
      catch(error){console.error("[WOG] Falha ao descriptografar documento do destinatário:",error?.message||error);return json({error:"Não foi possível ler com segurança o documento fiscal salvo no pedido. Não prossiga com a etiqueta."},503)}
    }
    const effectiveDocument=storedRecipientDocument||document;
    if(!isValidCpfCnpj(effectiveDocument)) return json({error:"O pedido não possui CPF/CNPJ válido do destinatário. Atualize os dados fiscais do pedido antes de emitir a etiqueta."},409);
    if(!Number.isInteger(Number(savedServiceId))||Number(savedServiceId)!==serviceId) return json({error:"O serviço informado não corresponde ao serviço de frete salvo no grupo de entrega WOG. Atualize o pedido e utilize o serviço originalmente cotado."},409);
    const address=JSON.parse(wogDelivery?.address_json||order.shipping_address_json||'{}');
    if(!address.street||!address.number||!address.district||!address.city||!address.state||String(address.postalCode||address.postal_code||'').replace(/\D/g,'').length!==8)
      return json({error:"O endereço do destinatário está incompleto. Confira rua, número, bairro, cidade, UF e CEP."},409);
    const requiredFrom=['MELHORENVIO_FROM_NAME','MELHORENVIO_FROM_EMAIL','MELHORENVIO_FROM_PHONE','MELHORENVIO_FROM_CNPJ','MELHORENVIO_FROM_ADDRESS','MELHORENVIO_FROM_NUMBER','MELHORENVIO_FROM_DISTRICT','MELHORENVIO_FROM_CITY','MELHORENVIO_FROM_POSTAL_CODE','MELHORENVIO_FROM_STATE_ABBR'];
    if(documentType==='commercial') requiredFrom.push('MELHORENVIO_FROM_STATE_REGISTER');
    const missing=requiredFrom.filter(k=>!String(env[k]||'').trim());
    if(missing.length) return json({error:"Complete os dados obrigatórios do remetente nos Secrets/Variables do Preview.",missing},503);
    if(String(env.MELHORENVIO_FROM_CNPJ).replace(/\D/g,'').length!==14||String(env.MELHORENVIO_FROM_POSTAL_CODE).replace(/\D/g,'').length!==8)
      return json({error:"CNPJ ou CEP de origem do remetente inválido na configuração do Preview."},503);
    const existing=await env.DB.prepare("SELECT id,provider_order_id,status FROM shipments WHERE order_id=? LIMIT 1").bind(orderId).first();
    if(existing?.provider_order_id) return json({error:"Este pedido já possui etiqueta vinculada.",shipmentId:existing.id,providerOrderId:existing.provider_order_id},409);
    if(existing && existing.status!=='creation_error') return json({error:"Já existe uma solicitação de etiqueta em andamento para este pedido. Atualize a lista antes de tentar novamente."},409);
    const items=wogDelivery
      ? await env.DB.prepare(`SELECT oi.product_name_snapshot,oi.quantity,oi.unit_price_cents FROM order_delivery_group_items dgi JOIN order_items oi ON oi.id=dgi.order_item_id WHERE dgi.delivery_group_id=?`).bind(wogDelivery.id).all()
      : await env.DB.prepare(`SELECT oi.product_name_snapshot,oi.quantity,oi.unit_price_cents FROM order_items oi WHERE oi.order_id=?`).bind(orderId).all();
    if(!items.results?.length) return json({error:"Grupo de entrega WOG sem itens para declaração de conteúdo."},409);
    const shipmentSubtotal=items.results.reduce((sum,item)=>sum+Number(item.unit_price_cents)*Number(item.quantity),0);
    const shipmentId=existing?.id||randomId();
    try {
      if(existing){
        const claim=await env.DB.prepare("UPDATE shipments SET carrier='Melhor Envio',status='creating',service_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='creation_error' AND provider_order_id IS NULL").bind(serviceId,shipmentId).run();
        if(!claim.meta?.changes) return json({error:"Outro operador já iniciou a criação desta etiqueta. Atualize a lista de envios."},409);
      }else{
        await env.DB.prepare("INSERT INTO shipments(id,order_id,carrier,status,service_id,updated_at) VALUES(?,?,?,'creating',?,CURRENT_TIMESTAMP)").bind(shipmentId,orderId,'Melhor Envio',serviceId).run();
      }
    }catch { return json({error:"Não foi possível reservar a criação da etiqueta. Atualize a lista de envios."},409); }
    const from={name:text(env.MELHORENVIO_FROM_NAME,160),email:text(env.MELHORENVIO_FROM_EMAIL,190),phone:String(env.MELHORENVIO_FROM_PHONE).replace(/\D/g,''),company_document:String(env.MELHORENVIO_FROM_CNPJ).replace(/\D/g,''),state_register:documentType==='non_commercial'?'ISENTO':text(env.MELHORENVIO_FROM_STATE_REGISTER,40),address:text(env.MELHORENVIO_FROM_ADDRESS,180),number:text(env.MELHORENVIO_FROM_NUMBER,30),complement:text(env.MELHORENVIO_FROM_COMPLEMENT,120),district:text(env.MELHORENVIO_FROM_DISTRICT,100),city:text(env.MELHORENVIO_FROM_CITY,100),postal_code:String(env.MELHORENVIO_FROM_POSTAL_CODE).replace(/\D/g,''),state_abbr:text(env.MELHORENVIO_FROM_STATE_ABBR,2).toUpperCase()};
    const to={name:text(address.recipient||order.name,160),email:text(order.email,190),phone:String(order.phone||'').replace(/\D/g,''),address:text(address.street,180),number:text(address.number,30),complement:text(address.complement,120),district:text(address.district,100),city:text(address.city,100),postal_code:String(address.postalCode||address.postal_code||'').replace(/\D/g,''),country_id:'BR',state_abbr:text(address.state,2).toUpperCase(),...(effectiveDocument.length===11?{document:effectiveDocument}:{company_document:effectiveDocument})};
    const products=items.results.map(x=>({name:text(x.product_name_snapshot,180),quantity:String(x.quantity),unitary_value:(Number(x.unit_price_cents)/100).toFixed(2)}));
    const options={platform:'WOG COMPUTER',reminder:`Pedido ${order.order_number}`,insurance_value:shipmentSubtotal/100,receipt:false,own_hand:false,reverse:false,tags:[{tag:order.order_number,url:`${new URL(request.url).origin}/admin/`}]};
    if(documentType==='commercial') options.invoice={key:invoiceKey};
    const payload={service:serviceId,from,to,products,volumes:[{height,width,length,weight}],options};
    try {
      const result=await meApi(env,'cart',{method:'POST',body:JSON.stringify(payload)});
      const providerId=String(result?.id||result?.data?.id||result?.order?.id||'');
      if(!providerId) throw new Error('O Melhor Envio não retornou o identificador da etiqueta.');
      await env.DB.prepare("UPDATE shipments SET provider_order_id=?,provider_order_status=?,status='in_cart',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(providerId,text(result?.status||'pending',60),shipmentId).run();
      await audit(env,user.id,'shipment.label.cart','shipment',shipmentId,{orderNumber:order.order_number,providerOrderId:providerId,documentType},request);
      return json({ok:true,shipmentId,providerOrderId:providerId,documentType,message:documentType==='non_commercial'?'Envio DC-e inserido no carrinho Sandbox. O Melhor Envio fará a comunicação da DC-e com a SEFAZ; após a geração, a DACE poderá ser impressa quando disponível para o serviço.':'Envio com NF-e inserido no carrinho Sandbox. Prossiga somente com a carteira Sandbox.'},201);
    } catch(error) {
      const definiteRejection=[400,403,422].includes(Number(error?.providerHttpStatus));
      const nextStatus=definiteRejection?'creation_error':'creation_unknown';
      await env.DB.prepare("UPDATE shipments SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='creating' AND provider_order_id IS NULL").bind(nextStatus,shipmentId).run();
      console.error('[WOG] Falha ao inserir etiqueta no carrinho:',error?.message||error);
      const safeMessage=definiteRejection?(error?.message||'O Melhor Envio recusou a criação da etiqueta. Corrija os dados e tente novamente.'):'Não foi possível confirmar se o Melhor Envio criou a etiqueta. O pedido foi bloqueado para nova tentativa até a conferência do carrinho remoto, evitando duplicidade.';
      return json({error:safeMessage,status:nextStatus},502);
    }
  }

  const shipmentAction=path.match(/^admin\/shipments\/([a-f0-9-]+)\/(checkout|generate|print|tracking|dace)$/i);
  if(shipmentAction && method==='POST') {
    if(!await requirePermission(env,user,'shipments','update')) return json({error:'Permissão insuficiente.'},403);
    const [,shipmentId,action]=shipmentAction;
    const shipment=await env.DB.prepare("SELECT id,order_id,provider_order_id,status,provider_order_status,tracking_code FROM shipments WHERE id=?").bind(shipmentId).first();
    if(!shipment?.provider_order_id) return json({error:'Etiqueta não encontrada ou ainda não inserida no carrinho.'},404);
    try {
      let result;
      if(action==='checkout') {
        const claim=await env.DB.prepare("UPDATE shipments SET status='checkout_processing',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status IN ('in_cart','checkout_error')").bind(shipmentId).run();
        if(!claim.meta?.changes) return json({error:'A compra já foi iniciada ou o estado do envio mudou. Atualize a lista antes de continuar.'},409);
        result=await meApi(env,'shipment/checkout',{method:'POST',body:JSON.stringify({orders:[shipment.provider_order_id]})});
        const responseOrders=[
          ...(Array.isArray(result?.purchase?.orders)?result.purchase.orders:[]),
          ...(Array.isArray(result?.orders)?result.orders:[]),
          ...(Array.isArray(result?.data?.orders)?result.data.orders:[])
        ];
        const matched=responseOrders.find(item=>String(item?.id||item?.order_id||'')===shipment.provider_order_id)||null;
        const providerState=String(matched?.status||'').toLowerCase();
        const confirmed=['released','paid','purchased'].includes(providerState);
        const nextStatus=confirmed?'purchased':'checkout_pending_confirmation';
        await env.DB.prepare("UPDATE shipments SET status=?,provider_order_status=COALESCE(NULLIF(? ,''),provider_order_status),label_purchased_at=CASE WHEN ?=1 THEN COALESCE(label_purchased_at,CURRENT_TIMESTAMP) ELSE label_purchased_at END,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='checkout_processing'")
          .bind(nextStatus,providerState,confirmed?1:0,shipmentId).run();
        const current=await env.DB.prepare("SELECT status FROM shipments WHERE id=?").bind(shipmentId).first();
        await audit(env,user.id,'shipment.checkout','shipment',shipmentId,{providerOrderId:shipment.provider_order_id,status:current?.status||nextStatus,providerStatus:providerState||null},request);
        return json({ok:true,result,status:current?.status||nextStatus,message:current?.status==='purchased'?'Compra da etiqueta confirmada.': 'Solicitação aceita. Aguardando confirmação do pagamento pelo Melhor Envio; a geração será liberada automaticamente após o evento order.released.'});
      } else if(action==='generate') {
        const claim=await env.DB.prepare("UPDATE shipments SET status='generating',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='purchased'").bind(shipmentId).run();
        if(!claim.meta?.changes) return json({error:shipment.status==='generating'||shipment.status==='generated'?'A geração já foi solicitada. Aguarde o evento de confirmação do Melhor Envio.':'Compre a etiqueta antes de solicitar a geração.'},409);
        result=await meApi(env,'shipment/generate',{method:'POST',body:JSON.stringify({orders:[shipment.provider_order_id]})});
      } else if(action==='dace') {
        if(!['generated','printed','received','posted','delivered'].includes(shipment.status))
          return json({error:'A DACE só pode ser solicitada após a geração confirmada do envio.'},409);
        result=await meApi(env,`imprimir/dace/pdf/${encodeURIComponent(shipment.provider_order_id)}`,{method:'GET'});
        const daceUrl=String(result?.url||result?.data?.url||result?.link||'');
        let validDaceUrl=false; try{validDaceUrl=new URL(daceUrl).protocol==='https:';}catch{}
        if(!validDaceUrl)
          throw new Error('O Melhor Envio não disponibilizou a DACE em PDF para este envio/serviço no Sandbox. Verifique se o serviço é Jadlog e se a geração foi concluída.');
        await audit(env,user.id,'shipment.dace.print-link','shipment',shipmentId,{providerOrderId:shipment.provider_order_id},request);
        return json({ok:true,daceUrl,message:'Documento Auxiliar de Conteúdo Eletrônico (DACE) disponível para impressão.'});
      } else if(action==='print') {
        if(!['generated','printed','received','posted','delivered'].includes(shipment.status)) return json({error:'A etiqueta precisa ter a geração confirmada pelo Melhor Envio antes da impressão. Aguarde o evento de geração.'},409);
        result=await meApi(env,'shipment/print',{method:'POST',body:JSON.stringify({orders:[shipment.provider_order_id],mode:'private'})});
        const labelUrl=String(result?.url||result?.data?.url||result?.[0]?.url||'');
        if(!labelUrl||!/^https:\/\//i.test(labelUrl)) throw new Error('O Melhor Envio ainda não disponibilizou o link privado da etiqueta. Aguarde alguns instantes e tente novamente.');
        await env.DB.prepare("UPDATE shipments SET shipping_label_url=?,status='printed',label_printed_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(labelUrl,shipmentId).run();
      } else {
        result=await meApi(env,'shipment/tracking',{method:'POST',body:JSON.stringify({orders:[shipment.provider_order_id]})});
        const detail=result?.[shipment.provider_order_id]||result?.data?.[shipment.provider_order_id]||result?.orders?.[0]||result?.[0]||result||{};
        const tracking=String(detail?.tracking||detail?.tracking_code||detail?.codigo_rastreio||'');
        const providerStatus=String(detail?.status||detail?.shipment_status||'');
        const nextStatus=meLocalShipmentStatus(providerStatus)||shipment.status;
        const status=meShipmentStatusIsStale(shipment.status,nextStatus)?shipment.status:nextStatus;
        const trackingUrl=String(detail?.tracking_url||detail?.url||'');
        const trackingUpdate=await env.DB.prepare("UPDATE shipments SET tracking_code=COALESCE(NULLIF(? ,''),tracking_code),tracking_url=COALESCE(NULLIF(? ,''),tracking_url),provider_order_status=CASE WHEN ?=? THEN ? ELSE provider_order_status END,status=?,shipped_at=CASE WHEN ?='posted' AND shipped_at IS NULL THEN CURRENT_TIMESTAMP ELSE shipped_at END,delivered_at=CASE WHEN ?='delivered' AND delivered_at IS NULL THEN CURRENT_TIMESTAMP ELSE delivered_at END,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status=?")
          .bind(tracking,trackingUrl,status,nextStatus,providerStatus,status,status,status,shipmentId,shipment.status).run();
        if(trackingUpdate.meta?.changes&&(status!==shipment.status||(tracking&&tracking!==shipment.tracking_code)||(providerStatus&&providerStatus!==shipment.provider_order_status))){
          await env.DB.prepare("UPDATE orders SET shipping_status=?,status=CASE WHEN ?='delivered' THEN 'delivered' WHEN ?='posted' AND payment_status='paid' THEN 'shipped' ELSE status END,updated_at=CURRENT_TIMESTAMP WHERE id=?")
            .bind(status,status,status,shipment.order_id).run();
          await env.DB.prepare("INSERT INTO tracking_events(id,shipment_id,status,description,occurred_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP)")
            .bind(randomId(),shipmentId,status,text(providerStatus||'Atualização de rastreamento',240)).run();
        }
      }
      await audit(env,user.id,`shipment.${action}`,'shipment',shipmentId,{providerOrderId:shipment.provider_order_id},request);
      return json({ok:true,result,message:action==='checkout'?'Compra da etiqueta solicitada.':action==='generate'?'Geração solicitada; aguarde o processamento antes de imprimir.':action==='print'?'Etiqueta pronta para impressão.':'Rastreamento atualizado.'});
    } catch(error) {
      if(action==='checkout'){
        const definiteRejection=[400,403,422].includes(Number(error?.providerHttpStatus));
        const nextStatus=definiteRejection?'checkout_error':'checkout_unknown';
        await env.DB.prepare("UPDATE shipments SET status=?,provider_order_status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='checkout_processing'")
          .bind(nextStatus,definiteRejection?'checkout_rejected':'checkout_outcome_unknown',shipmentId).run();
      }
      if(action==='generate'&&[400,403,422].includes(Number(error?.providerHttpStatus))){
        await env.DB.prepare("UPDATE shipments SET status='purchased',provider_order_status='released',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='generating'").bind(shipmentId).run();
      }
      await audit(env,user.id,`shipment.${action}.error`,'shipment',shipmentId,{providerOrderId:shipment.provider_order_id,httpStatus:error?.providerHttpStatus||null,statusAfterFailure:action==='checkout'&&[400,403,422].includes(Number(error?.providerHttpStatus))?'checkout_error':action==='checkout'?'checkout_unknown':action==='generate'&&[400,403,422].includes(Number(error?.providerHttpStatus))?'purchased':'generating'},request);
      console.error(`[WOG] Melhor Envio ${action}:`,error?.message||error);
      const safeMessage=action==='checkout'&&![400,403,422].includes(Number(error?.providerHttpStatus))
        ?'Não foi possível confirmar a resposta da compra. O envio foi bloqueado para nova tentativa até a conferência no Melhor Envio, evitando cobrança duplicada.'
        :error?.message||'Falha na operação do Melhor Envio.';
      return json({error:safeMessage},502);
    }
  }
  if (path === "admin/inventory" && method === "GET") {
    if (!await requirePermission(env,user,"inventory","view")) return json({error:"Permissão insuficiente."},403);
    const q=String(url.searchParams.get("q")||"").trim().slice(0,120), like="%"+q+"%";
    const result=await env.DB.prepare("SELECT p.id AS product_id,p.name AS product_name,v.id AS variant_id,v.variant_name,v.sku,v.stock_quantity,v.reserved_quantity,MAX(0,v.stock_quantity-v.reserved_quantity) AS available_quantity,v.minimum_stock,v.maximum_stock,v.weight_grams,v.package_height_cm,v.package_width_cm,v.package_length_cm FROM products p JOIN product_variants v ON v.product_id=p.id WHERE (?='' OR p.name LIKE ? OR v.sku LIKE ? OR p.manufacturer LIKE ? OR p.model LIKE ?) ORDER BY p.name LIMIT 1000").bind(q,like,like,like,like).all();
    return json({inventory:result.results||[]});
  }

  // Categorias: consulta para formulários e navegação administrativa.
  if (path === "categories" && method === "GET") {
    if (!await requirePermission(env,user,"categories","view")) return json({error:"Permissão insuficiente."},403);
    const { results = [] } = await env.DB.prepare("SELECT id,parent_id,name,slug,description,image_url,sort_order,is_active FROM categories ORDER BY parent_id,sort_order,name").all();
    return json({ categories: results });
  }

  // Produtos: listagem com variante principal e imagem de capa.
  if (path === "products" && method === "GET") {
    if (!await requirePermission(env,user,"products","view")) return json({error:"Permissão insuficiente."},403);
    const { results = [] } = await env.DB.prepare(`SELECT p.id,p.name,p.slug,p.manufacturer,p.model,p.short_description,
      p.description,p.status,p.is_indexable,p.is_featured,p.category_id,
      EXISTS(SELECT 1 FROM supplier_products sp WHERE sp.product_id=p.id AND sp.external_product_id IS NOT NULL) AS is_cj_imported,
      CASE WHEN c.parent_id IS NULL THEN c.id ELSE pc.id END AS parent_category_id,
      CASE WHEN c.parent_id IS NULL THEN NULL ELSE c.id END AS subcategory_id,
      CASE WHEN c.parent_id IS NULL THEN c.name ELSE pc.name || ' › ' || c.name END AS category,
      v.id AS variant_id,v.sku,v.price_cents,v.cost_price_cents,v.stock_quantity,v.weight_grams,v.package_height_cm,v.package_width_cm,v.package_length_cm,v.allow_backorder,
      (SELECT image_url FROM product_images i WHERE i.product_id=p.id ORDER BY sort_order LIMIT 1) AS image_url
      FROM products p JOIN categories c ON c.id=p.category_id LEFT JOIN categories pc ON pc.id=c.parent_id
      LEFT JOIN product_variants v ON v.product_id=p.id ORDER BY p.created_at DESC LIMIT 1000`).all();
    const products=results.map(product=>{
      if(!product.is_cj_imported)return product;
      const short=translateCjDescription(cleanCjDescription(product.short_description,500));
      const full=translateCjDescription(cleanCjDescription(product.description,5000));
      return {...product,short_description:short,description:full};
    });
    return json({ products });
  }

  if (path === "products" && method === "POST") {
    if (!await requirePermission(env,user,"products","create")) return json({error:"Permissão insuficiente."},403);
    const body = await requireBody(request);
    if (!body) return json({error:"JSON inválido."},400);
    const name=text(body.name,180), categoryId=text(body.categoryId,80), subcategoryId=text(body.subcategoryId,80);
    const sku=text(body.sku,80).toUpperCase(), description=text(body.description,5000);
    const price=Math.round(Number(body.price)*100), costPrice=body.costPrice===''||body.costPrice==null?null:Math.round(Number(body.costPrice)*100), stock=Math.floor(Number(body.stock ?? 0));
    const weight=Math.round(Number(body.weightGrams||0)), height=Number(body.heightCm||0), width=Number(body.widthCm||0), length=Number(body.lengthCm||0);
    if (!name || !categoryId || !sku || !Number.isInteger(price) || price < 0 ||
        !Number.isInteger(stock) || stock < 0) return json({error:"Confira nome, categoria, SKU, preço e estoque."},400);
    const parent=await env.DB.prepare("SELECT id FROM categories WHERE id=? AND parent_id IS NULL AND is_active=1").bind(categoryId).first();
    if (!parent) return json({error:"Categoria principal inválida."},400);
    if (subcategoryId && !await env.DB.prepare("SELECT id FROM categories WHERE id=? AND parent_id=? AND is_active=1").bind(subcategoryId,categoryId).first())
      return json({error:"Subcategoria inválida."},400);
    const id=randomId(), variantId=randomId(), slug=`${slugify(name)}-${id.slice(0,8)}`;
    try {
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO products(id,category_id,name,slug,manufacturer,model,short_description,description,condition,status,is_indexable)
          VALUES(?,?,?,?,?,?,?,?,?,?,0)`).bind(id,subcategoryId||categoryId,name,slug,(text(body.brand,120)||"WOG COMPUTER"),text(body.model,120),text(body.shortDescription,500),description,
            ["novo","usado","recondicionado"].includes(body.condition)?body.condition:"novo",
            ["rascunho","ativo","inativo","esgotado","arquivado","indisponivel"].includes(body.status)?body.status:"ativo"),
        env.DB.prepare(`INSERT INTO product_variants(id,product_id,sku,price_cents,cost_price_cents,stock_quantity,weight_grams,package_height_cm,package_width_cm,package_length_cm,manage_stock,allow_backorder,is_active)
          VALUES(?,?,?,?,?,?,?,?,?,?,1,0,1)`).bind(variantId,id,sku,price,costPrice,stock,weight||null,height||null,width||null,length||null)
      ]);
      const images = Array.isArray(body.images) ? body.images.slice(0,5) : [];
      for (let i=0;i<images.length;i++) {
        const im=images[i]||{};
        let parsed; try { parsed=new URL(im.url); } catch { continue; }
        if (parsed.protocol!=="https:" || parsed.hostname!=="res.cloudinary.com") continue;
        await env.DB.prepare("INSERT INTO product_images(product_id,image_url,public_id,alt_text,image_type,sort_order) VALUES(?,?,?,?,?,?)")
          .bind(id,parsed.href,text(im.publicId,255),text(im.alt||name,255),i===0?"cover":"gallery",i).run();
      }
      await audit(env,user.id,"product.create","product",id,{name,sku},request);
      return json({ok:true,id,slug},201);
    } catch(e) { return json({error:e.message?.includes("UNIQUE")?"SKU ou slug já cadastrado.":"Falha ao cadastrar produto."},400); }
  }

  const productMatch = path.match(/^products\/([A-Za-z0-9_-]+)$/);
  if (productMatch && method === "PUT") {
    if (!await requirePermission(env,user,"products","update")) return json({error:"Permissão insuficiente."},403);
    const id=productMatch[1], body=await requireBody(request);
    if (!body) return json({error:"JSON inválido."},400);
    const existing=await env.DB.prepare("SELECT id,category_id FROM products WHERE id=?").bind(id).first();
    if (!existing) return json({error:"Produto não encontrado."},404);
    const name=text(body.name,180), description=text(body.description,5000);
    const price=Math.round(Number(body.price)*100), costPrice=body.costPrice===''||body.costPrice==null?null:Math.round(Number(body.costPrice)*100), stock=Math.floor(Number(body.stock));
    const weight=Math.round(Number(body.weightGrams||0)), height=Number(body.heightCm||0), width=Number(body.widthCm||0), length=Number(body.lengthCm||0);
    if (!name || !Number.isInteger(price) || price<0 || !Number.isInteger(stock) || stock<0)
      return json({error:"Nome, preço ou estoque inválido."},400);
    const categoryId=text(body.categoryId,80), subcategoryId=text(body.subcategoryId,80);
    const target=await env.DB.prepare("SELECT id FROM categories WHERE id=? AND parent_id IS NULL AND is_active=1").bind(categoryId).first();
    if (!target) return json({error:"Categoria principal inválida."},400);
    if (subcategoryId && !await env.DB.prepare("SELECT id FROM categories WHERE id=? AND parent_id=? AND is_active=1").bind(subcategoryId,categoryId).first())
      return json({error:"Subcategoria inválida."},400);
    const variant=await env.DB.prepare("SELECT id FROM product_variants WHERE product_id=? ORDER BY rowid LIMIT 1").bind(id).first();
    if (!variant) return json({error:"Variante não encontrada para o produto."},409);
    try {
      await env.DB.batch([
        env.DB.prepare(`UPDATE products SET category_id=?,name=?,manufacturer=?,model=?,short_description=?,description=?,status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`)
          .bind(subcategoryId||categoryId,name,(text(body.brand,120)||"WOG COMPUTER"),text(body.model,120),text(body.shortDescription,500),description,
            ["rascunho","ativo","inativo","esgotado","arquivado","indisponivel"].includes(body.status)?body.status:"ativo",id),
        env.DB.prepare("UPDATE product_variants SET sku=?,price_cents=?,cost_price_cents=?,stock_quantity=?,weight_grams=?,package_height_cm=?,package_width_cm=?,package_length_cm=?,allow_backorder=0 WHERE id=?").bind(text(body.sku,80).toUpperCase(),price,costPrice,stock,weight||null,height||null,width||null,length||null,variant.id)
      ]);
      if (Array.isArray(body.images)) {
        await env.DB.prepare("DELETE FROM product_images WHERE product_id=?").bind(id).run();
        for (let i=0;i<body.images.slice(0,5).length;i++) {
          const im=body.images[i]||{}; let parsed; try { parsed=new URL(im.url); } catch { continue; }
          if (parsed.protocol!=="https:" || parsed.hostname!=="res.cloudinary.com") continue;
          await env.DB.prepare("INSERT INTO product_images(product_id,image_url,public_id,alt_text,image_type,sort_order) VALUES(?,?,?,?,?,?)")
            .bind(id,parsed.href,text(im.publicId,255),text(im.alt||name,255),i===0?"cover":"gallery",i).run();
        }
      }
      await audit(env,user.id,"product.update","product",id,{name},request);
      return json({ok:true});
    } catch { return json({error:"Falha ao atualizar produto."},400); }
  }
  if (productMatch && method === "DELETE") {
    if (!await requirePermission(env,user,"products","delete")) return json({error:"Permissão insuficiente."},403);
    const id=productMatch[1];
    const result=await env.DB.prepare("UPDATE products SET status='arquivado',is_indexable=0,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(id).run();
    if (!result.meta?.changes) return json({error:"Produto não encontrado."},404);
    await audit(env,user.id,"product.archive","product",id,{},request);
    return json({ok:true,message:"Produto arquivado; os registros foram preservados."});
  }

  if (path === "admin/store-settings" && method === "GET") {
    if (!await requirePermission(env,user,"settings","view")) return json({error:"Permissão insuficiente."},403);
    const row=await env.DB.prepare("SELECT value_json FROM store_settings WHERE key='payment_methods'").first();
    let methods={pix:true,credit_card:true,debit_card:true,boleto:true};
    try { if(row) methods={...methods,...JSON.parse(row.value_json)}; } catch {}
    return json({paymentMethods:methods});
  }
  if (path === "admin/store-settings/payment-methods" && method === "PUT") {
    if (!await requirePermission(env,user,"payments","settings") && !await requirePermission(env,user,"settings","update")) return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request); if(!body||!body.paymentMethods) return json({error:"Configuração inválida."},400);
    const keys=["pix","credit_card","debit_card","boleto"], methods={};
    for(const key of keys) { if(typeof body.paymentMethods[key]!=="boolean") return json({error:`Informe habilitado/desabilitado para ${key}.`},400); methods[key]=body.paymentMethods[key]; }
    if(!Object.values(methods).some(Boolean)) return json({error:"Mantenha ao menos uma forma de pagamento habilitada."},400);
    await env.DB.prepare(`INSERT INTO store_settings(key,value_json,updated_at) VALUES('payment_methods',?,CURRENT_TIMESTAMP)
      ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json,updated_at=CURRENT_TIMESTAMP`).bind(JSON.stringify(methods)).run();
    await audit(env,user.id,"settings.payment_methods.update","store_settings","payment_methods",methods,request);
    return json({ok:true,paymentMethods:methods});
  }
  if (path === "admin/permissions" && method === "GET") {
    if (!await requirePermission(env,user,"roles","view")) return json({error:"Permissão insuficiente."},403);
    const {results=[]}=await env.DB.prepare("SELECT id,module,action,description FROM permissions ORDER BY module,action").all();
    return json({permissions:results});
  }
  if (path === "admin/roles" && method === "POST") {
    if (!await requirePermission(env,user,"roles","manage")) return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request), name=text(body?.name,80), description=text(body?.description,240);
    const permissionIds=Array.isArray(body?.permissionIds)?[...new Set(body.permissionIds.map(x=>text(x,80)))]:[];
    if(!name) return json({error:"Informe o nome do perfil."},400);
    const id=randomId();
    try {
      await env.DB.prepare("INSERT INTO roles(id,name,description,is_system) VALUES(?,?,?,0)").bind(id,name,description).run();
      for(const pid of permissionIds) await env.DB.prepare("INSERT OR IGNORE INTO role_permissions(role_id,permission_id) SELECT ?,id FROM permissions WHERE id=?").bind(id,pid).run();
      await audit(env,user.id,"role.create","role",id,{name,permissionCount:permissionIds.length},request);
      return json({ok:true,id},201);
    } catch(e) { return json({error:e.message?.includes("UNIQUE")?"Já existe um perfil com esse nome.":"Falha ao criar perfil."},400); }
  }
  const roleMatch=path.match(/^admin\/roles\/([a-f0-9-]+)$/i);
  if(roleMatch && method==="PUT") {
    if(!await requirePermission(env,user,"roles","manage")) return json({error:"Permissão insuficiente."},403);
    const id=roleMatch[1], body=await requireBody(request), name=text(body?.name,80), description=text(body?.description,240);
    const permissionIds=Array.isArray(body?.permissionIds)?[...new Set(body.permissionIds.map(x=>text(x,80)))]:[];
    const role=await env.DB.prepare("SELECT id,is_system FROM roles WHERE id=?").bind(id).first();
    if(!role) return json({error:"Perfil não encontrado."},404);
    if(role.is_system) return json({error:"O perfil protegido do Superadministrador não pode ser alterado."},403);
    if(!name) return json({error:"Informe o nome do perfil."},400);
    await env.DB.prepare("UPDATE roles SET name=?,description=? WHERE id=?").bind(name,description,id).run();
    await env.DB.prepare("DELETE FROM role_permissions WHERE role_id=?").bind(id).run();
    for(const pid of permissionIds) await env.DB.prepare("INSERT OR IGNORE INTO role_permissions(role_id,permission_id) SELECT ?,id FROM permissions WHERE id=?").bind(id,pid).run();
    await audit(env,user.id,"role.update","role",id,{name,permissionCount:permissionIds.length},request);
    return json({ok:true});
  }

  if (path === "admin/users" && method === "GET") {
    if (!await requirePermission(env,user,"users","view")) return json({error:"Permissão insuficiente."},403);
    const {results=[]}=await env.DB.prepare(`SELECT u.id,u.email,u.full_name,u.status,u.last_login_at,u.created_at,
      GROUP_CONCAT(r.name, ', ') AS roles,GROUP_CONCAT(r.id, ',') AS role_ids,
      MAX(CASE WHEN r.is_system=1 AND lower(trim(r.name))='superadministrador' THEN 1 ELSE 0 END) AS is_superadmin
      FROM admin_users u LEFT JOIN user_roles ur ON ur.user_id=u.id
      LEFT JOIN roles r ON r.id=ur.role_id GROUP BY u.id ORDER BY u.created_at DESC`).all();
    return json({users:results});
  }
  if (path === "admin/users" && method === "POST") {
    if (!await requirePermission(env,user,"users","create")) return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request);
    if (!body) return json({error:"JSON inválido."},400);
    const email=text(body.email,190).toLowerCase(), fullName=text(body.fullName,160), password=String(body.password||"");
    const roleId=text(body.roleId,80);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!fullName||password.length<12||!roleId)
      return json({error:"Informe nome, e-mail válido, senha de pelo menos 12 caracteres e perfil."},400);
    const role=await env.DB.prepare("SELECT id,is_system FROM roles WHERE id=?").bind(roleId).first();
    if (!role) return json({error:"Perfil não encontrado."},404);
    const actorIsSuper=await isSuperAdministrator(env,user.id);
    if(role.is_system && !actorIsSuper) return json({error:"Somente o Superadministrador pode atribuir o perfil de Superadministrador."},403);
    const id=randomId();
    try {
      await env.DB.batch([
        env.DB.prepare("INSERT INTO admin_users(id,email,full_name,password_hash,status,password_changed_at) VALUES(?,?,?,?, 'active',CURRENT_TIMESTAMP)")
          .bind(id,email,fullName,await passwordHash(password)),
        env.DB.prepare("INSERT INTO user_roles(user_id,role_id) VALUES(?,?)").bind(id,roleId)
      ]);
      await audit(env,user.id,"user.create","admin_user",id,{email,roleId},request);
      return json({ok:true,id},201);
    } catch(e) { return json({error:e.message?.includes("UNIQUE")?"Este e-mail já está cadastrado.":"Falha ao criar usuário."},400); }
  }
  const userMatch=path.match(/^admin\/users\/([a-f0-9-]+)$/i);
  if (userMatch && method === "PATCH") {
    if (!await requirePermission(env,user,"users","update")) return json({error:"Permissão insuficiente."},403);
    const id=userMatch[1], body=await requireBody(request);
    if (!body || id===user.id) return json({error:"Não é possível alterar a própria conta por esta rota."},400);
    const target=await env.DB.prepare(`SELECT u.id,MAX(CASE WHEN r.is_system=1 AND lower(trim(r.name))='superadministrador' THEN 1 ELSE 0 END) AS is_superadmin
      FROM admin_users u LEFT JOIN user_roles ur ON ur.user_id=u.id LEFT JOIN roles r ON r.id=ur.role_id
      WHERE u.id=? GROUP BY u.id`).bind(id).first();
    if(!target)return json({error:"Usuário não encontrado."},404);
    if(target.is_superadmin)return json({error:"A conta do Superadministrador é protegida e não pode ser bloqueada nem rebaixada por esta rotina."},403);
    const status=body.status===undefined?null:(["active","blocked","invited"].includes(body.status)?body.status:null);
    const roleId=body.roleId===undefined?null:text(body.roleId,80);
    if(body.status!==undefined&&!status)return json({error:"Status inválido."},400);
    if(body.roleId!==undefined&&!roleId)return json({error:"Selecione um perfil válido."},400);
    if(status){
      await env.DB.prepare("UPDATE admin_users SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(status,id).run();
      if(status!=="active")await env.DB.prepare("UPDATE admin_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE user_id=? AND revoked_at IS NULL").bind(id).run();
      await audit(env,user.id,"user.status.update","admin_user",id,{status},request);
    }
    if(roleId){
      const role=await env.DB.prepare("SELECT id,is_system,name FROM roles WHERE id=?").bind(roleId).first();
      if(!role)return json({error:"Perfil não encontrado."},404);
      if(role.is_system && !(await isSuperAdministrator(env,user.id)))return json({error:"Somente o Superadministrador pode atribuir esse perfil."},403);
      await env.DB.batch([
        env.DB.prepare("DELETE FROM user_roles WHERE user_id=?").bind(id),
        env.DB.prepare("INSERT INTO user_roles(user_id,role_id) VALUES(?,?)").bind(id,roleId)
      ]);
      await env.DB.prepare("UPDATE admin_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE user_id=? AND revoked_at IS NULL").bind(id).run();
      await audit(env,user.id,"user.role.update","admin_user",id,{roleId,roleName:role.name},request);
    }
    if(!status&&!roleId)return json({error:"Nenhuma alteração informada."},400);
    return json({ok:true});
  }
  if (path === "admin/roles" && method === "GET") {
    if (!await requirePermission(env,user,"roles","view")) return json({error:"Permissão insuficiente."},403);
    const {results=[]}=await env.DB.prepare(`SELECT r.id,r.name,r.description,r.is_system,
      GROUP_CONCAT(p.module || ':' || p.action, ', ') AS permissions, GROUP_CONCAT(p.id, ',') AS permission_ids
      FROM roles r LEFT JOIN role_permissions rp ON rp.role_id=r.id
      LEFT JOIN permissions p ON p.id=rp.permission_id GROUP BY r.id ORDER BY r.name`).all();
    return json({roles:results});
  }
  if (path === "admin/audit" && method === "GET") {
    if (!await requirePermission(env,user,"audit","view")) return json({error:"Permissão insuficiente."},403);
    const limit=Math.min(200,Math.max(1,Number(url.searchParams.get("limit")||100)));
    const {results=[]}=await env.DB.prepare(`SELECT a.id,a.action,a.entity_type,a.entity_id,a.details_json,a.created_at,u.email,u.full_name
      FROM audit_logs a LEFT JOIN admin_users u ON u.id=a.actor_user_id ORDER BY a.created_at DESC LIMIT ?`).bind(limit).all();
    return json({logs:results});
  }



  // V5.2.0 — Estoque: movimentações auditadas e saldo disponível protegido.
  if(path==="admin/inventory" && method==="GET"){
    if(!await requireBusinessPermission(env,user,"products","view")) return json({error:"Permissão insuficiente."},403);
    const q=text(url.searchParams.get("q"),120), like="%"+q+"%";
    const {results=[]}=await env.DB.prepare(`SELECT v.id AS variant_id,v.sku,v.variant_name,v.stock_quantity,v.reserved_quantity,v.minimum_stock,
      p.id AS product_id,p.name AS product_name,p.status AS product_status
      FROM product_variants v JOIN products p ON p.id=v.product_id
      WHERE (?='' OR p.name LIKE ? OR v.sku LIKE ?) ORDER BY p.name,v.sku LIMIT 500`).bind(q,like,like).all();
    return json({items:results,lowStock:results.filter(x=>Number(x.stock_quantity)-Number(x.reserved_quantity)<=Number(x.minimum_stock))});
  }
  if(path==="admin/inventory/movements" && method==="GET"){
    if(!await requireBusinessPermission(env,user,"products","view")) return json({error:"Permissão insuficiente."},403);
    const variantId=text(url.searchParams.get("variantId"),80);
    const {results=[]}=await env.DB.prepare(`SELECT m.id,m.variant_id,m.movement_type,m.quantity,m.reason,m.reference_id,m.created_at,
      v.sku,p.name AS product_name FROM inventory_movements m JOIN product_variants v ON v.id=m.variant_id
      JOIN products p ON p.id=v.product_id WHERE (?='' OR m.variant_id=?) ORDER BY m.created_at DESC LIMIT 300`).bind(variantId,variantId).all();
    return json({movements:results});
  }
  if(path==="admin/inventory/movements" && method==="POST"){
    if(!await requireBusinessPermission(env,user,"products","update")) return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request), variantId=text(body?.variantId,80), type=["entrada","venda","cancelamento","devolucao","ajuste","perda"].includes(body?.movementType)?body.movementType:null;
    const quantity=Math.floor(Number(body?.quantity)), reason=text(body?.reason,240);
    if(!variantId||!type||!Number.isSafeInteger(quantity)||quantity<=0||!reason) return json({error:"Informe produto/variante, tipo, quantidade positiva e justificativa."},400);
    const sign=type==="entrada"||type==="cancelamento"||type==="devolucao"?1:type==="ajuste"?(body.direction==="increase"?1:-1):-1;
    const variant=await env.DB.prepare("SELECT id,stock_quantity,reserved_quantity FROM product_variants WHERE id=?").bind(variantId).first();
    if(!variant)return json({error:"Variante não encontrada."},404);
    if(sign<0 && Number(variant.stock_quantity)-Number(variant.reserved_quantity)<quantity) return json({error:"Saldo disponível insuficiente para esta saída."},409);
    const movementId=randomId();
    const update=await env.DB.prepare("UPDATE product_variants SET stock_quantity=stock_quantity+? WHERE id=? AND stock_quantity+?>=reserved_quantity")
      .bind(sign*quantity,variantId,sign*quantity).run();
    if(!update.meta?.changes)return json({error:"Movimentação não permitida: o saldo ficaria abaixo da quantidade reservada."},409);
    try{
      await env.DB.prepare("INSERT INTO inventory_movements(variant_id,movement_type,quantity,reason,reference_id) VALUES(?,?,?,?,?)")
        .bind(variantId,type,sign*quantity,reason,text(body.referenceId,100)||movementId).run();
      await audit(env,user.id,"inventory.movement.create","product_variant",variantId,{movementType:type,quantity:sign*quantity,reason},request);
    }catch(error){
      await env.DB.prepare("UPDATE product_variants SET stock_quantity=? WHERE id=?").bind(variant.stock_quantity,variantId).run();
      throw error;
    }
    return json({ok:true,movementId,stockQuantity:Number(variant.stock_quantity)+sign*quantity},201);
  }

  // V5.2.0 — Relacionamento fornecedor/produto e ordens de compra.
  if(path==="admin/supplier-products" && method==="GET"){
    if(!await requireBusinessPermission(env,user,"suppliers","view")) return json({error:"Permissão insuficiente."},403);
    const supplierId=text(url.searchParams.get("supplierId"),80);
    const {results=[]}=await env.DB.prepare(`SELECT sp.*,s.name AS supplier_name,p.name AS product_name,v.sku
      FROM supplier_products sp JOIN suppliers s ON s.id=sp.supplier_id JOIN products p ON p.id=sp.product_id
      LEFT JOIN product_variants v ON v.id=sp.variant_id WHERE (?='' OR sp.supplier_id=?) ORDER BY s.name,p.name LIMIT 500`).bind(supplierId,supplierId).all();
    return json({items:results});
  }
  if(path==="admin/supplier-products" && method==="POST"){
    if(!await requireBusinessPermission(env,user,"suppliers","manage")) return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request), supplierId=text(body?.supplierId,80), productId=text(body?.productId,80), variantId=text(body?.variantId,80)||null;
    const cost=Math.round(Number(body?.unitCostCents)), lead=Math.floor(Number(body?.leadTimeDays||0));
    if(!supplierId||!productId||!Number.isSafeInteger(cost)||cost<0||!Number.isSafeInteger(lead)||lead<0) return json({error:"Informe fornecedor, produto, custo e prazo válidos."},400);
    const supplier=await env.DB.prepare("SELECT id FROM suppliers WHERE id=? AND status='active'").bind(supplierId).first();
    const product=await env.DB.prepare("SELECT id FROM products WHERE id=?").bind(productId).first();
    const variant=variantId?await env.DB.prepare("SELECT id,product_id FROM product_variants WHERE id=?").bind(variantId).first():null;
    if(!supplier||!product||(variantId&&(!variant||variant.product_id!==productId)))return json({error:"Fornecedor, produto ou variante inválidos/inativos."},400);
    const id=randomId();
    await env.DB.prepare("INSERT INTO supplier_products(id,supplier_id,product_id,variant_id,supplier_sku,unit_cost_cents,lead_time_days,is_preferred) VALUES(?,?,?,?,?,?,?,?)")
      .bind(id,supplierId,productId,variantId,text(body.supplierSku,100),cost,lead,body.isPreferred?1:0).run();
    await audit(env,user.id,"supplier.product.link","supplier_product",id,{supplierId,productId,variantId},request);
    return json({ok:true,id},201);
  }
  if(path==="admin/purchase-orders" && method==="GET"){
    if(!await requireBusinessPermission(env,user,"suppliers","view")) return json({error:"Permissão insuficiente."},403);
    const {results=[]}=await env.DB.prepare(`SELECT po.*,s.name AS supplier_name,
      (SELECT COUNT(*) FROM purchase_order_items i WHERE i.purchase_order_id=po.id) AS item_count
      FROM purchase_orders po JOIN suppliers s ON s.id=po.supplier_id ORDER BY po.created_at DESC LIMIT 300`).all();
    return json({purchaseOrders:results});
  }
  const purchaseDetailMatch=path.match(/^admin\/purchase-orders\/([a-f0-9-]+)$/i);
  if(purchaseDetailMatch && method==="GET"){
    if(!await requireBusinessPermission(env,user,"suppliers","view"))return json({error:"Permissão insuficiente."},403);
    const order=await env.DB.prepare("SELECT po.*,s.name AS supplier_name FROM purchase_orders po JOIN suppliers s ON s.id=po.supplier_id WHERE po.id=?").bind(purchaseDetailMatch[1]).first();
    if(!order)return json({error:"Ordem de compra não encontrada."},404);
    const {results=[]}=await env.DB.prepare("SELECT id,variant_id,description_snapshot,sku_snapshot,quantity_ordered,quantity_received,unit_cost_cents,total_cents FROM purchase_order_items WHERE purchase_order_id=?").bind(order.id).all();
    return json({purchaseOrder:order,items:results});
  }
  if(path==="admin/purchase-orders" && method==="POST"){
    if(!await requireBusinessPermission(env,user,"suppliers","manage")) return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request), supplierId=text(body?.supplierId,80), items=Array.isArray(body?.items)?body.items.slice(0,100):[];
    if(!supplierId||!items.length)return json({error:"Selecione o fornecedor e ao menos um item."},400);
    const supplier=await env.DB.prepare("SELECT id FROM suppliers WHERE id=? AND status='active'").bind(supplierId).first();
    if(!supplier)return json({error:"Fornecedor inexistente ou inativo."},400);
    let total=0;const normalized=[];
    for(const item of items){
      const variantId=text(item?.variantId,80), qty=Math.floor(Number(item?.quantity)), unit=Math.round(Number(item?.unitCostCents));
      if(!variantId||!Number.isSafeInteger(qty)||qty<=0||!Number.isSafeInteger(unit)||unit<0)return json({error:"Item de compra com quantidade ou custo inválido."},400);
      const variant=await env.DB.prepare("SELECT v.id,v.product_id,v.sku,p.name FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.id=?").bind(variantId).first();
      if(!variant)return json({error:"Uma das variantes selecionadas não existe."},400);
      const line=qty*unit;if(!Number.isSafeInteger(line)||!Number.isSafeInteger(total+line))return json({error:"Valor total da compra excede o limite permitido."},400);
      total+=line;normalized.push({variant,...{quantity:qty,unit,line}});
    }
    const id=randomId(), orderNumber="OC-"+new Date().toISOString().replace(/[-:TZ.]/g,"").slice(0,14)+"-"+id.slice(0,6).toUpperCase();
    const statements=[env.DB.prepare("INSERT INTO purchase_orders(id,order_number,supplier_id,status,expected_date,subtotal_cents,notes,created_by) VALUES(?,?,?,'draft',?,?,?,?)").bind(id,orderNumber,supplierId,text(body.expectedDate,10)||null,total,text(body.notes,1000),user.id)];
    for(const x of normalized)statements.push(env.DB.prepare("INSERT INTO purchase_order_items(id,purchase_order_id,product_id,variant_id,description_snapshot,sku_snapshot,quantity_ordered,unit_cost_cents,total_cents) VALUES(?,?,?,?,?,?,?,?,?)").bind(randomId(),id,x.variant.product_id,x.variant.id,x.variant.name,x.variant.sku,x.quantity,x.unit,x.line));
    await env.DB.batch(statements);await audit(env,user.id,"purchase_order.create","purchase_order",id,{orderNumber,supplierId,totalCents:total,itemCount:normalized.length},request);
    return json({ok:true,id,orderNumber,totalCents:total},201);
  }
  const purchaseMatch=path.match(/^admin\/purchase-orders\/([a-f0-9-]+)\/(order|receive|cancel)$/i);
  if(purchaseMatch && method==="POST"){
    if(!await requireBusinessPermission(env,user,"suppliers","manage")) return json({error:"Permissão insuficiente."},403);
    const id=purchaseMatch[1], action=purchaseMatch[2], order=await env.DB.prepare("SELECT id,status FROM purchase_orders WHERE id=?").bind(id).first();
    if(!order)return json({error:"Ordem de compra não encontrada."},404);
    if(action==="order"){
      if(order.status!=="draft")return json({error:"Somente ordens em rascunho podem ser enviadas."},409);
      await env.DB.prepare("UPDATE purchase_orders SET status='ordered',ordered_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(id).run();
    }else if(action==="cancel"){
      if(["received","cancelled"].includes(order.status))return json({error:"Esta ordem não pode ser cancelada."},409);
      await env.DB.prepare("UPDATE purchase_orders SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(id).run();
    }else{
      if(!["ordered","partially_received"].includes(order.status))return json({error:"A ordem precisa estar enviada para receber mercadoria."},409);
      const body=await requireBody(request), receipts=Array.isArray(body?.items)?body.items:[];
      if(!receipts.length)return json({error:"Informe as quantidades recebidas por item."},400);
      const statements=[], receivedTotal=await env.DB.prepare("SELECT COUNT(*) AS n FROM purchase_order_items WHERE purchase_order_id=?").bind(id).first();
      if(receipts.length>Number(receivedTotal?.n||0))return json({error:"Itens recebidos inválidos."},400);
      for(const receipt of receipts){
        const itemId=text(receipt?.itemId,80), qty=Math.floor(Number(receipt?.quantity));
        if(!itemId||!Number.isSafeInteger(qty)||qty<=0)return json({error:"Quantidade recebida inválida."},400);
        const item=await env.DB.prepare("SELECT id,variant_id,quantity_ordered,quantity_received FROM purchase_order_items WHERE id=? AND purchase_order_id=?").bind(itemId,id).first();
        if(!item||qty>Number(item.quantity_ordered)-Number(item.quantity_received))return json({error:"Quantidade recebida excede o saldo da ordem."},409);
        statements.push(env.DB.prepare("UPDATE purchase_order_items SET quantity_received=quantity_received+? WHERE id=?").bind(qty,itemId));
        statements.push(env.DB.prepare("UPDATE product_variants SET stock_quantity=stock_quantity+? WHERE id=?").bind(qty,item.variant_id));
        statements.push(env.DB.prepare("INSERT INTO inventory_movements(variant_id,movement_type,quantity,reason,reference_id) VALUES(?,'entrada',?,'Recebimento de ordem de compra',?)").bind(item.variant_id,qty,id));
      }
      await env.DB.batch(statements);
      const remaining=await env.DB.prepare("SELECT SUM(quantity_ordered-quantity_received) AS pending FROM purchase_order_items WHERE purchase_order_id=?").bind(id).first();
      const status=Number(remaining?.pending||0)===0?"received":"partially_received";
      await env.DB.prepare("UPDATE purchase_orders SET status=?,received_at=CASE WHEN ?='received' THEN CURRENT_TIMESTAMP ELSE received_at END,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(status,status,id).run();
    }
    await audit(env,user.id,"purchase_order."+action,"purchase_order",id,{},request);
    return json({ok:true});
  }

  // V5.2.0 — Gestão de parceiros e ciclo de entregas (sem liberar cadastro público).
  if(path==="admin/partners" && method==="GET"){
    if(!await requireBusinessPermission(env,user,"partners","view"))return json({error:"Permissão insuficiente."},403);
    const q=text(url.searchParams.get("q"),120), status=text(url.searchParams.get("status"),40), like="%"+q+"%";
    const {results=[]}=await env.DB.prepare("SELECT id,partner_category,person_type,full_name,company_name,email,phone,city,state,status,registration_source,created_at FROM partners WHERE (?='' OR full_name LIKE ? OR company_name LIKE ? OR email LIKE ? OR phone LIKE ?) AND (?='' OR status=?) ORDER BY created_at DESC LIMIT 500").bind(q,like,like,like,like,status,status).all();
    return json({partners:results});
  }
  if(path==="admin/partners" && method==="POST"){
    if(!await requireBusinessPermission(env,user,"partners","manage"))return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request), category=["transport_company","motoboy","taxi","private_driver","supplier","service_provider"].includes(body?.partnerCategory)?body.partnerCategory:null;
    const personType=["individual","company"].includes(body?.personType)?body.personType:null, name=text(body?.fullName,180), email=text(body?.email,190).toLowerCase(), phone=text(body?.phone,40);
    if(!category||!personType||!name||!/^\S+@\S+\.\S+$/.test(email)||!phone)return json({error:"Informe categoria, tipo, nome, e-mail e telefone válidos."},400);
    const id=randomId();await env.DB.prepare("INSERT INTO partners(id,partner_category,person_type,full_name,company_name,email,phone,city,state,status,registration_source) VALUES(?,?,?,?,?,?,?,?,?,'pending_review','admin')").bind(id,category,personType,name,text(body.companyName,180),email,phone,text(body.city,100),text(body.state,2).toUpperCase()).run();
    await audit(env,user.id,"partner.create","partner",id,{category,status:"pending_review"},request);
    return json({ok:true,id},201);
  }
  const partnerMatch=path.match(/^admin\/partners\/([a-f0-9-]+)\/(approve|reject|suspend)$/i);
  if(partnerMatch && method==="PATCH"){
    if(!await requireBusinessPermission(env,user,"partners","review"))return json({error:"Permissão insuficiente."},403);
    const id=partnerMatch[1],action=partnerMatch[2],body=await requireBody(request),partner=await env.DB.prepare("SELECT id,status FROM partners WHERE id=?").bind(id).first();
    if(!partner)return json({error:"Parceiro não encontrado."},404);
    if(action==="approve"){
      const documents=await env.DB.prepare("SELECT COUNT(*) AS total,SUM(CASE WHEN status='approved' THEN 1 ELSE 0 END) AS approved FROM partner_documents WHERE partner_id=?").bind(id).first();
      if(Number(documents?.total||0)===0||Number(documents?.approved||0)!==Number(documents?.total||0))return json({error:"A aprovação exige documentos cadastrados e todos aprovados pela análise administrativa."},409);
      await env.DB.prepare("UPDATE partners SET status='approved',approved_at=CURRENT_TIMESTAMP,approved_by=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(user.id,id).run();
    }else if(action==="reject"){
      const reason=text(body?.reason,500);if(!reason)return json({error:"Informe o motivo da reprovação."},400);
      await env.DB.prepare("UPDATE partners SET status='rejected',rejected_at=CURRENT_TIMESTAMP,rejected_by=?,rejection_reason=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(user.id,reason,id).run();
    }else{
      await env.DB.prepare("UPDATE partners SET status='suspended',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(id).run();
    }
    await audit(env,user.id,"partner."+action,"partner",id,{previousStatus:partner.status},request);
    return json({ok:true});
  }

  // V5.2.0 — Contas financeiras e painel de caixa gerencial.
  if(path==="admin/finance/accounts" && method==="GET"){
    if(!await requireBusinessPermission(env,user,"finance","view"))return json({error:"Permissão insuficiente."},403);
    const {results=[]}=await env.DB.prepare("SELECT id,name,account_type,opening_balance_cents,active FROM financial_accounts ORDER BY name").all();
    return json({accounts:results});
  }
  if(path==="admin/finance/accounts" && method==="POST"){
    if(!await requireBusinessPermission(env,user,"finance","manage"))return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request),name=text(body?.name,120),type=["cash","bank","payment_gateway","wallet","other"].includes(body?.accountType)?body.accountType:null,balance=Math.round(Number(body?.openingBalanceCents||0));
    if(!name||!type||!Number.isSafeInteger(balance))return json({error:"Informe nome, tipo e saldo inicial válido."},400);
    const id=randomId();await env.DB.prepare("INSERT INTO financial_accounts(id,name,account_type,opening_balance_cents) VALUES(?,?,?,?)").bind(id,name,type,balance).run();
    await audit(env,user.id,"finance.account.create","financial_account",id,{name,type},request);return json({ok:true,id},201);
  }

  // V5.2.0 — Fornecedores: operações reais protegidas por permissão e auditoria.
  if(path==="admin/suppliers" && method==="GET"){
    if(!await requireBusinessPermission(env,user,"suppliers","view")) return json({error:"Permissão insuficiente."},403);
    const q=text(url.searchParams.get("q"),120), like="%"+q+"%";
    const {results=[]}=await env.DB.prepare("SELECT id,supplier_type,supplier_kind,country_code,default_currency,fulfillment_mode,name,legal_name,trade_name,contact_name,email,phone,city,state,status,created_at,updated_at FROM suppliers WHERE (?='' OR name LIKE ? OR legal_name LIKE ? OR trade_name LIKE ? OR email LIKE ? OR phone LIKE ?) ORDER BY name LIMIT 500").bind(q,like,like,like,like,like).all();
    return json({suppliers:results});
  }
  if(path==="admin/suppliers" && method==="POST"){
    if(!await requireBusinessPermission(env,user,"suppliers","manage")) return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request), name=text(body?.name,180), supplierType=["individual","company"].includes(body?.supplierType)?body.supplierType:null;
    const email=text(body?.email,190).toLowerCase(), phone=text(body?.phone,40);
    if(!name||!supplierType||(!email&&!phone)) return json({error:"Informe nome, tipo e ao menos um contato (e-mail ou telefone)."},400);
    const id=randomId(), status=["active","inactive","blocked"].includes(body?.status)?body.status:"pending";
    const supplierKind=["traditional","dropshipping","hybrid"].includes(body?.supplierKind)?body.supplierKind:"traditional";
    const countryCode=/^[A-Z]{2}$/.test(text(body?.countryCode,2).toUpperCase())?text(body.countryCode,2).toUpperCase():"BR";
    const currency=/^[A-Z]{3}$/.test(text(body?.defaultCurrency,3).toUpperCase())?text(body.defaultCurrency,3).toUpperCase():"BRL";
    const fulfillmentMode=["manual","api"].includes(body?.fulfillmentMode)?body.fulfillmentMode:"manual";
    try{
      const supplierInsert=env.DB.prepare("INSERT INTO suppliers(id,supplier_type,supplier_kind,country_code,default_currency,fulfillment_mode,name,legal_name,trade_name,contact_name,email,phone,postal_code,street,number,complement,district,city,state,status,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(id,supplierType,supplierKind,countryCode,currency,fulfillmentMode,name,text(body.legalName,180),text(body.tradeName,180),text(body.contactName,160),email,phone,text(body.postalCode,9),text(body.street,180),text(body.number,30),text(body.complement,100),text(body.district,100),text(body.city,100),text(body.state,2).toUpperCase(),status,text(body.notes,2000));
      const auditInsert=env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id,details_json,ip_hash) VALUES(?,?,?,?,?,?,?)")
        .bind(randomId(),user.id,"supplier.create","supplier",id,JSON.stringify({name,status}),await ipHash(request));
      await env.DB.batch([supplierInsert,auditInsert]);
      return json({ok:true,id},201);
    }catch(error){
      console.error("[WOG V5.3.0] Falha ao cadastrar fornecedor no D1:",{message:error?.message||String(error),stack:error?.stack||null});
      return json({error:"Não foi possível gravar o fornecedor no banco de homologação. Consulte os logs da API.",code:"SUPPLIER_CREATE_FAILED"},500);
    }
  }
  const supplierMatch=path.match(/^admin\/suppliers\/([a-f0-9-]+)$/i);
  if(supplierMatch && method==="GET"){
    if(!await requireBusinessPermission(env,user,"suppliers","view")) return json({error:"Permissão insuficiente."},403);
    const supplier=await env.DB.prepare("SELECT id,supplier_type,supplier_kind,country_code,default_currency,fulfillment_mode,name,legal_name,trade_name,contact_name,email,phone,postal_code,street,number,complement,district,city,state,status,notes,created_at,updated_at FROM suppliers WHERE id=?").bind(supplierMatch[1]).first();
    if(!supplier)return json({error:"Fornecedor não encontrado."},404);
    return json({supplier});
  }
  if(supplierMatch && method==="PUT"){
    if(!await requireBusinessPermission(env,user,"suppliers","manage")) return json({error:"Permissão insuficiente."},403);
    const id=supplierMatch[1], body=await requireBody(request), name=text(body?.name,180), supplierType=["individual","company"].includes(body?.supplierType)?body.supplierType:null;
    if(!name||!supplierType) return json({error:"Informe nome e tipo de fornecedor."},400);
    const status=["pending","active","inactive","blocked"].includes(body.status)?body.status:"pending";
    const supplierKind=["traditional","dropshipping","hybrid"].includes(body.supplierKind)?body.supplierKind:"traditional";
    const countryCode=/^[A-Z]{2}$/.test(text(body.countryCode,2).toUpperCase())?text(body.countryCode,2).toUpperCase():"BR";
    const currency=/^[A-Z]{3}$/.test(text(body.defaultCurrency,3).toUpperCase())?text(body.defaultCurrency,3).toUpperCase():"BRL";
    const fulfillmentMode=["manual","api"].includes(body.fulfillmentMode)?body.fulfillmentMode:"manual";
    const result=await env.DB.prepare("UPDATE suppliers SET supplier_type=?,supplier_kind=?,country_code=?,default_currency=?,fulfillment_mode=?,name=?,legal_name=?,trade_name=?,contact_name=?,email=?,phone=?,postal_code=?,street=?,number=?,complement=?,district=?,city=?,state=?,status=?,notes=?,updated_at=CURRENT_TIMESTAMP WHERE id=?")
      .bind(supplierType,supplierKind,countryCode,currency,fulfillmentMode,name,text(body.legalName,180),text(body.tradeName,180),text(body.contactName,160),text(body.email,190).toLowerCase(),text(body.phone,40),text(body.postalCode,9),text(body.street,180),text(body.number,30),text(body.complement,100),text(body.district,100),text(body.city,100),text(body.state,2).toUpperCase(),status,text(body.notes,2000),id).run();
    if(!result.meta?.changes)return json({error:"Fornecedor não encontrado."},404);
    await audit(env,user.id,"supplier.update","supplier",id,{name,status},request);
    return json({ok:true});
  }
  if(supplierMatch && method==="DELETE"){
    if(!await requireBusinessPermission(env,user,"suppliers","manage")) return json({error:"Permissão insuficiente."},403);
    const result=await env.DB.prepare("UPDATE suppliers SET status='inactive',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(supplierMatch[1]).run();
    if(!result.meta?.changes)return json({error:"Fornecedor não encontrado."},404);
    await audit(env,user.id,"supplier.deactivate","supplier",supplierMatch[1],{},request);
    return json({ok:true});
  }

  // Cotação cambial USD/BRL para formação de preço de importação CJ.
  if(path==="admin/exchange-rates/usd-brl" && method==="GET"){
    if(!await requireBusinessPermission(env,user,"supplier_integrations","view")) return json({error:"Permissão insuficiente."},403);
    const providers=[
      {name:"AwesomeAPI",url:"https://economia.awesomeapi.com.br/json/last/USD-BRL",read:data=>({rate:Number(data?.USDBRL?.bid),quotedAt:data?.USDBRL?.create_date||null})},
      {name:"Frankfurter / Banco Central Europeu",url:"https://open.er-api.com/v6/latest/USD",read:data=>({rate:Number(data?.rates?.BRL),quotedAt:data?.time_last_update_utc||null})}
    ];
    for(const provider of providers){
      try{
        const response=await fetch(provider.url,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(7000)});
        if(!response.ok)continue;
        const quote=provider.read(await response.json());
        if(Number.isFinite(quote.rate)&&quote.rate>0)
          return json({currency:"USD/BRL",rate:quote.rate,source:provider.name,quotedAt:quote.quotedAt});
      }catch{}
    }
    return json({error:"Fontes cambiais indisponíveis no momento. Informe a cotação manualmente."},502);
  }

  // WOG V5.3.0 — Integrações e operação de dropshipping.
  if(path==="admin/supplier-integrations" && method==="GET"){
    if(!await requireBusinessPermission(env,user,"supplier_integrations","view")) return json({error:"Permissão insuficiente."},403);
    const {results=[]}=await env.DB.prepare(`SELECT i.id,i.supplier_id,i.provider_code,i.connector_key,i.commercial_status,i.catalog_access,
      i.order_submission_mode,i.fulfillment_mode,i.contract_reference,i.last_catalog_sync_at,
      i.environment,i.status,i.external_account_id,i.credential_binding_name,i.webhook_secret_binding_name,
      i.last_success_at,i.last_error_code,i.last_error_at,i.created_at,i.updated_at,s.name AS supplier_name
      FROM supplier_integrations i JOIN suppliers s ON s.id=i.supplier_id
      ORDER BY s.name,i.provider_code`).all();
    return json({integrations:results});
  }
  if(path==="admin/supplier-integrations" && method==="POST"){
    if(!await requireBusinessPermission(env,user,"supplier_integrations","manage")) return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request),supplierId=text(body?.supplierId,80);
    const connectorKey=["cj_dropshipping","dropify","dslite","agis","mirao","oderco","custom"].includes(body?.connectorKey)?body.connectorKey:
      (["cj_dropshipping","dropify"].includes(body?.providerCode)?body.providerCode:"custom");
    const provider=connectorKey==="cj_dropshipping"?"cj_dropshipping":connectorKey==="dropify"?"dropify":"custom";
    const environment=["sandbox","production"].includes(body?.environment)?body.environment:"sandbox";
    if(!supplierId)return json({error:"Selecione um fornecedor válido."},400);
    const supplier=await env.DB.prepare("SELECT id,status FROM suppliers WHERE id=?").bind(supplierId).first();
    if(!supplier||supplier.status!=="active")return json({error:"O fornecedor precisa estar cadastrado e ativo."},400);
    const status=connectorKey==="dropify"?"awaiting_access":"awaiting_credentials";
    const bindings={cj_dropshipping:"CJ_DROPSHIPPING_API_KEY",dropify:"DROPIFY_API_CREDENTIAL",dslite:"DSLITE_API_TOKEN",agis:"AGIS_WEBSERVICE_TOKEN",mirao:"MIRAO_API_TOKEN",oderco:"ODERCO_API_TOKEN",all_nations:"ALLNATIONS_API_TOKEN",custom:"WOG_CUSTOM_SUPPLIER_API_CREDENTIAL"};
    const binding=bindings[connectorKey];
    const existing=await env.DB.prepare("SELECT id FROM supplier_integrations WHERE supplier_id=? AND provider_code=?").bind(supplierId,provider).first();
    if(existing){
      await env.DB.prepare("UPDATE supplier_integrations SET connector_key=?,environment=?,status=CASE WHEN status='connected' THEN status ELSE ? END,credential_binding_name=?,updated_at=CURRENT_TIMESTAMP WHERE id=?")
        .bind(connectorKey,environment,status,binding,existing.id).run();
      await audit(env,user.id,"supplier.integration.update","supplier_integration",existing.id,{provider,connectorKey,environment},request);
      return json({ok:true,id:existing.id,existing:true,status,connectorKey,secretBinding:binding},200);
    }
    const id=randomId();
    await env.DB.prepare("INSERT INTO supplier_integrations(id,supplier_id,provider_code,connector_key,environment,status,credential_binding_name) VALUES(?,?,?,?,?,?,?)")
      .bind(id,supplierId,provider,connectorKey,environment,status,binding).run();
    await audit(env,user.id,"supplier.integration.create","supplier_integration",id,{provider,connectorKey,environment,status},request);
    await audit(env,user.id,"supplier.integration.create","supplier_integration",id,{provider,environment,status},request);
    return json({ok:true,id,status},201);
  }

  const supplierIntegrationTestMatch=path.match(/^admin\/supplier-integrations\/([a-f0-9-]+)\/test$/i);
  if(supplierIntegrationTestMatch && method==="POST"){
    if(!await requireBusinessPermission(env,user,"supplier_integrations","manage")) return json({error:"Permissão insuficiente."},403);
    const id=supplierIntegrationTestMatch[1];
    const integration=await env.DB.prepare("SELECT i.id,i.provider_code,i.environment FROM supplier_integrations i WHERE i.id=?").bind(id).first();
    if(!integration)return json({error:"Integração não encontrada."},404);
    if(integration.provider_code!=="cj_dropshipping")return json({error:"Teste automático disponível somente para CJdropshipping."},409);
    const apiKey=String(env.CJ_DROPSHIPPING_API_KEY||"").trim();
    if(!apiKey)return json({error:"Secret CJ_DROPSHIPPING_API_KEY não configurado no ambiente Preview."},503);
    const runId=randomId();
    await env.DB.prepare("INSERT INTO supplier_sync_runs(id,integration_id,sync_type,status,started_at) VALUES(?,?,?,'running',CURRENT_TIMESTAMP)").bind(runId,id,"catalog").run();
    try{
      const authResponse=await fetch("https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({apiKey})});
      const auth=await authResponse.json().catch(()=>null);
      const token=String(auth?.data?.accessToken||"");
      if(!authResponse.ok||auth?.success!==true||!token)throw new Error("CJ_AUTH_"+String(auth?.code||authResponse.status));
      const probeResponse=await fetch("https://developers.cjdropshipping.com/api2.0/v1/product/getCategory",{headers:{"CJ-Access-Token":token}});
      const probe=await probeResponse.json().catch(()=>null);
      // product.getCategory documenta code=200 e result=true; não exige success.
      if(!probeResponse.ok||Number(probe?.code)!==200||probe?.result!==true)throw new Error("CJ_API_"+String(probe?.code||probeResponse.status));
      const count=Array.isArray(probe.data)?probe.data.length:0;
      await env.DB.prepare("UPDATE supplier_integrations SET status='connected',external_account_id=?,last_success_at=CURRENT_TIMESTAMP,last_error_code=NULL,last_error_at=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(String(auth?.data?.openId||""),id).run();
      await env.DB.prepare("UPDATE supplier_sync_runs SET status='succeeded',items_seen=?,items_updated=0,finished_at=CURRENT_TIMESTAMP WHERE id=?").bind(count,runId).run();
      await audit(env,user.id,"supplier.integration.test","supplier_integration",id,{provider:"cj_dropshipping",environment:integration.environment,probe:"product.getCategory",categoryCount:count},request);
      return json({ok:true,status:"connected",categoryCount:count,runId});
    }catch(error){
      const errorCode=String(error?.message||"CJ_CONNECTION_FAILED").slice(0,80);
      await env.DB.prepare("UPDATE supplier_integrations SET status='error',last_error_code=?,last_error_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(errorCode,id).run();
      await env.DB.prepare("UPDATE supplier_sync_runs SET status='failed',error_code=?,finished_at=CURRENT_TIMESTAMP WHERE id=?").bind(errorCode,runId).run();
      await audit(env,user.id,"supplier.integration.test.failed","supplier_integration",id,{provider:"cj_dropshipping",errorCode},request);
      console.error("[WOG V5.3.0] CJ connection test failed:",{integrationId:id,errorCode});
      return json({error:"Falha na autenticação ou consulta da API CJ. Confira a Secret do Preview e a chave na conta CJ.",code:errorCode},502);
    }
  }
  const supplierInventorySyncMatch=path.match(/^admin\/supplier-integrations\/([a-f0-9-]+)\/sync-inventory$/i);
  if(supplierInventorySyncMatch && method==="POST"){
    if(!await requireBusinessPermission(env,user,"supplier_integrations","manage")) return json({error:"Permissão insuficiente."},403);
    const integrationId=supplierInventorySyncMatch[1];
    const integration=await env.DB.prepare("SELECT id,supplier_id,provider_code,status FROM supplier_integrations WHERE id=?").bind(integrationId).first();
    if(!integration)return json({error:"Integração não encontrada."},404);
    if(integration.provider_code!=="cj_dropshipping"||integration.status!=="connected")return json({error:"A sincronização exige uma integração CJ conectada."},409);
    const apiKey=String(env.CJ_DROPSHIPPING_API_KEY||"").trim();
    if(!apiKey)return json({error:"Secret CJ_DROPSHIPPING_API_KEY não configurado no ambiente Preview."},503);
    const runId=randomId();
    await env.DB.prepare("INSERT INTO supplier_sync_runs(id,integration_id,sync_type,status,started_at) VALUES(?,?,?,'running',CURRENT_TIMESTAMP)").bind(runId,integrationId,"inventory").run();
    let itemsSeen=0,itemsUpdated=0,failedProducts=0;
    const errors=[];
    try{
      const authResponse=await fetch("https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({apiKey})});
      const auth=await authResponse.json().catch(()=>null),token=String(auth?.data?.accessToken||"");
      if(!authResponse.ok||auth?.success!==true||!token)throw new Error("CJ_AUTH_"+String(auth?.code||authResponse.status));
      const {results:linked=[]}=await env.DB.prepare(`SELECT sp.id AS supplier_product_id,sp.external_product_id,sp.external_variant_id,sp.currency,sp.unit_cost_cents,sp.min_stock_buffer,pv.attributes_json
        FROM supplier_products sp LEFT JOIN product_variants pv ON pv.id=sp.variant_id
        WHERE sp.supplier_id=? AND sp.external_product_id IS NOT NULL AND sp.external_variant_id IS NOT NULL
        ORDER BY COALESCE(sp.last_stock_sync_at,'') ASC LIMIT 100`).bind(integration.supplier_id).all();
      const groups=new Map();
      for(const item of linked){if(!groups.has(item.external_product_id))groups.set(item.external_product_id,[]);groups.get(item.external_product_id).push(item);}
      const productIds=[...groups.keys()].slice(0,20);
      for(const productId of productIds){
        const productLinks=groups.get(productId)||[];
        itemsSeen+=productLinks.length;
        try{
          const response=await fetch("https://developers.cjdropshipping.com/api2.0/v1/product/productDetail/query",{method:"POST",headers:{"CJ-Access-Token":token,"Content-Type":"application/json"},body:JSON.stringify({id:productId})});
          const detail=await response.json().catch(()=>null);
          if(!response.ok||(detail?.result!==true&&detail?.success!==true))throw new Error("CJ_DETAIL_"+String(detail?.code||response.status));
          const product=detail?.data||{};
          const variants=Array.isArray(product.variants)?product.variants:(Array.isArray(product.stanProducts)?product.stanProducts:[]);
          const inventoryRows=Array.isArray(product.variantInventory)?product.variantInventory:[];
          for(const item of productLinks){
            let attributes={};try{attributes=JSON.parse(item.attributes_json||"{}")||{};}catch{}
            const originCountryCode=String(attributes.originCountryCode||"").toUpperCase();
            const variant=variants.find(v=>String(v.vid||v.id||"")===String(item.external_variant_id));
            if(!variant||!/^[A-Z]{2}$/.test(originCountryCode)){
              failedProducts++;errors.push({productId,variantId:item.external_variant_id,code:!variant?"VARIANT_NOT_RETURNED":"ORIGIN_NOT_RECORDED"});
              await env.DB.prepare("UPDATE supplier_products SET sync_status='stale' WHERE id=?").bind(item.supplier_product_id).run();continue;
            }
            const fallbackInventory=inventoryRows.find(x=>String(x.vid||"")===String(item.external_variant_id))?.inventory;
            const inventory=Array.isArray(variant.inventories)?variant.inventories:(Array.isArray(fallbackInventory)?fallbackInventory:[]);
            const stockRow=inventory.find(x=>String(x.countryCode||"").toUpperCase()===originCountryCode);
            const rawQuantity=stockRow?.totalInventory??stockRow?.inventory,quantity=Number(rawQuantity);
            if(!stockRow||!Number.isFinite(quantity)||quantity<0){
              failedProducts++;errors.push({productId,variantId:item.external_variant_id,code:"INVENTORY_NOT_CONFIRMED",originCountryCode});
              await env.DB.prepare("UPDATE supplier_products SET sync_status='stale' WHERE id=?").bind(item.supplier_product_id).run();continue;
            }
            const safeQuantity=Math.floor(quantity),buffer=Math.max(0,Number(item.min_stock_buffer)||0),availability=safeQuantity>buffer?"in_stock":"out_of_stock";
            await env.DB.batch([
              env.DB.prepare("UPDATE supplier_products SET supplier_stock_quantity=?,supplier_stock_status=?,last_stock_sync_at=CURRENT_TIMESTAMP,sync_status='ok' WHERE id=?").bind(safeQuantity,availability,item.supplier_product_id),
              env.DB.prepare("INSERT INTO supplier_inventory_snapshots(id,supplier_product_id,quantity,availability,unit_cost_cents,currency,source_updated_at) VALUES(?,?,?,?,?,?,?)")
                .bind(randomId(),item.supplier_product_id,safeQuantity,availability,item.unit_cost_cents??null,item.currency||"USD",text(stockRow.updatedAt||stockRow.updateTime,80)||null)
            ]);
            itemsUpdated++;
          }
        }catch(error){
          failedProducts+=productLinks.length;
          const code=String(error?.message||"CJ_INVENTORY_FAILED").slice(0,80);errors.push({productId,code});
          for(const item of productLinks)await env.DB.prepare("UPDATE supplier_products SET sync_status='error' WHERE id=?").bind(item.supplier_product_id).run();
        }
      }
      const omitted=Math.max(0,groups.size-productIds.length),status=failedProducts||omitted?"partial":"succeeded";
      await env.DB.prepare("UPDATE supplier_sync_runs SET status=?,items_seen=?,items_updated=?,error_code=?,finished_at=CURRENT_TIMESTAMP WHERE id=?")
        .bind(status,itemsSeen,itemsUpdated,errors.length?String(errors[0].code||"PARTIAL").slice(0,80):omitted?"BATCH_LIMIT":"",runId).run();
      await env.DB.prepare("UPDATE supplier_integrations SET last_success_at=CURRENT_TIMESTAMP,last_error_code=?,last_error_at=CASE WHEN ? THEN CURRENT_TIMESTAMP ELSE last_error_at END,updated_at=CURRENT_TIMESTAMP WHERE id=?")
        .bind(failedProducts?String(errors[0]?.code||"CJ_INVENTORY_PARTIAL").slice(0,80):null,failedProducts?1:0,integrationId).run();
      await audit(env,user.id,"supplier.inventory.sync","supplier_integration",integrationId,{provider:"cj_dropshipping",runId,itemsSeen,itemsUpdated,failedProducts,productsProcessed:productIds.length,productsPending:omitted},request);
      return json({ok:true,runId,status,itemsSeen,itemsUpdated,failedProducts,productsProcessed:productIds.length,productsPending:omitted,
        message:"Sincronização concluída sem alterar o estoque local ou ativar produtos. "+itemsUpdated+" vínculo(s) atualizado(s); "+failedProducts+" com pendência."});
    }catch(error){
      const errorCode=String(error?.message||"CJ_INVENTORY_SYNC_FAILED").slice(0,80);
      await env.DB.prepare("UPDATE supplier_sync_runs SET status='failed',error_code=?,finished_at=CURRENT_TIMESTAMP WHERE id=?").bind(errorCode,runId).run();
      await audit(env,user.id,"supplier.inventory.sync.failed","supplier_integration",integrationId,{provider:"cj_dropshipping",runId,errorCode},request);
      console.error("[WOG V5.3.0] CJ inventory sync failed:",{integrationId,errorCode});
      return json({error:"Falha na sincronização de estoque remoto CJ. O estoque local e o status comercial não foram alterados.",code:errorCode},502);
    }
  }
  const supplierCatalogMatch=path.match(/^admin\/supplier-integrations\/([a-f0-9-]+)\/catalog$/i);
  if(supplierCatalogMatch && method==="GET"){
    if(!await requireBusinessPermission(env,user,"supplier_integrations","view")) return json({error:"Permissão insuficiente."},403);
    const id=supplierCatalogMatch[1],integration=await env.DB.prepare("SELECT id,provider_code,status FROM supplier_integrations WHERE id=?").bind(id).first();
    if(!integration)return json({error:"Integração não encontrada."},404);
    if(integration.provider_code!=="cj_dropshipping")return json({error:"Consulta de catálogo disponível somente para CJdropshipping."},409);
    if(integration.status!=="connected")return json({error:"Teste a conexão CJ antes de consultar o catálogo."},409);
    const apiKey=String(env.CJ_DROPSHIPPING_API_KEY||"").trim();
    if(!apiKey)return json({error:"Secret CJ_DROPSHIPPING_API_KEY não configurado no ambiente Preview."},503);
    const page=Math.max(1,Math.min(1000,Number(url.searchParams.get("page")||1)));
    const size=Math.max(1,Math.min(100,Number(url.searchParams.get("size")||20)));
    const keyword=text(url.searchParams.get("q"),200);
    // A consulta padrão é global. countryCode é opcional porque, quando fixado em BR,
    // a CJ retorna somente produtos com inventário no Brasil e pode ocultar o catálogo global.
    const params=new URLSearchParams({page:String(page),size:String(size)});
    if(keyword)params.set("keyWord",keyword);
    const countryCode=text(url.searchParams.get("countryCode"),2).toUpperCase();
    if(/^[A-Z]{2}$/.test(countryCode))params.set("countryCode",countryCode);
    try{
      const authResponse=await fetch("https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({apiKey})});
      const auth=await authResponse.json().catch(()=>null);
      const token=String(auth?.data?.accessToken||"");
      if(!authResponse.ok||auth?.success!==true||!token)throw new Error("CJ_AUTH_"+String(auth?.code||authResponse.status));
      const response=await fetch("https://developers.cjdropshipping.com/api2.0/v1/product/listV2?"+params.toString(),{headers:{"CJ-Access-Token":token}});
      const result=await response.json().catch(()=>null);
      // A documentação CJ V2 usa result:true; algumas respostas também expõem success:true.
      if(!response.ok||(result?.result!==true&&result?.success!==true))throw new Error("CJ_CATALOG_"+String(result?.code||response.status));
      const rawContent=result?.data?.content;
      const contents=Array.isArray(rawContent)?rawContent:(rawContent&&typeof rawContent==="object"?[rawContent]:[]);
      const rawProducts=contents.flatMap(group=>Array.isArray(group?.productList)?group.productList:(group?.id||group?.pid?[group]:[]));
      const products=rawProducts.map(p=>{
        const rawPrice=p.nowPrice??p.discountPrice??p.sellPrice??0;
        const rawStock=p.warehouseInventoryNum??p.totalVerifiedInventory??0;
        const price=Number(rawPrice),stock=Number(rawStock);
        return {
          externalProductId:text(p.id||p.pid,200),
          sku:text(p.sku||p.spu||p.productSku,100),
          name:text(p.nameEn||p.productNameEn||p.productName,200),
          imageUrl:text(p.bigImage||p.productImage,1000),
          priceUsd:Number.isFinite(price)?price:0,
          stock:Number.isFinite(stock)?stock:0,
          category:text(p.threeCategoryName||p.categoryName,160),
          deliveryCycle:text(p.deliveryCycle,40)
        };
      }).filter(p=>p.externalProductId&&p.name);
      await audit(env,user.id,"supplier.catalog.search","supplier_integration",id,{provider:"cj_dropshipping",page,size,keyword,resultCount:products.length},request);
      return json({ok:true,page,size,totalRecords:Number(result?.data?.totalRecords||0),totalPages:Number(result?.data?.totalPages||0),products,
        providerMessage:text(result?.message,300)||"Resposta recebida da CJ.",
        requestId:text(result?.requestId,80)||null,
        responseCount:rawProducts.length,
        diagnostics:{hasData:Boolean(result?.data),contentType:Array.isArray(rawContent)?"array":typeof rawContent,contentGroups:contents.length,productRows:rawProducts.length,mappedProducts:products.length}});
    }catch(error){
      const errorCode=String(error?.message||"CJ_CATALOG_FAILED").slice(0,80);
      console.error("[WOG V5.3.0] CJ catalog query failed:",{integrationId:id,errorCode});
      return json({error:"Falha ao consultar catálogo CJ. Confira autenticação e tente novamente.",code:errorCode,requestId:text(error?.requestId,80)||null},502);
    }
  }
  const supplierProductDetailMatch=path.match(/^admin\/supplier-integrations\/([a-f0-9-]+)\/products\/([a-zA-Z0-9-]+)$/i);
  if(supplierProductDetailMatch && method==="GET"){
    if(!await requireBusinessPermission(env,user,"supplier_integrations","view")) return json({error:"Permissão insuficiente."},403);
    const integrationId=supplierProductDetailMatch[1],productId=text(supplierProductDetailMatch[2],200);
    const integration=await env.DB.prepare("SELECT id,provider_code,status FROM supplier_integrations WHERE id=?").bind(integrationId).first();
    if(!integration)return json({error:"Integração não encontrada."},404);
    if(integration.provider_code!=="cj_dropshipping"||integration.status!=="connected")return json({error:"Integração CJ não está conectada."},409);
    const apiKey=String(env.CJ_DROPSHIPPING_API_KEY||"").trim();
    if(!apiKey)return json({error:"Secret CJ_DROPSHIPPING_API_KEY não configurado no ambiente Preview."},503);
    try{
      const authResponse=await fetch("https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({apiKey})});
      const auth=await authResponse.json().catch(()=>null),token=String(auth?.data?.accessToken||"");
      if(!authResponse.ok||auth?.success!==true||!token)throw new Error("CJ_AUTH_"+String(auth?.code||authResponse.status));
      const response=await fetch("https://developers.cjdropshipping.com/api2.0/v1/product/productDetail/query",{method:"POST",headers:{"CJ-Access-Token":token,"Content-Type":"application/json"},body:JSON.stringify({id:productId})});
      const result=await response.json().catch(()=>null);
      if(!response.ok||(result?.result!==true&&result?.success!==true))throw new Error("CJ_DETAIL_"+String(result?.code||response.status));
      const p=result?.data||{},variants=Array.isArray(p.variants)?p.variants:(Array.isArray(p.stanProducts)?p.stanProducts:[]);
      const sourceDescription=cleanCjDescription(p.description,8000);
      const packagingInfo=parseCjPackagingInfo(sourceDescription);
      const productDescription=translateCjDescription(sourceDescription);
      const mappedVariants=variants.map(v=>{
        const variantId=text(v.vid||v.id,200);
        const inv=Array.isArray(v.inventories)?v.inventories.find(x=>String(x.countryCode||"").toUpperCase()==="CN"):null;
        const allInventory=Array.isArray(v.inventories)?v.inventories:(Array.isArray(p.variantInventory)?p.variantInventory.find(x=>String(x.vid||"")===variantId)?.inventory||[]:[]);
        const lengthCm=cjNumber(v.variantLength??v.length,10),widthCm=cjNumber(v.variantWidth??v.width,10),heightCm=cjNumber(v.variantHeight??v.height,10);
        const weightGrams=cjNumber(v.variantWeight??v.weight);
        return {variantId,sku:text(v.variantSku||v.sku,100),name:text(v.variantNameEn||v.variantkey||v.variantKey||v.nameen||v.sku,200),
          imageUrl:text(v.variantImage||v.img,1000),priceUsd:Number(v.variantSellPrice??v.nowPrice??v.sellprice??0)||0,
          unit:text(v.variantUnit||p.productUnit||p.unit,40),weightGrams,lengthCm,widthCm,heightCm,volumeMm3:cjNumber(v.variantVolume),
          variantStandard:text(v.variantStandard,200),dimensionsComplete:Boolean(lengthCm&&widthCm&&heightCm&&weightGrams),
          inventory:allInventory.map(x=>({countryCode:text(x.countryCode,2),quantity:Number(x.totalInventory??x.inventory??0)||0,verifiedWarehouse:Number(x.verifiedWarehouse??0)||0}))};
      }).filter(v=>v.variantId);
      let variantLookupCount=0;
      for(const v of mappedVariants){
        if(v.weightGrams&&v.lengthCm&&v.widthCm&&v.heightCm)continue;
        if(variantLookupCount>=10)break;
        const extra=await fetchCjVariantByVid(token,v.variantId);
        variantLookupCount++;
        if(!extra)continue;
        v.weightGrams=v.weightGrams??cjNumber(extra.variantWeight);
        v.lengthCm=v.lengthCm??cjNumber(extra.variantLength,10);
        v.widthCm=v.widthCm??cjNumber(extra.variantWidth,10);
        v.heightCm=v.heightCm??cjNumber(extra.variantHeight,10);
        v.volumeMm3=v.volumeMm3??cjNumber(extra.variantVolume);
        v.name=v.name||text(extra.variantNameEn,200);
        v.sku=v.sku||text(extra.variantSku,100);
        v.imageUrl=v.imageUrl||text(extra.variantImage,1000);
        v.unit=v.unit||text(extra.variantUnit,40);
        v.priceUsd=v.priceUsd||Number(extra.variantSellPrice||0);
        v.dimensionsComplete=Boolean(v.lengthCm&&v.widthCm&&v.heightCm&&v.weightGrams);
        if(!v.inventory.length&&Array.isArray(extra.inventories))v.inventory=extra.inventories.map(x=>({countryCode:text(x.countryCode,2),quantity:Number(x.totalInventory||0)||0,verifiedWarehouse:Number(x.verifiedWarehouse||0)||0}));
      }
      const unit=text(p.productUnit||p.unit,40),productWeight=cjRangeText(p.productWeight??p.weight);
      const packageWeightRaw=cjRangeText(p.packingWeight??p.packWeight);
      const packageName=text((Array.isArray(p.packingNameEnSet)?p.packingNameEnSet:p.packingNameEnSet||p.packingNameEn||p.packingEn||p.packing),300);
      const basePrice=Number(p.sellPrice??p.nowPrice??p.sellprice??0)||0;
      await audit(env,user.id,"supplier.catalog.detail","supplier_integration",integrationId,{provider:"cj_dropshipping",productId,variantCount:mappedVariants.length},request);
      return json({ok:true,product:{productId:text(p.pid||p.id||productId,200),sku:text(p.productSku||p.sku,100),name:text(p.productNameEn||p.nameEn||p.nameen||p.name,200),
        model:text(p.model||p.productModel,120),unit,unitPriceMeaning:unit?"Preço de variante em USD por "+unit+" (unidade comercial informada pela CJ).":"Unidade comercial não informada pela CJ. O preço não pode ser interpretado com segurança como peça ou caixa.",
        imageUrl:text(p.bigImage||p.bigimg||p.productImage,1000),description:productDescription,sourceDescription,category:text(p.categoryName||p.category,300),
        priceUsd:basePrice,weightGrams:productWeight,packageWeightGrams:cjNumber(packageWeightRaw),packageWeightRaw,
        packageWeightIsRange:Boolean(String(packageWeightRaw||"").includes("-")),packaging:packageName,packagingInfo,
        productUnit:unit,saleStatus:text(p.saleStatus||p.status,20),variantLookupCount,variants:mappedVariants}});
    }catch(error){
      const errorCode=String(error?.message||"CJ_DETAIL_FAILED").slice(0,80);
      console.error("[WOG V5.3.0] CJ product detail failed:",{integrationId,productId,errorCode});
      return json({error:"Falha ao consultar detalhes do produto CJ.",code:errorCode},502);
    }
  }
  const supplierProductImportMatch=path.match(/^admin\/supplier-integrations\/([a-f0-9-]+)\/products\/([a-zA-Z0-9-]+)\/import$/i);
  if(supplierProductImportMatch && method==="POST"){
    if(!await requireBusinessPermission(env,user,"supplier_integrations","manage")) return json({error:"Permissão insuficiente para importar produtos."},403);
    const integrationId=supplierProductImportMatch[1],productId=text(supplierProductImportMatch[2],200),body=await requireBody(request);
    const categoryId=text(body?.categoryId,80),originCountryCode=text(body?.originCountryCode,2).toUpperCase();
    const exchangeRate=Number(body?.exchangeRate),marginPercent=Number(body?.marginPercent);
    const selected=Array.isArray(body?.variants)?body.variants.filter(v=>v?.selected===true).slice(0,50):[];
    if(!categoryId||!/^[A-Z]{2}$/.test(originCountryCode)||!Number.isFinite(exchangeRate)||exchangeRate<=0||exchangeRate>100||!Number.isFinite(marginPercent)||marginPercent<1||marginPercent>85||!selected.length)
      return json({error:"Informe categoria, origem, câmbio, margem entre 1% e 85% e selecione ao menos uma variante."},400);
    const integration=await env.DB.prepare("SELECT id,supplier_id,provider_code,status FROM supplier_integrations WHERE id=?").bind(integrationId).first();
    if(!integration)return json({error:"Integração não encontrada."},404);
    if(integration.provider_code!=="cj_dropshipping"||integration.status!=="connected")return json({error:"Integração CJ não está conectada."},409);
    const category=await env.DB.prepare("SELECT id,name FROM categories WHERE id=? AND is_active=1").bind(categoryId).first();
    const supplier=await env.DB.prepare("SELECT id,name FROM suppliers WHERE id=? AND status='active'").bind(integration.supplier_id).first();
    if(!category||!supplier)return json({error:"Categoria ou fornecedor CJ não encontrado/ativo."},400);
    const apiKey=String(env.CJ_DROPSHIPPING_API_KEY||"").trim();
    if(!apiKey)return json({error:"Secret CJ_DROPSHIPPING_API_KEY não configurado no Preview."},503);
    try{
      const authResponse=await fetch("https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({apiKey})});
      const auth=await authResponse.json().catch(()=>null),token=String(auth?.data?.accessToken||"");
      if(!authResponse.ok||auth?.success!==true||!token)throw new Error("CJ_AUTH_"+String(auth?.code||authResponse.status));
      const response=await fetch("https://developers.cjdropshipping.com/api2.0/v1/product/productDetail/query",{method:"POST",headers:{"CJ-Access-Token":token,"Content-Type":"application/json"},body:JSON.stringify({id:productId})});
      const result=await response.json().catch(()=>null);
      if(!response.ok||(result?.result!==true&&result?.success!==true))throw new Error("CJ_DETAIL_"+String(result?.code||response.status));
      const p=result?.data||{},variants=Array.isArray(p.variants)?p.variants:(Array.isArray(p.stanProducts)?p.stanProducts:[]);
      const inventory=Array.isArray(p.variantInventory)?p.variantInventory:[];
      const productName=text(p.productNameEn||p.nameEn||p.nameen||p.name,200),unit=text(p.productUnit||p.unit,40),productWeightRaw=cjRangeText(p.productWeight??p.weight);
      const sourceDescription=cleanCjDescription(p.description,8000);
      const packagingInfo=parseCjPackagingInfo(sourceDescription);
      const productDescription=translateCjDescription(sourceDescription);
      if(!productName||!variants.length)return json({error:"A CJ não retornou dados válidos ou variantes para este produto."},422);
      const selectedMap=new Map(selected.map(v=>[text(v.variantId,200),v]));
      const rows=variants.filter(v=>selectedMap.has(String(v.id||v.vid||"")));
      if(!rows.length)return json({error:"As variantes selecionadas não pertencem ao produto CJ consultado."},400);
      const already=await env.DB.prepare("SELECT sp.product_id FROM supplier_products sp WHERE sp.supplier_id=? AND sp.external_product_id=? LIMIT 1").bind(integration.supplier_id,productId).first();
      const localProductId=already?.product_id||randomId();
      if(already){
        const commercialNote=["Dados comerciais e de embalagem CJ:",
          unit?"Unidade comercial informada pela CJ: "+unit+".":"Unidade comercial não informada pela CJ; preço por peça, conjunto ou caixa não confirmado.",
          packagingInfo.quantityPerCarton?"Quantidade por caixa de transporte: "+packagingInfo.quantityPerCarton+" unidades; não define a unidade do preço.":"",
          packagingInfo.productDimensionsRaw?"Dimensões do produto na descrição: "+packagingInfo.productDimensionsRaw+"; conferir com a variante.":"",
          packagingInfo.productPackagingDimensionsRaw?"Dimensões da embalagem do produto: "+packagingInfo.productPackagingDimensionsRaw+"; não confundir com dimensões externas da caixa.":"",
          packagingInfo.cartonDimensionsRaw?"Dimensões externas da caixa: "+packagingInfo.cartonDimensionsRaw+"; não usar como dimensão unitária.":"",
          packagingInfo.cartonGrossWeightGrams?"Peso bruto da caixa: "+packagingInfo.cartonGrossWeightGrams+" g; não usar como peso unitário.":"",
          packagingInfo.unitGrossWeightGrams?"Peso bruto por unidade informado na descrição: "+packagingInfo.unitGrossWeightGrams+" g.":"",
          packagingInfo.netWeightGrams?"Peso líquido informado na descrição: "+packagingInfo.netWeightGrams+" g; referência não atribuída à unidade sem confirmação.":""
        ].filter(Boolean).join("\\n");
        const existingProduct=await env.DB.prepare("SELECT short_description,description,import_reference_json FROM products WHERE id=?").bind(localProductId).first();
        let importReference={};
        try{importReference=JSON.parse(existingProduct?.import_reference_json||"{}")||{};}catch{}
        importReference={...importReference,provider:"cj_dropshipping",externalProductId:productId,source:"official_api",
          unit:unit||null,unitPriceUsdMeaning:unit?"Preço da variante por "+unit:"unit_not_confirmed",
          sourceDescription,packagingInfo,model:text(p.model||p.productModel,120)||null,
          lastTechnicalSyncAt:new Date().toISOString()};
        const safeShortDescription=(productDescription||"Produto importado da CJdropshipping; especificações em validação.")
          .replace(/\\s+/g," ").trim().slice(0,500);
        const safeDescription=[productDescription,commercialNote].filter(Boolean).join("\\n\\n").slice(0,5000);
        await env.DB.prepare("UPDATE products SET model=COALESCE(NULLIF(model,''),?),manufacturer=COALESCE(NULLIF(manufacturer,''),'CJdropshipping'),short_description=?,description=?,import_reference_json=?,updated_at=CURRENT_TIMESTAMP WHERE id=?")
          .bind(text(p.model||p.productModel,120)||null,safeShortDescription,safeDescription,JSON.stringify(importReference),localProductId).run();
      }
      const slugBase=slugify(productName)||"produto-cj";
      const slug=slugBase+"-"+slugify(productId).slice(-18);
      const packageWeightRaw=cjRangeText(p.packingWeight??p.packWeight),packageWeightGrams=cjNumber(packageWeightRaw);
      const packagingDescription=[
        packageWeightGrams?"Peso de embalagem informado pela CJ: "+packageWeightGrams+" g (não utilizado como peso unitário).":"",
        packagingInfo.quantityPerCarton?"Quantidade por caixa informada pela CJ: "+packagingInfo.quantityPerCarton+" unidades (não significa que o preço CJ seja por caixa).":"",
        packagingInfo.cartonGrossWeightGrams?"Peso bruto da caixa: "+packagingInfo.cartonGrossWeightGrams+" g (não utilizar como peso unitário).":"",
        packagingInfo.unitGrossWeightGrams?"Peso bruto por unidade informado na descrição: "+packagingInfo.unitGrossWeightGrams+" g.":"",
        packagingInfo.cartonDimensionsRaw?"Dimensões externas da caixa de transporte: "+packagingInfo.cartonDimensionsRaw+" (não são as dimensões do produto individual).":"",
        packagingInfo.productPackagingDimensionsRaw?"Dimensões da embalagem do produto: "+packagingInfo.productPackagingDimensionsRaw+" (não assumir como dimensão da unidade sem validação).":""
      ].filter(Boolean).join(" ");
      const unitDescription=unit?"Unidade comercial informada pela CJ: "+unit+". O preço da variante é considerado por esta unidade comercial.":"Unidade comercial não informada pela CJ. Confirmar se o preço corresponde a peça, conjunto ou kit antes de liberar a venda.";
      const statements=[];
      if(!already){
        statements.push(env.DB.prepare("INSERT INTO products(id,category_id,name,slug,manufacturer,model,short_description,description,condition,status,is_indexable,import_source,import_reference_json) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)")
          .bind(localProductId,categoryId,productName,"CJ-"+slugify(productId).slice(-18)+"-"+slug,"CJdropshipping",text(p.model||p.productModel,120)||null,
            productDescription.slice(0,500)||"Produto importado da CJdropshipping. Especificações pendentes de validação.",
            [productDescription,unitDescription,packagingDescription].filter(Boolean).join("\n\n"),"novo","indisponivel",0,"cj_dropshipping",
            JSON.stringify({provider:"cj_dropshipping",externalProductId:productId,source:"official_api",unit,unitPriceUsdMeaning:unit?"CJ variant sell price per "+unit:"unit_not_confirmed",packageWeightGrams,packageWeightSource:p.packingWeight!==undefined?"packingWeight":"packWeight",productWeightRaw,packaging:text(p.packingNameEnSet||p.packingEn||p.packing,300),packagingInfo})));
        if(text(p.bigImage||p.bigimg||p.productImage,1000))statements.push(env.DB.prepare("INSERT INTO product_images(product_id,image_url,alt_text,image_type,sort_order) VALUES(?,?,?,?,0)").bind(localProductId,text(p.bigimg||p.bigImage||p.productImage,1000),productName,"main"));
      }
      let imported=0,skipped=0,updatedExisting=0,shippingDataPending=0,variantLookupCount=0;
      for(const v of rows){
        const externalVariantId=text(v.vid||v.id,200),chosen=selectedMap.get(externalVariantId),freightUsd=Number(chosen.freightUsd);
        const invRow=inventory.find(x=>String(x.vid||"")===externalVariantId);
        const stockRows=Array.isArray(v.inventories)?v.inventories:(Array.isArray(invRow?.inventory)?invRow.inventory:[]);
        const stockRow=stockRows.find(x=>String(x.countryCode||"").toUpperCase()===originCountryCode);
        const supplierStock=Math.max(0,Number(stockRow?.totalInventory??0)||0);
        const priceUsd=Number(v.variantSellPrice??v.nowPrice??v.sellprice??0);
        let weightGrams=cjNumber(v.variantWeight??v.weight);
        let heightCm=cjNumber(v.variantHeight??v.height,10),widthCm=cjNumber(v.variantWidth??v.width,10),lengthCm=cjNumber(v.variantLength??v.length,10);
        let variantVolumeMm3=cjNumber(v.variantVolume);
        if(!(weightGrams&&heightCm&&widthCm&&lengthCm)&&variantLookupCount<10){
          const authoritativeVariant=await fetchCjVariantByVid(token,externalVariantId);
          variantLookupCount++;
          if(authoritativeVariant){
            weightGrams=weightGrams??cjNumber(authoritativeVariant.variantWeight);
            heightCm=heightCm??cjNumber(authoritativeVariant.variantHeight,10);
            widthCm=widthCm??cjNumber(authoritativeVariant.variantWidth,10);
            lengthCm=lengthCm??cjNumber(authoritativeVariant.variantLength,10);
            variantVolumeMm3=variantVolumeMm3??cjNumber(authoritativeVariant.variantVolume);
          }
        }
        const dimensionsComplete=Boolean(weightGrams&&heightCm&&widthCm&&lengthCm);
        if(!dimensionsComplete)shippingDataPending++;
        if(!Number.isFinite(priceUsd)||priceUsd<=0||!Number.isFinite(freightUsd)||freightUsd<0||freightUsd>10000)return json({error:"Preço ou frete inválido em uma das variantes selecionadas."},400);
        const existing=await env.DB.prepare("SELECT id,product_id,variant_id FROM supplier_products WHERE supplier_id=? AND external_product_id=? AND external_variant_id=?").bind(integration.supplier_id,productId,externalVariantId).first();
        if(existing){
          let localVariantId=existing.variant_id||null;
          if(!localVariantId){
            const externalSku=text(v.variantSku||v.sku,60)||externalVariantId;
            const expectedSku=("CJ-"+externalSku).replace(/[^a-zA-Z0-9._-]/g,"-").slice(0,90)+"-"+externalVariantId.slice(-6);
            const exact=await env.DB.prepare("SELECT id FROM product_variants WHERE product_id=? AND sku=? LIMIT 2").bind(existing.product_id,expectedSku).all();
            let matches=exact.results||[];
            if(matches.length!==1)matches=(await env.DB.prepare("SELECT id FROM product_variants WHERE product_id=? AND attributes_json LIKE ? LIMIT 2").bind(existing.product_id,"%"+externalVariantId+"%").all()).results||[];
            if(matches.length!==1){
              const onlyVariant=await env.DB.prepare("SELECT id FROM product_variants WHERE product_id=? ORDER BY rowid LIMIT 2").bind(existing.product_id).all();
              if((onlyVariant.results||[]).length===1)matches=onlyVariant.results;
            }
            if(matches.length===1){
              localVariantId=matches[0].id;
              await env.DB.prepare("UPDATE supplier_products SET variant_id=? WHERE id=? AND variant_id IS NULL").bind(localVariantId,existing.id).run();
            }
          }
          if(localVariantId&&(weightGrams||heightCm||widthCm||lengthCm)){
            const backfill=await env.DB.prepare("UPDATE product_variants SET weight_grams=CASE WHEN ? IS NOT NULL AND ?>0 THEN ? ELSE weight_grams END,package_height_cm=CASE WHEN ? IS NOT NULL AND ?>0 THEN ? ELSE package_height_cm END,package_width_cm=CASE WHEN ? IS NOT NULL AND ?>0 THEN ? ELSE package_width_cm END,package_length_cm=CASE WHEN ? IS NOT NULL AND ?>0 THEN ? ELSE package_length_cm END WHERE id=?")
              .bind(weightGrams,weightGrams,weightGrams,heightCm,heightCm,heightCm,widthCm,widthCm,widthCm,lengthCm,lengthCm,lengthCm,localVariantId).run();
            const verified=await env.DB.prepare("SELECT weight_grams,package_height_cm,package_width_cm,package_length_cm FROM product_variants WHERE id=?").bind(localVariantId).first();
            const logisticsReadbackComplete=Boolean(verified &&
              (!weightGrams||Number(verified.weight_grams)>0) &&
              (!heightCm||Number(verified.package_height_cm)>0) &&
              (!widthCm||Number(verified.package_width_cm)>0) &&
              (!lengthCm||Number(verified.package_length_cm)>0));
            if(logisticsReadbackComplete)updatedExisting++;
          }
          skipped++;continue;
        }
        // O preço do item considera somente o custo da mercadoria.
        // O frete CJ é cotado e cobrado separadamente no checkout por endereço.
        const productCostCents=Math.round(priceUsd*exchangeRate*100);
        const salePriceCents=Math.ceil(productCostCents/(1-marginPercent/100));
        const variantLocalId=randomId(),externalSku=text(v.sku||v.variantSku,60)||externalVariantId;
        const sku=("CJ-"+externalSku).replace(/[^a-zA-Z0-9._-]/g,"-").slice(0,90)+"-"+externalVariantId.slice(-6);
        const attributes=JSON.stringify({source:"CJdropshipping",externalVariantId,originCountryCode,priceUsd,priceCurrency:"USD",unit:unit||text(v.variantUnit,40)||null,priceBasis:unit?"per_"+unit:"unit_unconfirmed",freightUsd,exchangeRate,marginPercent,weightGrams,heightCm,widthCm,lengthCm,dimensionsComplete,packageWeightGrams,packaging:text(p.packingEn||p.packing,300)});
        statements.push(env.DB.prepare("INSERT INTO product_variants(id,product_id,sku,variant_name,attributes_json,price_cents,cost_price_cents,stock_quantity,manage_stock,weight_grams,package_height_cm,package_width_cm,package_length_cm,is_active) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1)")
          .bind(variantLocalId,localProductId,sku,text(v.variantkey||v.variantKey||v.variantNameEn||v.nameen||v.variantSku||v.sku,200)||"Variante CJ",attributes,salePriceCents,productCostCents,0,1,weightGrams,heightCm,widthCm,lengthCm));
        statements.push(env.DB.prepare("INSERT INTO supplier_products(id,supplier_id,product_id,variant_id,supplier_sku,unit_cost_cents,lead_time_days,is_preferred,external_product_id,external_variant_id,external_sku,currency,supplier_stock_quantity,supplier_stock_status,dropship_enabled,min_stock_buffer,sync_status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
          .bind(randomId(),integration.supplier_id,localProductId,variantLocalId,externalSku,productCostCents,0,imported===0?1:0,productId,externalVariantId,externalSku,"USD",supplierStock,supplierStock>0?"in_stock":"out_of_stock",0,0,"pending"));
        if(text(v.img||v.variantImage,1000))statements.push(env.DB.prepare("INSERT INTO product_images(product_id,variant_id,image_url,alt_text,image_type,sort_order) VALUES(?,?,?,?,?,?)").bind(localProductId,variantLocalId,text(v.img||v.variantImage,1000),productName,"variant",imported+1));
        imported++;
      }
      if(!imported){
        if(updatedExisting)await audit(env,user.id,"supplier.catalog.backfill","product",localProductId,{provider:"cj_dropshipping",externalProductId:productId,updatedExistingVariants:updatedExisting,categoryId},request);
        return json({ok:true,productId:localProductId,importedVariants:0,skippedVariants:skipped,updatedExistingVariants:updatedExisting,message:updatedExisting?"Variantes já vinculadas foram complementadas com peso/dimensões que estavam ausentes; nenhum duplicado foi criado.":"Todas as variantes selecionadas já estavam vinculadas; nenhum duplicado foi criado."});
      }
      await env.DB.batch(statements);
      await audit(env,user.id,"supplier.catalog.import","product",localProductId,{provider:"cj_dropshipping",externalProductId:productId,importedVariants:imported,skippedVariants:skipped,updatedExistingVariants:updatedExisting,variantLookups:variantLookupCount,categoryId,exchangeRate,marginPercent,originCountryCode,status:"indisponivel",shippingDataPending,unit:unit||null,packageWeightGrams},request);
      return json({ok:true,productId:localProductId,importedVariants:imported,skippedVariants:skipped,updatedExistingVariants:updatedExisting,variantLookups:variantLookupCount,shippingDataPending,productStatus:"indisponivel",
        message:"Produto importado como indisponível e sem estoque local. "+shippingDataPending+" variante(s) precisam de conferência de peso/dimensões antes da liberação logística."},201);
    }catch(error){
      const errorCode=String(error?.message||"CJ_IMPORT_FAILED").slice(0,80);
      console.error("[WOG V5.3.0] CJ controlled import failed:",{integrationId,productId,errorCode});
      return json({error:"Falha ao importar produto CJ. Nenhum segredo foi exposto.",code:errorCode},502);
    }
  }
  const supplierProductDropshipMatch=path.match(/^admin\/supplier-products\/([a-f0-9-]+)\/dropship$/i);
  if(supplierProductDropshipMatch && method==="PATCH"){
    if(!await requireBusinessPermission(env,user,"supplier_integrations","manage"))return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request),enabled=body?.enabled;
    if(typeof enabled!=="boolean")return json({error:"Informe enabled como verdadeiro ou falso."},400);
    const link=await env.DB.prepare(`SELECT sp.id,sp.supplier_id,sp.product_id,sp.variant_id,sp.dropship_enabled,sp.supplier_stock_quantity,sp.supplier_stock_status,sp.min_stock_buffer,sp.last_stock_sync_at,sp.sync_status,
      v.price_cents,v.stock_quantity,v.weight_grams,v.package_height_cm,v.package_width_cm,v.package_length_cm,
      s.status AS supplier_status,i.id AS integration_id,i.status AS integration_status
      FROM supplier_products sp JOIN suppliers s ON s.id=sp.supplier_id
      LEFT JOIN product_variants v ON v.id=sp.variant_id
      LEFT JOIN supplier_integrations i ON i.supplier_id=sp.supplier_id AND i.provider_code='cj_dropshipping'
      WHERE sp.id=? LIMIT 1`).bind(supplierProductDropshipMatch[1]).first();
    if(!link)return json({error:"Vínculo de produto e fornecedor não encontrado."},404);
    if(enabled){
      const fresh=link.last_stock_sync_at&&Number.isFinite(Date.parse(link.last_stock_sync_at))&&Date.now()-Date.parse(link.last_stock_sync_at)<=30*60*1000;
      const stock=Number(link.supplier_stock_quantity||0),buffer=Number(link.min_stock_buffer||0);
      if(link.integration_status!=="connected"||link.supplier_status!=="active")return json({error:"O fornecedor e a integração CJ precisam estar ativos e conectados."},409);
      if(link.sync_status!=="ok"||!fresh)return json({error:"Sincronize o estoque remoto novamente. A última leitura precisa ter até 30 minutos e status OK."},409);
      if(link.supplier_stock_status!=="in_stock"||stock<=buffer)return json({error:"Estoque remoto insuficiente após considerar o estoque de segurança."},409);
      if(!link.variant_id||Number(link.price_cents)<=0)return json({error:"A variante precisa estar vinculada e possuir preço de venda válido."},409);
      if(!link.weight_grams||!link.package_height_cm||!link.package_width_cm||!link.package_length_cm)return json({error:"Complete peso e dimensões da variante antes de liberar o dropshipping."},409);
      await env.DB.batch([
        env.DB.prepare("UPDATE supplier_products SET dropship_enabled=1 WHERE id=?").bind(link.id),
        env.DB.prepare("UPDATE product_variants SET is_active=1 WHERE id=?").bind(link.variant_id),
        env.DB.prepare("UPDATE products SET status='ativo' WHERE id=?").bind(link.product_id)
      ]);
    }else{
      await env.DB.prepare("UPDATE supplier_products SET dropship_enabled=0 WHERE id=?").bind(link.id).run();
      const remaining=await env.DB.prepare("SELECT COUNT(*) AS total FROM supplier_products WHERE product_id=? AND dropship_enabled=1").bind(link.product_id).first();
      if(!Number(remaining?.total||0)){
        await env.DB.prepare("UPDATE products SET status=CASE WHEN EXISTS(SELECT 1 FROM product_variants WHERE product_id=? AND stock_quantity>reserved_quantity) THEN 'ativo' ELSE 'indisponivel' END WHERE id=?")
          .bind(link.product_id,link.product_id).run();
      }
    }
    await audit(env,user.id,enabled?"supplier.product.dropship.enable":"supplier.product.dropship.disable","supplier_product",link.id,{enabled,remoteStock:Number(link.supplier_stock_quantity||0)},request);
    return json({ok:true,enabled,message:enabled?"Dropshipping liberado para esta variante. O checkout exigirá estoque remoto sincronizado há no máximo 30 minutos.":"Dropshipping desativado para esta variante."});
  }
  const supplierProductFreightMatch=path.match(/^admin\/supplier-integrations\/([a-f0-9-]+)\/products\/([a-zA-Z0-9-]+)\/freight$/i);
  if(supplierProductFreightMatch && method==="POST"){
    if(!await requireBusinessPermission(env,user,"supplier_integrations","view")) return json({error:"Permissão insuficiente."},403);
    const integrationId=supplierProductFreightMatch[1],productId=text(supplierProductFreightMatch[2],200),body=await requireBody(request);
    const variantId=text(body?.variantId,200),originCountryCode=text(body?.originCountryCode,2).toUpperCase();
    const quantity=Math.max(1,Math.min(10,Math.floor(Number(body?.quantity)||1)));
    const zip=String(body?.zip||"").replace(/\D/g,"").slice(0,8);
    if(!variantId||!/^[A-Z]{2}$/.test(originCountryCode))return json({error:"Selecione uma variante e um país de origem válidos."},400);
    if(zip&&zip.length!==8)return json({error:"Informe um CEP brasileiro com 8 números ou deixe o campo vazio."},400);
    const integration=await env.DB.prepare("SELECT id,provider_code,status FROM supplier_integrations WHERE id=?").bind(integrationId).first();
    if(!integration)return json({error:"Integração não encontrada."},404);
    if(integration.provider_code!=="cj_dropshipping"||integration.status!=="connected")return json({error:"Integração CJ não está conectada."},409);
    const apiKey=String(env.CJ_DROPSHIPPING_API_KEY||"").trim();
    if(!apiKey)return json({error:"Secret CJ_DROPSHIPPING_API_KEY não configurado no ambiente Preview."},503);
    try{
      const authResponse=await fetch("https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({apiKey})});
      const auth=await authResponse.json().catch(()=>null),token=String(auth?.data?.accessToken||"");
      if(!authResponse.ok||auth?.success!==true||!token)throw new Error("CJ_AUTH_"+String(auth?.code||authResponse.status));
      const detailResponse=await fetch("https://developers.cjdropshipping.com/api2.0/v1/product/productDetail/query",{method:"POST",headers:{"CJ-Access-Token":token,"Content-Type":"application/json"},body:JSON.stringify({id:productId})});
      const detail=await detailResponse.json().catch(()=>null);
      if(!detailResponse.ok||(detail?.result!==true&&detail?.success!==true))throw new Error("CJ_DETAIL_"+String(detail?.code||detailResponse.status));
      const product=detail?.data||{},variant=(Array.isArray(product.stanProducts)?product.stanProducts:[]).find(v=>String(v.id||"")===variantId);
      if(!variant) return json({error:"A variante não pertence ao produto consultado. Atualize os detalhes e tente novamente."},400);
      const inventoryRow=(Array.isArray(product.variantInventory)?product.variantInventory:[]).find(x=>String(x.vid||"")===variantId);
      const inventory=Array.isArray(inventoryRow?.inventory)?inventoryRow.inventory:[];
      const origin=inventory.find(x=>String(x.countryCode||"").toUpperCase()===originCountryCode);
      const available=Number(origin?.totalInventory??0);
      if(!origin||!Number.isFinite(available)||available<quantity)return json({error:"Estoque insuficiente ou não confirmado no armazém de origem selecionado.",availableStock:Number.isFinite(available)?available:0},409);
      const freightBody={startCountryCode:originCountryCode,endCountryCode:"BR",products:[{quantity,vid:variantId}]};
      if(zip)freightBody.zip=zip;
      const freightResponse=await fetch("https://developers.cjdropshipping.com/api2.0/v1/logistic/freightCalculate",{method:"POST",headers:{"CJ-Access-Token":token,"Content-Type":"application/json"},body:JSON.stringify(freightBody)});
      const freight=await freightResponse.json().catch(()=>null);
      if(!freightResponse.ok||(freight?.result!==true&&freight?.success!==true))throw new Error("CJ_FREIGHT_"+String(freight?.code||freightResponse.status));
      const options=(Array.isArray(freight?.data)?freight.data:[]).map(row=>{
        const shipping=Number(row.logisticPrice??row.totalPostageFee??0)||0;
        const taxes=Number(row.taxesFee??0)||0,clearance=Number(row.clearanceOperationFee??0)||0;
        const total=Number(row.totalPostageFee??(shipping+taxes+clearance));
        return {logisticsName:text(row.logisticName||row.option?.enName||row.channel?.enName,200),
          shippingUsd:shipping,taxesUsd:taxes,customsClearanceUsd:clearance,
          totalUsd:Number.isFinite(total)?total:shipping+taxes+clearance,
          deliveryEstimate:text(row.logisticAging||row.arrivalTime||row.option?.arrivalTime,80),
          trackabilityWarning:text(row.message,500)};
      }).filter(x=>x.logisticsName);
      await audit(env,user.id,"supplier.catalog.freight_quote","supplier_integration",integrationId,{provider:"cj_dropshipping",productId,variantId,originCountryCode,destinationCountryCode:"BR",quantity,zipProvided:Boolean(zip),optionsCount:options.length,requestId:text(freight?.requestId,80)},request);
      return json({ok:true,destinationCountryCode:"BR",originCountryCode,zip:zip||null,quantity,variant:{sku:text(variant.sku,100),name:text(variant.variantkey||variant.nameen||variant.sku,200),priceUsd:Number(variant.nowPrice??variant.sellprice??0)||0},options,requestId:text(freight?.requestId,80),message:options.length?"Cotação estimada retornada pela CJ. O valor final pode mudar no fechamento do pedido.":"A CJ não retornou métodos de envio disponíveis para esta variante, origem e destino."});
    }catch(error){
      const errorCode=String(error?.message||"CJ_FREIGHT_FAILED").slice(0,80);
      console.error("[WOG V5.3.0] CJ freight quote failed:",{integrationId,productId,variantId,originCountryCode,errorCode});
      return json({error:"Falha ao consultar frete CJ para o Brasil.",code:errorCode},502);
    }
  }
  const supplierIntegrationMatch=path.match(/^admin\/supplier-integrations\/([a-f0-9-]+)$/i);
  if(supplierIntegrationMatch && method==="PATCH"){
    if(!await requireBusinessPermission(env,user,"supplier_integrations","manage")) return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request),status=["paused","awaiting_access","awaiting_credentials","draft"].includes(body?.status)?body.status:null;
    if(!status)return json({error:"Status não permitido. A conexão só será marcada como ativa após teste real de autenticação."},400);
    const result=await env.DB.prepare("UPDATE supplier_integrations SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status<>'connected'")
      .bind(status,supplierIntegrationMatch[1]).run();
    if(!result.meta?.changes)return json({error:"Integração não encontrada ou protegida contra alteração manual de conexão."},404);
    await audit(env,user.id,"supplier.integration.status","supplier_integration",supplierIntegrationMatch[1],{status},request);
    return json({ok:true,status});
  }
  const supplierOnboardingMatch=path.match(/^admin\/supplier-integrations\/([a-f0-9-]+)\/onboarding$/i);
  if(supplierOnboardingMatch && method==="PATCH"){
    if(!await requireBusinessPermission(env,user,"supplier_integrations","manage"))return json({error:"Permissão insuficiente."},403);
    const id=supplierOnboardingMatch[1],b=await requireBody(request);
    const commercial=["not_requested","requested","under_review","approved","rejected"].includes(b?.commercialStatus)?b.commercialStatus:null;
    const catalog=["pending","granted","unavailable"].includes(b?.catalogAccess)?b.catalogAccess:null;
    const orderMode=["manual","portal","api"].includes(b?.orderSubmissionMode)?b.orderSubmissionMode:null;
    const fulfillment=["manual","dropshipping","crossdocking","direct"].includes(b?.fulfillmentMode)?b.fulfillmentMode:null;
    const contract=text(b?.contractReference,120)||null;
    if(!commercial&&!catalog&&!orderMode&&!fulfillment&&b?.contractReference===undefined)return json({error:"Nenhum campo de credenciamento válido foi informado."},400);
    const current=await env.DB.prepare("SELECT id FROM supplier_integrations WHERE id=?").bind(id).first();
    if(!current)return json({error:"Integração não encontrada."},404);
    const updates=[],values=[];
    if(commercial){updates.push("commercial_status=?");values.push(commercial);}
    if(catalog){updates.push("catalog_access=?");values.push(catalog);}
    if(orderMode){updates.push("order_submission_mode=?");values.push(orderMode);}
    if(fulfillment){updates.push("fulfillment_mode=?");values.push(fulfillment);}
    if(b?.contractReference!==undefined){updates.push("contract_reference=?");values.push(contract);}
    updates.push("updated_at=CURRENT_TIMESTAMP");values.push(id);
    await env.DB.prepare("UPDATE supplier_integrations SET "+updates.join(",")+" WHERE id=?").bind(...values).run();
    const eventType=commercial==="approved"?"commercial_approved":commercial==="rejected"?"rejected":catalog==="granted"?"catalog_enabled":commercial==="requested"?"application_started":"note";
    await env.DB.prepare("INSERT INTO supplier_hub_onboarding_events(id,integration_id,event_type,details_json,actor_user_id) VALUES(?,?,?,?,?)")
      .bind(randomId(),id,eventType,JSON.stringify({commercialStatus:commercial,catalogAccess:catalog,orderSubmissionMode:orderMode,fulfillmentMode:fulfillment,contractReference:contract}),user.id).run();
    await audit(env,user.id,"supplier.hub.onboarding.update","supplier_integration",id,{commercialStatus:commercial,catalogAccess:catalog,orderSubmissionMode:orderMode,fulfillmentMode:fulfillment},request);
    return json({ok:true});
  }
  if(path==="admin/supplier-sync-runs" && method==="GET"){
    if(!await requireBusinessPermission(env,user,"supplier_integrations","view")) return json({error:"Permissão insuficiente."},403);
    const {results=[]}=await env.DB.prepare(`SELECT r.*,i.provider_code,s.name AS supplier_name
      FROM supplier_sync_runs r JOIN supplier_integrations i ON i.id=r.integration_id
      JOIN suppliers s ON s.id=i.supplier_id ORDER BY r.created_at DESC LIMIT 100`).all();
    return json({runs:results});
  }
  if(path==="admin/supplier-fulfillments" && method==="GET"){
    if(!await requireBusinessPermission(env,user,"supplier_fulfillment","view")) return json({error:"Permissão insuficiente."},403);
    const {results=[]}=await env.DB.prepare(`SELECT f.id,f.order_id,f.supplier_id,f.integration_id,f.fulfillment_number,
      f.provider_order_id,f.status,f.currency,f.supplier_cost_cents,f.shipping_cost_cents,f.tracking_code,
      f.tracking_url,f.error_code,f.error_message,f.created_at,f.updated_at,s.name AS supplier_name,o.order_number,
      o.payment_status,o.shipping_address_json,c.name AS customer_name,c.email AS customer_email,c.phone AS customer_phone,
      dg.service_id AS delivery_service_id,dg.shipping_cents AS delivery_shipping_cents
      FROM supplier_order_fulfillments f JOIN suppliers s ON s.id=f.supplier_id
      JOIN orders o ON o.id=f.order_id LEFT JOIN customers c ON c.id=o.customer_id
      LEFT JOIN order_delivery_groups dg ON dg.order_id=f.order_id AND dg.supplier_id=f.supplier_id AND dg.provider_code='cj_dropshipping'
      ORDER BY f.created_at DESC LIMIT 200`).all();
    for(const row of results){
      try{row.shipping_address=JSON.parse(row.shipping_address_json||"{}")}catch{row.shipping_address={}}
      const items=await env.DB.prepare(`SELECT oi.product_name_snapshot,oi.sku_snapshot,oi.quantity,
        fi.unit_cost_cents,fi.total_cost_cents,sp.external_variant_id,sp.external_sku
        FROM supplier_order_fulfillment_items fi JOIN order_items oi ON oi.id=fi.order_item_id
        JOIN supplier_products sp ON sp.id=fi.supplier_product_id WHERE fi.fulfillment_id=?`)
        .bind(row.id).all();
      row.items=items.results||[];
      delete row.shipping_address_json;
    }
    return json({fulfillments:results});
  }
  const supplierFulfillmentSubmitMatch=path.match(/^admin\/supplier-fulfillments\/([a-f0-9-]+)\/submit-cj$/i);
  if(supplierFulfillmentSubmitMatch && method==="POST"){
    if(!await requireBusinessPermission(env,user,"supplier_fulfillment","manage"))return json({error:"Permissão insuficiente."},403);
    const id=supplierFulfillmentSubmitMatch[1];
    try{
      const result=await submitCjFulfillment(env,id,{manualRetry:true});
      await audit(env,user.id,"supplier.fulfillment.cj.submit","supplier_order_fulfillment",id,
        {status:result.status||null,providerOrderId:result.providerOrderId||null,sandbox:result.sandbox??null},request);
      return json(result);
    }catch(error){
      const code=String(error?.message||"CJ_SUBMIT_FAILED").slice(0,100);
      return json({error:code==="CJ_TIMEOUT_AMBIGUOUS"?"A resposta anterior da CJ foi inconclusiva. Consulte o número do pedido no portal CJ antes de reenviar.":code},409);
    }
  }
  const supplierFulfillmentMatch=path.match(/^admin\/supplier-fulfillments\/([a-f0-9-]+)$/i);
  if(supplierFulfillmentMatch && method==="PATCH"){
    if(!await requireBusinessPermission(env,user,"supplier_fulfillment","manage")) return json({error:"Permissão insuficiente."},403);
    const id=supplierFulfillmentMatch[1],body=await requireBody(request);
    if(!body)return json({error:"Dados inválidos."},400);
    const nextStatus=text(body.status,30);
    const allowedStatuses=["queued","submitted","accepted","processing","shipped","delivered","failed","cancelled","manual_review"];
    if(!allowedStatuses.includes(nextStatus))return json({error:"Status de fulfillment inválido."},400);
    const current=await env.DB.prepare(`SELECT f.id,f.order_id,f.supplier_id,f.status,f.provider_order_id,
      o.payment_status FROM supplier_order_fulfillments f JOIN orders o ON o.id=f.order_id WHERE f.id=?`).bind(id).first();
    if(!current)return json({error:"Subpedido não encontrado."},404);
    if(current.payment_status!=="paid")return json({error:"O pagamento do pedido WOG ainda não foi confirmado. O fornecedor não deve ser acionado."},409);
    const transitions={
      pending:["queued","cancelled","manual_review"],
      queued:["submitted","failed","cancelled","manual_review"],
      submitted:["accepted","processing","shipped","failed","manual_review"],
      accepted:["processing","shipped","failed","manual_review"],
      processing:["shipped","failed","manual_review"],
      shipped:["delivered","manual_review"],
      failed:["queued","manual_review"],
      manual_review:["queued","failed","cancelled"],
      delivered:[],cancelled:[]
    };
    if(!(transitions[current.status]||[]).includes(nextStatus))return json({error:`Transição não permitida: ${current.status} → ${nextStatus}.`},409);
    const providerOrderId=text(body.providerOrderId,120);
    const trackingCode=text(body.trackingCode,120);
    let trackingUrl="";
    if(body.trackingUrl){
      try{const parsed=new URL(String(body.trackingUrl));if(parsed.protocol!=="https:")throw new Error("invalid");trackingUrl=parsed.toString();}
      catch{return json({error:"O link de rastreamento deve ser uma URL HTTPS válida."},400)}
    }
    if(nextStatus==="submitted"&&!providerOrderId&&!current.provider_order_id)
      return json({error:"Informe o número do pedido gerado no portal CJ antes de marcar como enviado."},400);
    if(current.provider_order_id&&providerOrderId&&current.provider_order_id!==providerOrderId)
      return json({error:"O número do pedido do fornecedor já está registrado e não pode ser substituído por outro."},409);
    if(nextStatus==="shipped"&&!trackingCode&&!trackingUrl)
      return json({error:"Informe o código ou link de rastreamento antes de marcar como enviado."},400);
    if(nextStatus==="delivered"&&current.status!=="shipped")
      return json({error:"A entrega só pode ser concluída após o registro do envio."},409);
    const groupStatus=({queued:"ready",submitted:"processing",accepted:"processing",processing:"processing",shipped:"shipped",delivered:"delivered",failed:"exception",cancelled:"cancelled",manual_review:"exception"})[nextStatus];
    const update=await env.DB.prepare(`UPDATE supplier_order_fulfillments SET status=?,
      provider_order_id=COALESCE(NULLIF(? ,''),provider_order_id),
      tracking_code=COALESCE(NULLIF(? ,''),tracking_code),
      tracking_url=COALESCE(NULLIF(? ,''),tracking_url),
      error_code=CASE WHEN ? IN ('failed','manual_review') THEN COALESCE(NULLIF(? ,''),error_code) ELSE NULL END,
      updated_at=CURRENT_TIMESTAMP WHERE id=? AND status=?`)
      .bind(nextStatus,providerOrderId,trackingCode,trackingUrl,nextStatus,text(body.errorCode,80),id,current.status).run();
    if(!update.meta?.changes)return json({error:"O subpedido foi atualizado por outra operação. Atualize a tela e tente novamente."},409);
    await env.DB.prepare("UPDATE order_delivery_groups SET status=?,updated_at=CURRENT_TIMESTAMP WHERE order_id=? AND supplier_id=? AND provider_code='cj_dropshipping'")
      .bind(groupStatus,current.order_id,current.supplier_id).run();
    await env.DB.prepare(`UPDATE orders SET
      shipping_status=CASE
        WHEN NOT EXISTS(SELECT 1 FROM order_delivery_groups WHERE order_id=? AND status<>'delivered') THEN 'delivered'
        WHEN NOT EXISTS(SELECT 1 FROM order_delivery_groups WHERE order_id=? AND status NOT IN ('shipped','delivered')) THEN 'shipped'
        ELSE shipping_status END,
      status=CASE
        WHEN NOT EXISTS(SELECT 1 FROM order_delivery_groups WHERE order_id=? AND status<>'delivered') THEN 'delivered'
        WHEN NOT EXISTS(SELECT 1 FROM order_delivery_groups WHERE order_id=? AND status NOT IN ('shipped','delivered')) THEN 'shipped'
        ELSE status END,updated_at=CURRENT_TIMESTAMP WHERE id=?`)
      .bind(current.order_id,current.order_id,current.order_id,current.order_id,current.order_id).run();
    await audit(env,user.id,"supplier.fulfillment.update","supplier_order_fulfillment",id,
      {from:current.status,to:nextStatus,providerOrderId:providerOrderId||current.provider_order_id||null,hasTracking:Boolean(trackingCode||trackingUrl)},request);
    return json({ok:true,status:nextStatus});
  }


  if(path==="admin/service-customers" && method==="GET"){
    const allowed=await requireBusinessPermission(env,user,"service_quotes","view")||await requireBusinessPermission(env,user,"service_contracts","view")||await requireBusinessPermission(env,user,"service_orders","view");
    if(!allowed)return json({error:"Permissão insuficiente."},403);
    const q=text(url.searchParams.get("q"),120),like="%"+q+"%";
    const {results=[]}=await env.DB.prepare("SELECT id,name,email,phone FROM customers WHERE status='active' AND (?='' OR name LIKE ? OR email LIKE ? OR phone LIKE ?) ORDER BY name LIMIT 500").bind(q,like,like,like).all();
    return json({customers:results});
  }
  // WOG V5.3.0 — Serviços, orçamentos, propostas, contratos e ordens de serviço.
  if(path==="admin/services" && method==="GET"){
    if(!await requireBusinessPermission(env,user,"services","view"))return json({error:"Permissão insuficiente."},403);
    const {results=[]}=await env.DB.prepare("SELECT * FROM wog_services ORDER BY active DESC,sort_order,category,name").all();
    return json({services:results});
  }
  if(path==="admin/services" && method==="POST"){
    if(!await requireBusinessPermission(env,user,"services","manage"))return json({error:"Permissão insuficiente."},403);
    const b=await requireBody(request),name=text(b?.name,180),category=text(b?.category,100),slug=slugify(b?.slug||name);
    const pricing=["fixed","quote","both"].includes(b?.pricingType)?b.pricingType:"quote";
    const mode=["remote","onsite","hybrid"].includes(b?.deliveryMode)?b.deliveryMode:"remote";
    const price=b?.priceCents===""||b?.priceCents==null?null:Math.round(Number(b.priceCents));
    if(!name||!category||!slug||!Number.isInteger(price===null?0:price)||(price!==null&&price<0)||(pricing==="fixed"&&price===null))
      return json({error:"Informe nome, categoria e preço válido para serviço com preço fixo."},400);
    const id=randomId();
    try{await env.DB.prepare("INSERT INTO wog_services(id,category,name,slug,short_description,description,delivery_mode,pricing_type,price_cents,estimated_days,active,sort_order) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(id,category,name,slug,text(b.shortDescription,300),text(b.description,5000),mode,pricing,price,Math.max(0,Math.min(365,Number(b.estimatedDays)||0)),b.active===false?0:1,Math.round(Number(b.sortOrder)||0)).run();}
    catch(e){return json({error:"Não foi possível cadastrar. Verifique se o slug já está em uso."},409);}
    await audit(env,user.id,"service.create","wog_service",id,{name,category,pricing},request);
    return json({ok:true,id},201);
  }
  if(path==="admin/services/import-catalog" && method==="POST"){
    if(!await requireBusinessPermission(env,user,"services","manage"))return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request),rows=Array.isArray(body?.services)?body.services:[];
    if(!rows.length||rows.length>250)return json({error:"O catálogo deve conter entre 1 e 250 serviços."},400);
    let imported=0,updated=0;
    for(let i=0;i<rows.length;i++){
      const row=rows[i]||{},code=text(row.code,30),category=text(row.category,120),name=text(row.name,180);
      const description=text(row.description,3000),unit=text(row.unit,80)||"serviço",notes=text(row.notes,1500);
      const min=row.minPriceCents==null?null:Math.round(Number(row.minPriceCents));
      const recommended=row.recommendedPriceCents==null?null:Math.round(Number(row.recommendedPriceCents));
      const max=row.maxPriceCents==null?null:Math.round(Number(row.maxPriceCents));
      if(!code||!category||!name||[min,recommended,max].some(v=>v!==null&&(!Number.isSafeInteger(v)||v<0)))
        return json({error:"Registro inválido na posição "+(i+1)+" do catálogo."},400);
      const modeText=text(row.deliveryMode,120).toLowerCase();
      const mode=modeText.includes("remoto")&&modeText.includes("presencial")?"hybrid":modeText.includes("presencial")||modeText.includes("laboratório")?"onsite":"remote";
      const pricing=recommended===null?"quote":"fixed",slug=slugify(code+"-"+name);
      const existing=await env.DB.prepare("SELECT id FROM wog_services WHERE service_code=?").bind(code).first();
      const id=existing?.id||randomId();
      await env.DB.prepare(`INSERT INTO wog_services(id,category,name,slug,short_description,description,delivery_mode,pricing_type,price_cents,estimated_days,active,sort_order,service_code,billing_unit,min_price_cents,recommended_price_cents,max_price_cents,recurrence,commercial_notes)
        VALUES(?,?,?,?,?,?,?,?,?,0,1,?,?,?,?,?,?,?,?)
        ON CONFLICT(service_code) DO UPDATE SET category=excluded.category,name=excluded.name,slug=excluded.slug,
        short_description=excluded.short_description,description=excluded.description,delivery_mode=excluded.delivery_mode,
        pricing_type=excluded.pricing_type,price_cents=excluded.price_cents,sort_order=excluded.sort_order,
        billing_unit=excluded.billing_unit,min_price_cents=excluded.min_price_cents,
        recommended_price_cents=excluded.recommended_price_cents,max_price_cents=excluded.max_price_cents,
        recurrence=excluded.recurrence,commercial_notes=excluded.commercial_notes,active=1,updated_at=CURRENT_TIMESTAMP`)
        .bind(id,category,name,slug,description.slice(0,300),description,mode,pricing,recommended,i,code,unit,min,recommended,max,text(row.recurrence,80)||"Avulso",notes).run();
      if(existing)updated++;else imported++;
    }
    await audit(env,user.id,"service.catalog.import","wog_service_catalog",null,{total:rows.length,imported,updated},request);
    return json({ok:true,total:rows.length,imported,updated,message:"Catálogo importado sem duplicar códigos existentes."});
  }
  const serviceMatch=path.match(/^admin\/services\/([a-f0-9-]+)$/i);
  if(serviceMatch&&method==="PATCH"){
    if(!await requireBusinessPermission(env,user,"services","manage"))return json({error:"Permissão insuficiente."},403);
    const b=await requireBody(request),id=serviceMatch[1],old=await env.DB.prepare("SELECT * FROM wog_services WHERE id=?").bind(id).first();
    if(!old)return json({error:"Serviço não encontrado."},404);
    const name=text(b?.name??old.name,180),category=text(b?.category??old.category,100),pricing=["fixed","quote","both"].includes(b?.pricingType)?b.pricingType:old.pricing_type;
    const price=b?.priceCents===undefined?old.price_cents:(b.priceCents===""||b.priceCents===null?null:Math.round(Number(b.priceCents)));
    if(!name||!category||(pricing==="fixed"&&price===null)||price!==null&&(!Number.isInteger(price)||price<0))return json({error:"Dados do serviço inválidos."},400);
    try{await env.DB.prepare("UPDATE wog_services SET category=?,name=?,slug=?,short_description=?,description=?,delivery_mode=?,pricing_type=?,price_cents=?,estimated_days=?,active=?,sort_order=?,updated_at=CURRENT_TIMESTAMP WHERE id=?")
      .bind(category,name,slugify(b?.slug||name),text(b?.shortDescription??old.short_description,300),text(b?.description??old.description,5000),["remote","onsite","hybrid"].includes(b?.deliveryMode)?b.deliveryMode:old.delivery_mode,pricing,price,Math.max(0,Math.min(365,Number(b?.estimatedDays??old.estimated_days)||0)),b?.active===undefined?old.active:(b.active?1:0),Math.round(Number(b?.sortOrder??old.sort_order)||0),id).run();}
    catch(e){return json({error:"Não foi possível atualizar. Verifique o slug."},409);}
    await audit(env,user.id,"service.update","wog_service",id,{name,active:b?.active},request);
    return json({ok:true});
  }
  if(path==="admin/service-quote-requests"&&method==="GET"){
    if(!await requireBusinessPermission(env,user,"service_quotes","view"))return json({error:"Permissão insuficiente."},403);
    const {results=[]}=await env.DB.prepare("SELECT q.*,s.name AS service_name FROM service_quote_requests q LEFT JOIN wog_services s ON s.id=q.service_id ORDER BY CASE q.status WHEN 'new' THEN 0 WHEN 'in_review' THEN 1 ELSE 2 END,q.created_at DESC LIMIT 500").all();
    return json({requests:results});
  }
  const quoteMatch=path.match(/^admin\/service-quote-requests\/([a-f0-9-]+)$/i);
  if(quoteMatch&&method==="PATCH"){
    if(!await requireBusinessPermission(env,user,"service_quotes","manage"))return json({error:"Permissão insuficiente."},403);
    const b=await requireBody(request),status=text(b?.status,30),allowed=["new","in_review","proposal_sent","approved","rejected","closed"];
    if(!allowed.includes(status))return json({error:"Status de orçamento inválido."},400);
    const result=await env.DB.prepare("UPDATE service_quote_requests SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(status,quoteMatch[1]).run();
    if(!result.meta?.changes)return json({error:"Solicitação não encontrada."},404);
    await audit(env,user.id,"service_quote.status","service_quote_request",quoteMatch[1],{status},request);
    return json({ok:true});
  }
  const quoteConvertMatch=path.match(/^admin\/service-quote-requests\/([a-f0-9-]+)\/convert-customer$/i);
  if(quoteConvertMatch&&method==="POST"){
    if(!await requireBusinessPermission(env,user,"service_quotes","manage"))return json({error:"Permissão insuficiente."},403);
    const quote=await env.DB.prepare("SELECT * FROM service_quote_requests WHERE id=?").bind(quoteConvertMatch[1]).first();
    if(!quote)return json({error:"Solicitação não encontrada."},404);
    if(quote.customer_id)return json({ok:true,customerId:quote.customer_id,existing:true});
    let customer=await env.DB.prepare("SELECT id FROM customers WHERE lower(email)=? ORDER BY created_at DESC LIMIT 1").bind(quote.customer_email.toLowerCase()).first();
    if(!customer){const id=randomId();await env.DB.prepare("INSERT INTO customers(id,name,email,phone,status) VALUES(?,?,?,?, 'active')").bind(id,quote.customer_name,quote.customer_email,quote.customer_phone).run();customer={id};}
    await env.DB.prepare("UPDATE service_quote_requests SET customer_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(customer.id,quote.id).run();
    const digits=String(quote.customer_phone||"").replace(/\D/g,""),phoneE164=String(quote.customer_phone||"").startsWith("+")?"+"+digits:(digits.length>=10&&digits.length<=11?"+55"+digits:"+"+digits);
    if(digits.length>=10&&digits.length<=15)await env.DB.prepare("INSERT INTO crm_contacts(id,customer_id,phone_e164,display_name) VALUES(?,?,?,?) ON CONFLICT(phone_e164) DO UPDATE SET customer_id=excluded.customer_id,updated_at=CURRENT_TIMESTAMP").bind(randomId(),customer.id,phoneE164,quote.customer_name).run();
    await audit(env,user.id,"service_quote.convert_customer","customer",customer.id,{quoteId:quote.id,email:quote.customer_email},request);
    return json({ok:true,customerId:customer.id});
  }
  if(path==="admin/service-proposals"&&method==="GET"){
    if(!await requireBusinessPermission(env,user,"service_quotes","view"))return json({error:"Permissão insuficiente."},403);
    const {results=[]}=await env.DB.prepare("SELECT p.*,c.name AS customer_name FROM service_proposals p LEFT JOIN customers c ON c.id=p.customer_id ORDER BY p.created_at DESC LIMIT 500").all();
    return json({proposals:results});
  }
  const proposalMatch=path.match(/^admin\/service-proposals\/([a-f0-9-]+)$/i);
  if(proposalMatch&&method==="GET"){
    if(!await requireBusinessPermission(env,user,"service_quotes","view"))return json({error:"Permissão insuficiente."},403);
    const proposal=await env.DB.prepare("SELECT p.*,c.name AS customer_name,c.email AS customer_email,c.phone AS customer_phone FROM service_proposals p LEFT JOIN customers c ON c.id=p.customer_id WHERE p.id=?").bind(proposalMatch[1]).first();
    if(!proposal)return json({error:"Proposta não encontrada."},404);
    const {results=[]}=await env.DB.prepare("SELECT * FROM service_proposal_items WHERE proposal_id=? ORDER BY sort_order,created_at").bind(proposalMatch[1]).all();
    return json({proposal,items:results});
  }
  if(path==="admin/service-proposals"&&method==="POST"){
    if(!await requireBusinessPermission(env,user,"service_quotes","manage"))return json({error:"Permissão insuficiente."},403);
    const b=await requireBody(request),title=text(b?.title,180),quoteId=text(b?.quoteRequestId,80)||null;
    let customerId=text(b?.customerId,80)||null;
    const inputItems=Array.isArray(b?.items)?b.items.slice(0,50):[];
    if(!title)return json({error:"Informe o título da proposta."},400);
    if(quoteId){const quote=await env.DB.prepare("SELECT id,customer_id FROM service_quote_requests WHERE id=?").bind(quoteId).first();if(!quote)return json({error:"Solicitação de orçamento não encontrada."},404);customerId=customerId||quote.customer_id||null;}
    if(customerId&&!await env.DB.prepare("SELECT id FROM customers WHERE id=?").bind(customerId).first())return json({error:"Cliente não encontrado."},404);
    const items=[];
    for(let i=0;i<inputItems.length;i++){
      const x=inputItems[i]||{},description=text(x.description,500),quantity=Number(x.quantity),unitPrice=Math.round(Number(x.unitPriceCents)),discount=Math.round(Number(x.discountCents)||0);
      if(!description||!Number.isFinite(quantity)||quantity<=0||quantity>100000||!Number.isSafeInteger(unitPrice)||unitPrice<0||!Number.isSafeInteger(discount)||discount<0)return json({error:"Revise quantidade, descrição, preço e desconto do item "+(i+1)+"."},400);
      const gross=Math.round(quantity*unitPrice),subtotal=Math.max(0,gross-discount);
      if(discount>gross)return json({error:"O desconto não pode superar o valor bruto do item "+(i+1)+"."},400);
      items.push({id:randomId(),serviceId:text(x.serviceId,80)||null,serviceCode:text(x.serviceCode,30),description,billingUnit:text(x.billingUnit,80)||"serviço",quantity,unitPrice,discount,subtotal,notes:text(x.notes,1000),sortOrder:i});
    }
    const total=items.length?items.reduce((sum,x)=>sum+x.subtotal,0):Math.round(Number(b?.totalCents)||0);
    if(!Number.isSafeInteger(total)||total<0)return json({error:"Informe um valor total válido."},400);
    const number="PROP-"+new Date().toISOString().slice(0,10).replace(/-/g,"")+"-"+crypto.randomUUID().slice(0,6).toUpperCase(),id=randomId();
    const batch=[env.DB.prepare("INSERT INTO service_proposals(id,quote_request_id,customer_id,proposal_number,title,description,total_cents,status,valid_until,created_by) VALUES(?,?,?,?,?,?,?,'draft',?,?)").bind(id,quoteId,customerId,number,title,text(b?.description,5000),total,text(b?.validUntil,10)||null,user.id)];
    for(const x of items)batch.push(env.DB.prepare("INSERT INTO service_proposal_items(id,proposal_id,service_id,service_code,description,billing_unit,quantity,unit_price_cents,discount_cents,subtotal_cents,notes,sort_order) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").bind(x.id,id,x.serviceId,x.serviceCode,x.description,x.billingUnit,x.quantity,x.unitPrice,x.discount,x.subtotal,x.notes,x.sortOrder));
    await env.DB.batch(batch);
    if(quoteId)await env.DB.prepare("UPDATE service_quote_requests SET status='proposal_sent',customer_id=COALESCE(customer_id,?),updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(customerId,quoteId).run();
    await audit(env,user.id,"service_proposal.create","service_proposal",id,{number,total,itemCount:items.length},request);
    return json({ok:true,id,proposalNumber:number,totalCents:total},201);
  }
  if(proposalMatch&&method==="PATCH"){
    if(!await requireBusinessPermission(env,user,"service_quotes","manage"))return json({error:"Permissão insuficiente."},403);
    const b=await requireBody(request),status=b?.status===undefined?null:text(b.status,30);
    if(status!==null&&!["draft","sent","approved","rejected","expired","cancelled"].includes(status))return json({error:"Status de proposta inválido."},400);
    let signature=b?.signatureImageUrl;
    if(signature!==undefined&&signature!==null&&signature!==""){
      try{const u=new URL(String(signature));if(u.protocol!=="https:"||u.hostname!=="res.cloudinary.com")return json({error:"A assinatura deve ser uma imagem HTTPS hospedada no Cloudinary."},400);signature=u.toString();}
      catch{return json({error:"Endereço de assinatura inválido."},400);}
    }else if(signature==="")signature=null;
    const old=await env.DB.prepare("SELECT id FROM service_proposals WHERE id=?").bind(proposalMatch[1]).first();
    if(!old)return json({error:"Proposta não encontrada."},404);
    if(status!==null)await env.DB.prepare("UPDATE service_proposals SET status=?,approved_at=CASE WHEN ?='approved' THEN CURRENT_TIMESTAMP ELSE approved_at END,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(status,status,proposalMatch[1]).run();
    if(signature!==undefined)await env.DB.prepare("UPDATE service_proposals SET signature_image_url=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(signature||null,proposalMatch[1]).run();
    await audit(env,user.id,"service_proposal.update","service_proposal",proposalMatch[1],{status,signatureChanged:signature!==undefined},request);
    return json({ok:true});
  }

  if(path==="admin/service-contracts"&&method==="GET"){
    if(!await requireBusinessPermission(env,user,"service_contracts","view"))return json({error:"Permissão insuficiente."},403);
    const {results=[]}=await env.DB.prepare("SELECT c.*,u.name AS customer_name FROM service_contracts c JOIN customers u ON u.id=c.customer_id ORDER BY CASE c.status WHEN 'active' THEN 0 ELSE 1 END,c.next_due_date,c.created_at DESC LIMIT 500").all();
    return json({contracts:results});
  }
  if(path==="admin/service-contracts"&&method==="POST"){
    if(!await requireBusinessPermission(env,user,"service_contracts","manage"))return json({error:"Permissão insuficiente."},403);
    const b=await requireBody(request),customerId=text(b?.customerId,80),title=text(b?.title,180),cycle=text(b?.billingCycle,20),amount=Math.round(Number(b?.amountCents)||0),start=text(b?.startDate,10);
    if(!customerId||!title||!["monthly","yearly","one_time"].includes(cycle)||amount<0||!Number.isSafeInteger(amount)||!/^\\d{4}-\\d{2}-\\d{2}$/.test(start))return json({error:"Informe cliente, título, periodicidade, valor e data inicial válidos."},400);
    if(!await env.DB.prepare("SELECT id FROM customers WHERE id=?").bind(customerId).first())return json({error:"Cliente não encontrado."},404);
    const number="CTR-"+new Date().toISOString().slice(0,10).replace(/-/g,"")+"-"+crypto.randomUUID().slice(0,6).toUpperCase(),id=randomId();
    await env.DB.prepare("INSERT INTO service_contracts(id,customer_id,proposal_id,contract_number,title,scope_description,billing_cycle,amount_cents,start_date,end_date,next_due_date,renewal_type,status,sla_json,notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(id,customerId,text(b?.proposalId,80)||null,number,title,text(b?.scopeDescription,5000),cycle,amount,start,text(b?.endDate,10)||null,text(b?.nextDueDate,10)||start,["automatic","manual"].includes(b?.renewalType)?b.renewalType:"manual",["draft","active"].includes(b?.status)?b.status:"draft",JSON.stringify(b?.sla&&typeof b.sla==="object"?b.sla:{}),text(b?.notes,3000),user.id).run();
    await audit(env,user.id,"service_contract.create","service_contract",id,{number,cycle,amount},request);
    return json({ok:true,id,contractNumber:number},201);
  }
  const contractMatch=path.match(/^admin\/service-contracts\/([a-f0-9-]+)$/i);
  if(contractMatch&&method==="PATCH"){
    if(!await requireBusinessPermission(env,user,"service_contracts","manage"))return json({error:"Permissão insuficiente."},403);
    const b=await requireBody(request),status=text(b?.status,30);
    if(!["draft","active","suspended","expired","cancelled"].includes(status))return json({error:"Status de contrato inválido."},400);
    const result=await env.DB.prepare("UPDATE service_contracts SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(status,contractMatch[1]).run();
    if(!result.meta?.changes)return json({error:"Contrato não encontrado."},404);
    await audit(env,user.id,"service_contract.status","service_contract",contractMatch[1],{status},request);
    return json({ok:true});
  }
  if(path==="admin/service-orders"&&method==="GET"){
    if(!await requireBusinessPermission(env,user,"service_orders","view"))return json({error:"Permissão insuficiente."},403);
    const {results=[]}=await env.DB.prepare("SELECT o.*,c.name AS customer_name,s.name AS service_name FROM service_orders o JOIN customers c ON c.id=o.customer_id LEFT JOIN wog_services s ON s.id=o.service_id ORDER BY CASE o.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 ELSE 2 END,o.created_at DESC LIMIT 500").all();
    return json({orders:results});
  }
  if(path==="admin/service-orders"&&method==="POST"){
    if(!await requireBusinessPermission(env,user,"service_orders","manage"))return json({error:"Permissão insuficiente."},403);
    const b=await requireBody(request),customerId=text(b?.customerId,80),title=text(b?.title,180);
    if(!customerId||!title||!await env.DB.prepare("SELECT id FROM customers WHERE id=?").bind(customerId).first())return json({error:"Selecione um cliente existente e informe o título."},400);
    const number="OS-"+new Date().toISOString().slice(0,10).replace(/-/g,"")+"-"+crypto.randomUUID().slice(0,6).toUpperCase(),id=randomId(),status=["open","diagnosis","awaiting_approval","scheduled","in_progress"].includes(b?.status)?b.status:"open";
    await env.DB.prepare("INSERT INTO service_orders(id,customer_id,service_id,contract_id,proposal_id,order_number,title,description,status,priority,delivery_mode,scheduled_at,assigned_to,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(id,customerId,text(b?.serviceId,80)||null,text(b?.contractId,80)||null,text(b?.proposalId,80)||null,number,title,text(b?.description,5000),status,["low","normal","high","urgent"].includes(b?.priority)?b.priority:"normal",["remote","onsite","hybrid"].includes(b?.deliveryMode)?b.deliveryMode:"remote",text(b?.scheduledAt,30)||null,text(b?.assignedTo,80)||null,user.id).run();
    await audit(env,user.id,"service_order.create","service_order",id,{number,customerId},request);
    return json({ok:true,id,orderNumber:number},201);
  }
  const serviceOrderMatch=path.match(/^admin\/service-orders\/([a-f0-9-]+)$/i);
  if(serviceOrderMatch&&method==="PATCH"){
    if(!await requireBusinessPermission(env,user,"service_orders","manage"))return json({error:"Permissão insuficiente."},403);
    const b=await requireBody(request),status=text(b?.status,30),allowed=["open","diagnosis","awaiting_approval","scheduled","in_progress","completed","cancelled"];
    if(!allowed.includes(status))return json({error:"Status de ordem de serviço inválido."},400);
    const result=await env.DB.prepare("UPDATE service_orders SET status=?,completion_notes=COALESCE(?,completion_notes),completed_at=CASE WHEN ?='completed' THEN CURRENT_TIMESTAMP ELSE completed_at END,updated_at=CURRENT_TIMESTAMP WHERE id=?")
      .bind(status,b?.completionNotes===undefined?null:text(b.completionNotes,4000),status,serviceOrderMatch[1]).run();
    if(!result.meta?.changes)return json({error:"Ordem de serviço não encontrada."},404);
    await audit(env,user.id,"service_order.status","service_order",serviceOrderMatch[1],{status},request);
    return json({ok:true});
  }

  // V5.2.0 — Financeiro gerencial. Não duplica transações de gateways.
  if(path==="admin/finance/transactions" && method==="GET"){
    if(!await requireBusinessPermission(env,user,"finance","view")) return json({error:"Permissão insuficiente."},403);
    const q=text(url.searchParams.get("q"),120), like="%"+q+"%", type=text(url.searchParams.get("type"),20);
    const {results=[]}=await env.DB.prepare("SELECT t.id,t.account_id,t.order_id,t.transaction_type,t.category,t.description,t.amount_cents,t.due_date,t.paid_at,t.status,t.external_reference,t.created_at,a.name AS account_name,o.order_number FROM financial_transactions t LEFT JOIN financial_accounts a ON a.id=t.account_id LEFT JOIN orders o ON o.id=t.order_id WHERE (?='' OR t.description LIKE ? OR t.category LIKE ? OR t.external_reference LIKE ? OR o.order_number LIKE ?) AND (?='' OR t.transaction_type=?) ORDER BY CASE WHEN t.status='pending' THEN 0 WHEN t.status='overdue' THEN 1 ELSE 2 END,t.due_date ASC,t.created_at DESC LIMIT 500").bind(q,like,like,like,like,type,type).all();
    const totals=await env.DB.prepare("SELECT transaction_type,status,COUNT(*) AS quantity,COALESCE(SUM(amount_cents),0) AS amount_cents FROM financial_transactions GROUP BY transaction_type,status").all();
    const accounts=await env.DB.prepare("SELECT id,name,account_type,opening_balance_cents,active FROM financial_accounts WHERE active=1 ORDER BY name").all();
    return json({transactions:results,totals:totals.results||[],accounts:accounts.results||[]});
  }
  if(path==="admin/finance/transactions" && method==="POST"){
    if(!await requireBusinessPermission(env,user,"finance","manage")) return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request), type=["receivable","payable"].includes(body?.transactionType)?body.transactionType:null;
    const category=text(body?.category,80), description=text(body?.description,240), amount=Math.round(Number(body?.amountCents));
    const dueDate=text(body?.dueDate,10), accountId=text(body?.accountId,80)||null;
    if(!type||!category||!description||!Number.isSafeInteger(amount)||amount<=0||!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return json({error:"Informe tipo, categoria, descrição, valor positivo e vencimento válido."},400);
    if(accountId && !await env.DB.prepare("SELECT id FROM financial_accounts WHERE id=? AND active=1").bind(accountId).first()) return json({error:"Conta financeira não encontrada ou inativa."},400);
    const id=randomId();
    await env.DB.prepare("INSERT INTO financial_transactions(id,account_id,transaction_type,category,description,amount_cents,due_date,status,external_reference,created_by) VALUES(?,?,?,?,?,?,?,'pending',?,?)")
      .bind(id,accountId,type,category,description,amount,dueDate,text(body.externalReference,160)||null,user.id).run();
    await audit(env,user.id,"finance.transaction.create","financial_transaction",id,{type,amountCents:amount,dueDate},request);
    return json({ok:true,id},201);
  }
  const financeMatch=path.match(/^admin\/finance\/transactions\/([a-f0-9-]+)$/i);
  if(financeMatch && method==="PATCH"){
    if(!await requireBusinessPermission(env,user,"finance","manage")) return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request), status=["paid","cancelled"].includes(body?.status)?body.status:null;
    if(!status)return json({error:"Status financeiro inválido. Utilize baixa ou cancelamento."},400);
    const reason=text(body?.reason,500);
    if(status==="cancelled"&&!reason)return json({error:"Informe o motivo do cancelamento."},400);
    const current=await env.DB.prepare("SELECT id,status FROM financial_transactions WHERE id=?").bind(financeMatch[1]).first();
    if(!current)return json({error:"Lançamento não encontrado."},404);
    if(!["pending","overdue"].includes(current.status))return json({error:"Lançamentos baixados ou cancelados não podem ser reabertos ou alterados."},409);
    const result=await env.DB.prepare("UPDATE financial_transactions SET status=?,paid_at=CASE WHEN ?='paid' THEN CURRENT_TIMESTAMP ELSE NULL END,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status IN ('pending','overdue')")
      .bind(status,status,financeMatch[1]).run();
    if(!result.meta?.changes)return json({error:"O lançamento foi alterado por outra operação. Atualize a tela."},409);
    await audit(env,user.id,"finance.transaction.status","financial_transaction",financeMatch[1],{status,reason},request);
    return json({ok:true});
  }

  // V5.2.0 — Cadastro de transportadoras e regras de frete local.
  if(path==="admin/carriers" && method==="GET"){
    if(!await requireBusinessPermission(env,user,"carriers","view")) return json({error:"Permissão insuficiente."},403);
    const q=text(url.searchParams.get("q"),120), like="%"+q+"%";
    const {results=[]}=await env.DB.prepare("SELECT id,name,contact_name,email,phone,service_regions_json,status,contract_reference,created_at FROM carriers WHERE (?='' OR name LIKE ? OR contact_name LIKE ? OR email LIKE ? OR phone LIKE ?) ORDER BY name LIMIT 500").bind(q,like,like,like,like).all();
    return json({carriers:results});
  }
  if(path==="admin/carriers" && method==="POST"){
    if(!await requireBusinessPermission(env,user,"carriers","manage")) return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request), name=text(body?.name,180);
    if(!name)return json({error:"Informe o nome da transportadora."},400);
    const regions=Array.isArray(body.serviceRegions)?body.serviceRegions.map(x=>text(x,100)).filter(Boolean).slice(0,30):[];
    const id=randomId(), status=["active","inactive","blocked"].includes(body.status)?body.status:"pending";
    await env.DB.prepare("INSERT INTO carriers(id,name,contact_name,email,phone,service_regions_json,status,contract_reference,notes) VALUES(?,?,?,?,?,?,?,?,?)")
      .bind(id,name,text(body.contactName,160),text(body.email,190).toLowerCase(),text(body.phone,40),JSON.stringify(regions),status,text(body.contractReference,120),text(body.notes,2000)).run();
    await audit(env,user.id,"carrier.create","carrier",id,{name,status},request);
    return json({ok:true,id},201);
  }
  if(path==="admin/freight/rates" && method==="GET"){
    if(!await requireBusinessPermission(env,user,"freight","view")) return json({error:"Permissão insuficiente."},403);
    const {results=[]}=await env.DB.prepare("SELECT id,name,city,state,delivery_mode,base_price_cents,per_km_cents,minimum_price_cents,price_per_kg_cents,active,valid_from,valid_until FROM freight_rate_tables ORDER BY state,city,delivery_mode").all();
    return json({rates:results});
  }
  if(path==="admin/freight/rates" && method==="POST"){
    if(!await requireBusinessPermission(env,user,"freight","manage")) return json({error:"Permissão insuficiente."},403);
    const body=await requireBody(request), name=text(body?.name,160), city=text(body?.city,100), state=text(body?.state,2).toUpperCase(), mode=["taxi","motoboy","private_driver","carrier"].includes(body?.deliveryMode)?body.deliveryMode:null;
    const base=Math.round(Number(body?.basePriceCents||0)), perKm=Math.round(Number(body?.perKmCents||0)), minimum=Math.round(Number(body?.minimumPriceCents||0)), perKg=Math.round(Number(body?.pricePerKgCents||0));
    if(!name||!city||state.length!==2||!mode||[base,perKm,minimum,perKg].some(n=>!Number.isSafeInteger(n)||n<0))return json({error:"Informe região, modalidade e valores válidos em centavos."},400);
    const id=randomId();
    await env.DB.prepare("INSERT INTO freight_rate_tables(id,name,city,state,delivery_mode,base_price_cents,per_km_cents,minimum_price_cents,price_per_kg_cents,active) VALUES(?,?,?,?,?,?,?,?,?,1)")
      .bind(id,name,city,state,mode,base,perKm,minimum,perKg).run();
    await audit(env,user.id,"freight.rate.create","freight_rate_table",id,{city,state,mode,minimum},request);
    return json({ok:true,id},201);
  }

  return json({error:"Rota não encontrada."},404);
}
export async function onRequest(context) {
  try { return await route(context.request,context.env); }
  catch (error) {
    // Detalhes ficam somente nos logs do Cloudflare; nunca são enviados ao navegador.
    console.error("[WOG V5 API] Falha não tratada:", {
      method: context.request.method,
      path: new URL(context.request.url).pathname,
      message: error?.message || String(error),
      stack: error?.stack || null
    });
    return json({error:"Erro interno ao processar a solicitação."},500);
  }
}