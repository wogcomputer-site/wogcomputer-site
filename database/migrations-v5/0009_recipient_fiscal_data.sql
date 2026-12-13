-- WOG COMPUTER V5.2.3 - Dados fiscais do destinatário
-- Dados sensíveis são armazenados criptografados no backend; não gravar CPF/CNPJ em texto puro.
ALTER TABLE orders ADD COLUMN recipient_document_enc TEXT;
ALTER TABLE orders ADD COLUMN recipient_document_type TEXT;
