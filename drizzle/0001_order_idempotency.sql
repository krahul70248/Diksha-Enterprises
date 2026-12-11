ALTER TABLE orders ADD COLUMN request_key TEXT;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN request_fingerprint TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS orders_request_key_unique ON orders(request_key) WHERE request_key IS NOT NULL;
