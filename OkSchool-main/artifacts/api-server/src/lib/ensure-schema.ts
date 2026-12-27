import { sql } from "drizzle-orm";
import { db } from "@workspace/db";

/**
 * Ensures the columns/indexes required by the app exist.
 * The production database is managed manually (drizzle migrations are not
 * executed by the server), so this runs idempotent DDL on boot.
 */
const ensureStatements = [
  `CREATE TABLE IF NOT EXISTS "mock_test_results" (
    "id" serial PRIMARY KEY,
    "user_id" text NOT NULL,
    "mock_test_id" integer NOT NULL,
    "score" integer NOT NULL,
    "max_score" integer NOT NULL,
    "correct" integer NOT NULL,
    "incorrect" integer NOT NULL,
    "unattempted" integer NOT NULL,
    "time_taken" integer NOT NULL,
    "answers" jsonb NOT NULL DEFAULT '{}',
    "created_at" timestamp NOT NULL DEFAULT NOW()
  )`,

  `ALTER TABLE "mock_tests" ADD COLUMN IF NOT EXISTS "user_id" text`,
  `ALTER TABLE "mock_tests" ADD COLUMN IF NOT EXISTS "section" text`,
  `ALTER TABLE "mock_tests" ADD COLUMN IF NOT EXISTS "subsection" text`,
  `ALTER TABLE "mock_tests" ADD COLUMN IF NOT EXISTS "is_user_generated" integer DEFAULT 0 NOT NULL`,
  `UPDATE "mock_tests" SET "is_user_generated" = 0 WHERE "is_user_generated" IS NULL`,
  `CREATE INDEX IF NOT EXISTS "mock_tests_user_idx" ON "mock_tests" USING btree ("user_id","created_at")`,

  `ALTER TABLE "questions" ADD COLUMN IF NOT EXISTS "section" text`,
  `CREATE INDEX IF NOT EXISTS "questions_mock_test_id_idx" ON "questions" USING btree ("mock_test_id")`,

  `CREATE INDEX IF NOT EXISTS "documents_category_idx" ON "documents" USING btree ("category")`,
  `CREATE INDEX IF NOT EXISTS "documents_created_at_idx" ON "documents" USING btree ("created_at" DESC)`,
  `ALTER TABLE "documents" ADD COLUMN IF NOT EXISTS "subcategory" text`,

  `CREATE INDEX IF NOT EXISTS "user_visits_user_id_idx" ON "user_visits" USING btree ("user_id","created_at")`,

  `CREATE INDEX IF NOT EXISTS "mock_test_results_user_idx" ON "mock_test_results" USING btree ("user_id","created_at")`,

  `CREATE UNIQUE INDEX IF NOT EXISTS "payments_razorpay_payment_id_uq" ON "payments" ("razorpay_payment_id")`,

  // Premium mock-test folders
  `ALTER TABLE "mock_tests" ADD COLUMN IF NOT EXISTS "is_free" integer NOT NULL DEFAULT 0`,
  `CREATE TABLE IF NOT EXISTS "mock_test_folders" (
    "id" serial PRIMARY KEY,
    "section" text NOT NULL,
    "title" text NOT NULL DEFAULT '',
    "description" text NOT NULL DEFAULT '',
    "is_paid" integer NOT NULL DEFAULT 0,
    "price" integer NOT NULL DEFAULT 0,
    "created_at" timestamp NOT NULL DEFAULT NOW(),
    "updated_at" timestamp NOT NULL DEFAULT NOW()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "mock_test_folders_section_uq" ON "mock_test_folders" ("section")`,
  `CREATE TABLE IF NOT EXISTS "mock_folder_purchases" (
    "id" serial PRIMARY KEY,
    "section" text NOT NULL,
    "user_id" text NOT NULL,
    "razorpay_order_id" text NOT NULL,
    "razorpay_payment_id" text NOT NULL,
    "razorpay_signature" text NOT NULL,
    "amount" integer NOT NULL,
    "currency" text NOT NULL DEFAULT 'INR',
    "status" text NOT NULL DEFAULT 'captured',
    "created_at" timestamp NOT NULL DEFAULT NOW()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "mock_folder_purchases_section_user_uq" ON "mock_folder_purchases" ("section", "user_id")`,
  `CREATE INDEX IF NOT EXISTS "mock_folder_purchases_user_idx" ON "mock_folder_purchases" ("user_id")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "mock_folder_purchases_razorpay_payment_id_uq" ON "mock_folder_purchases" ("razorpay_payment_id")`,

  // Wikipedia-style multi-page reference articles (uploaded by admin as JSON)
  `CREATE TABLE IF NOT EXISTS "reference_articles" (
    "id" serial PRIMARY KEY,
    "slug" text NOT NULL,
    "title" text NOT NULL,
    "description" text NOT NULL DEFAULT '',
    "pages" text NOT NULL,
    "keywords" text NOT NULL DEFAULT '',
    "created_at" timestamp NOT NULL DEFAULT NOW(),
    "updated_at" timestamp NOT NULL DEFAULT NOW()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "reference_articles_slug_uq" ON "reference_articles" ("slug")`,
  `CREATE INDEX IF NOT EXISTS "reference_articles_title_idx" ON "reference_articles" USING btree ("title")`,

  // full-text-ish search support (pg_trgm) for ILIKE '%q%' queries
  `CREATE EXTENSION IF NOT EXISTS pg_trgm`,
  `CREATE INDEX IF NOT EXISTS "documents_title_trgm_idx" ON "documents" USING gin ("title" gin_trgm_ops)`,
  `CREATE INDEX IF NOT EXISTS "documents_description_trgm_idx" ON "documents" USING gin ("description" gin_trgm_ops)`,
];

export async function ensureUserMockSchema(): Promise<void> {
  for (const statement of ensureStatements) {
    try {
      await db.execute(sql.raw(statement));
    } catch (err) {
      console.error("[schema-ensure] failed statement:", statement, err);
    }
  }
}
