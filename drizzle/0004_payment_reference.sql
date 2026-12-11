ALTER TABLE orders ADD COLUMN payment_reference TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX orders_verified_payment_reference ON orders(payment_reference) WHERE payment_state='Payment verified by owner' AND payment_reference IS NOT NULL;
