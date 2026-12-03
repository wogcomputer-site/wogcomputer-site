-- WOG COMPUTER V5.1.0 — persistência do serviço cotado e proteção contra etiquetas duplicadas.
-- Migration aditiva: não remove nem recria dados existentes.
ALTER TABLE orders ADD COLUMN shipping_service_id INTEGER;
CREATE UNIQUE INDEX IF NOT EXISTS idx_shipments_single_active_order
ON shipments(order_id) WHERE status IN ('creating','in_cart','checkout_error','purchased','generating','generated','printed','posted','delivered');
