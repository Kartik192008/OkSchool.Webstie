import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

// Categories are managed in the admin panel and drive the home page tabs.
// `id` is a stable kebab-case slug used as `documents.category`.
export const categoriesTable = pgTable("categories", {
  id: text("id").primaryKey(),
  label: text("label").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Category = typeof categoriesTable.$inferSelect;
