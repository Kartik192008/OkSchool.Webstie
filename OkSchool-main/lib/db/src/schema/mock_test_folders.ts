import { pgTable, serial, text, integer, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

/**
 * A "folder" for mock tests, keyed by the test `section` value
 * (e.g. "CBSE", "JEE", "CUET"). A folder can be free or a paid
 * premium bundle with a description and price (in paise).
 */
export const mockTestFoldersTable = pgTable("mock_test_folders", {
  id: serial("id").primaryKey(),
  section: text("section").notNull(),
  title: text("title").notNull().default(""),
  description: text("description").notNull().default(""),
  isPaid: integer("is_paid").notNull().default(0),
  price: integer("price").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  sectionUq: uniqueIndex("mock_test_folders_section_uq").on(table.section),
}));

export const insertMockTestFolderSchema = createInsertSchema(mockTestFoldersTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertMockTestFolder = z.infer<typeof insertMockTestFolderSchema>;
export type MockTestFolder = typeof mockTestFoldersTable.$inferSelect;
