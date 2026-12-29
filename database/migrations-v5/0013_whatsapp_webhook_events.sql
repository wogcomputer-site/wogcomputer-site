-- WOG COMPUTER V5.2.5 — recepção durável de eventos WhatsApp
-- Migration aditiva. Aplicar somente após backup e auditoria do D1 Preview.
-- O payload pode conter dados pessoais; acesso deve permanecer restrito e a política
-- de retenção/exclusão será implementada junto ao CRM Omnichannel.
CREATE TABLE IF NOT EXISTS whatsapp_webhook_events (
  id TEXT PRIMARY KEY,
  waba_id TEXT,
  phone_number_id TEXT,
  event_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  processed_at TEXT,
  processing_status TEXT NOT NULL DEFAULT 'received',
  processing_error TEXT
);
CREATE INDEX IF NOT EXISTS idx_whatsapp_webhook_events_status
  ON whatsapp_webhook_events(processing_status,received_at);
CREATE INDEX IF NOT EXISTS idx_whatsapp_webhook_events_phone
  ON whatsapp_webhook_events(phone_number_id,received_at);
