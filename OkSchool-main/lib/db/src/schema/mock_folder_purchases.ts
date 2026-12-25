import { pgTable, serial, text, integer, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

/**
 * Records a verified Razorpay purchase of a paid mock-test folder.
 * A user who has a row here has unlocked every test inside that folder.
 */
export const mockFolderPurchasesTable = pgTable("mock_folder_purchases", {
  id: serial("id").primaryKey(),
  section: text("section").notNull(),
  userId: text("user_id").notNull(),
  razorpayOrderId: text("razorpay_order_id").notNull(),
  razorpayPaymentId: text("razorpay_payment_id").notNull(),
  razorpaySignature: text("razorpay_signature").notNull(),
  amount: integer("amount").notNull(),
  currency: text("currency").notNull().default("INR"),
  status: text("status").notNull().default("captured"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  sectionUserUq: uniqueIndex("mock_folder_purchases_section_user_uq").on(table.section, table.userId),
  userIdx: index("mock_folder_purchases_user_idx").on(table.userId),
  paymentIdUq: uniqueIndex("mock_folder_purchases_razorpay_payment_id_uq").on(table.razorpayPaymentId),
}));

export const insertMockFolderPurchaseSchema = createInsertSchema(mockFolderPurchasesTable).omit({ id: true, createdAt: true });
export type InsertMockFolderPurchase = z.infer<typeof insertMockFolderPurchaseSchema>;
export type MockFolderPurchase = typeof mockFolderPurchasesTable.$inferSelect;
