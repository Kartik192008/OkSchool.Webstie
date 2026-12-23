import { pgTable, text, integer, timestamp, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

// Define the reference notes table
export const referenceNotesTable = pgTable("reference_notes", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  description: text("description").notNull(),
  subject: text("subject").notNull(),
  section: text("section").notNull(),
  keywords: text("keywords"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Schema for inserting a new reference note
export const insertReferenceNoteSchema = createInsertSchema(referenceNotesTable).omit({ id: true, createdAt: true, updatedAt: true });

export type InsertReferenceNote = z.infer<typeof insertReferenceNoteSchema>;

export type ReferenceNote = typeof referenceNotesTable.$inferSelect;