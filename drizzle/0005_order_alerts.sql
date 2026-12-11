CREATE TABLE IF NOT EXISTS order_alerts (
  order_id TEXT PRIMARY KEY REFERENCES orders(id),
  created_at TEXT NOT NULL,
  email_status TEXT NOT NULL DEFAULT 'not_configured',
  whatsapp_status TEXT NOT NULL DEFAULT 'not_configured'
);
CREATE TRIGGER IF NOT EXISTS queue_order_alert AFTER INSERT ON orders
BEGIN
  INSERT OR IGNORE INTO order_alerts(order_id, created_at) VALUES(NEW.id, NEW.created_at);
END;
