import { pgTable, serial, text, integer, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

/**
 * A "reference article" — a Wikipedia-style multi-page knowledge entry that
 * the admin can upload as a JSON file. One JSON file = one topic = multiple
 * pages. Each article has a clean slug so it can be linked from Google
 * searches and shared publicly.
 */
export const referenceArticlesTable = pgTable("reference_articles", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  // JSON: array of pages. Each page: { heading, content, image?, imageCaption?, facts? }
  pages: text("pages").notNull(),
  // Comma-separated keywords for search
  keywords: text("keywords").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  slugUq: uniqueIndex("reference_articles_slug_uq").on(table.slug),
  titleIdx: index("reference_articles_title_idx").on(table.title),
}));

export const insertReferenceArticleSchema = createInsertSchema(referenceArticlesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertReferenceArticle = z.infer<typeof insertReferenceArticleSchema>;
export type ReferenceArticle = typeof referenceArticlesTable.$inferSelect;
