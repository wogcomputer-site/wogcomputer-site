-- WOG COMPUTER V5.2.5 — permissões independentes do CRM Omnichannel
-- Aditiva: não altera permissões existentes nem concede acesso ao módulo Clientes.
INSERT OR IGNORE INTO permissions(id,module,action,description) VALUES
('v525-crm-view','crm','view','Consultar caixa de entrada, conversas e funil CRM'),
('v525-crm-reply','crm','reply','Responder conversas CRM dentro da janela permitida'),
('v525-crm-manage','crm','manage','Gerenciar conversas, atribuições e oportunidades CRM');

-- O Superadministrador mantém acesso integral; os demais perfis recebem apenas grants explícitos.
INSERT OR IGNORE INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r CROSS JOIN permissions p
WHERE lower(r.name)='superadministrador' AND p.id IN ('v525-crm-view','v525-crm-reply','v525-crm-manage');
