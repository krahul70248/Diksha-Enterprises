ALTER TABLE orders ADD COLUMN quote_total INTEGER;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN payment_state TEXT NOT NULL DEFAULT 'Awaiting quote';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN courier_name TEXT;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN tracking_number TEXT;
