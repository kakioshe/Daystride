import { sqliteTable, text, real, index } from "drizzle-orm/sqlite-core";
export const records = sqliteTable("records", {
  id: text("id").primaryKey(),
  date: text("date").notNull(),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  value: real("value"),
  details: text("details").notNull().default("{}"),
  updated: text("updated").notNull(),
}, t => [index("records_date_kind").on(t.date,t.kind)]);
export const secondaryRecords = sqliteTable("secondary_records", {
  id: text("id").primaryKey(),
  date: text("date").notNull(),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  value: real("value"),
  details: text("details").notNull().default("{}"),
  updated: text("updated").notNull(),
}, t => [index("secondary_records_date_kind").on(t.date,t.kind)]);
export const siteMigration = sqliteTable("site_migration", {
 id:text("id").primaryKey(), completed:text("completed").notNull(), record_count:real("record_count").notNull(),
});

// Notification data is separate from fitness records and migrations are additive.
export const pushSubscriptions = sqliteTable("push_subscriptions", {
  id: text("id").primaryKey(),
  endpoint: text("endpoint").notNull(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  owner: text("owner").notNull(),
  updated: text("updated").notNull(),
});
export const pushDeliveries = sqliteTable("push_deliveries", {
  id: text("id").primaryKey(),
  subscriptionId: text("subscription_id").notNull(),
  scheduledAt: text("scheduled_at").notNull(),
  status: text("status").notNull(),
  updated: text("updated").notNull(),
});
export const pushSettings = sqliteTable("push_settings", {
  id: text("id").primaryKey(),
  value: text("value").notNull(),
});
