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
export const siteMigration = sqliteTable("site_migration", {
 id:text("id").primaryKey(), completed:text("completed").notNull(), record_count:real("record_count").notNull(),
});
