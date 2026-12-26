import { Router, type IRouter } from "express";
import { requireAdmin } from "../lib/auth";
import { eq, ilike, or, asc } from "drizzle-orm";
import { db, referenceArticlesTable } from "@workspace/db";
import {
  CreateReferenceArticleBody,
  UpdateReferenceArticleBody,
  GetReferenceArticleParams,
  DeleteReferenceArticleParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

/** Shape of one reference-article row returned to clients. */
function serialize(row: {
  id: number;
  slug: string;
  title: string;
  description: string;
  pages: string;
  keywords: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  // pages is stored as a JSON string; hand back parsed + count for convenience.
  let pages: unknown[] = [];
  try {
    pages = JSON.parse(row.pages);
  } catch {
    pages = [];
  }
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    keywords: row.keywords,
    pageCount: Array.isArray(pages) ? pages.length : 0,
    pages,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// ---- Public: list all reference articles (for the sidebar list) ----
router.get("/reference-articles", async (req, res): Promise<void> => {
  try {
    const q = String(req.query.q ?? "");
    const rows = await db
      .select()
      .from(referenceArticlesTable)
      .where(
        q
          ? or(
              ilike(referenceArticlesTable.title, `%${q}%`),
              ilike(referenceArticlesTable.keywords, `%${q}%`)
            )
          : undefined
      )
      .orderBy(asc(referenceArticlesTable.title));
    res.json(rows.map(serialize));
  } catch (err) {
    console.error("Failed to list reference articles:", err);
    res.status(500).json({ error: "Failed to list reference articles" });
  }
});

// ---- Public: get one reference article by slug ----
router.get("/reference-articles/:slug", async (req, res): Promise<void> => {
  try {
    const params = GetReferenceArticleParams.safeParse({ slug: req.params.slug });
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [row] = await db
      .select()
      .from(referenceArticlesTable)
      .where(eq(referenceArticlesTable.slug, params.data.slug));
    if (!row) {
      res.status(404).json({ error: "Reference article not found" });
      return;
    }
    res.json(serialize(row));
  } catch (err) {
    console.error("Failed to get reference article:", err);
    res.status(500).json({ error: "Failed to get reference article" });
  }
});

// ---- Admin: create (upsert by slug) a reference article ----
router.post("/reference-articles", requireAdmin, async (req, res): Promise<void> => {
  try {
    const parsed = CreateReferenceArticleBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message, details: parsed.error });
      return;
    }
    const { slug, title, description, pages, keywords } = parsed.data;

    const [existing] = await db
      .select()
      .from(referenceArticlesTable)
      .where(eq(referenceArticlesTable.slug, slug));

    const values = {
      title,
      description: description ?? "",
      pages: JSON.stringify(Array.isArray(pages) ? pages : []),
      keywords: keywords ?? "",
    };

    let row;
    if (existing) {
      [row] = await db
        .update(referenceArticlesTable)
        .set({ ...values, updatedAt: new Date() })
        .where(eq(referenceArticlesTable.slug, slug))
        .returning();
    } else {
      [row] = await db
        .insert(referenceArticlesTable)
        .values({ slug, ...values })
        .returning();
    }
    res.status(201).json(serialize(row));
  } catch (err) {
    console.error("Failed to create reference article:", err);
    res.status(500).json({ error: "Failed to create reference article" });
  }
});

// ---- Admin: update a reference article by slug ----
router.patch("/reference-articles/:slug", requireAdmin, async (req, res): Promise<void> => {
  try {
    const params = GetReferenceArticleParams.safeParse({ slug: req.params.slug });
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsed = UpdateReferenceArticleBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message, details: parsed.error });
      return;
    }

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (parsed.data.title !== undefined) updates.title = parsed.data.title;
    if (parsed.data.description !== undefined) updates.description = parsed.data.description;
    if (parsed.data.keywords !== undefined) updates.keywords = parsed.data.keywords;
    if (parsed.data.pages !== undefined) updates.pages = JSON.stringify(parsed.data.pages);
    if (parsed.data.slug !== undefined && parsed.data.slug !== params.data.slug) {
      updates.slug = parsed.data.slug;
    }

    const [row] = await db
      .update(referenceArticlesTable)
      .set(updates)
      .where(eq(referenceArticlesTable.slug, params.data.slug))
      .returning();

    if (!row) {
      res.status(404).json({ error: "Reference article not found" });
      return;
    }
    res.json(serialize(row));
  } catch (err) {
    console.error("Failed to update reference article:", err);
    res.status(500).json({ error: "Failed to update reference article" });
  }
});

// ---- Admin: delete a reference article by slug ----
router.delete("/reference-articles/:slug", requireAdmin, async (req, res): Promise<void> => {
  try {
    const params = DeleteReferenceArticleParams.safeParse({ slug: req.params.slug });
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    await db.delete(referenceArticlesTable).where(eq(referenceArticlesTable.slug, params.data.slug));
    res.status(204).send();
  } catch (err) {
    console.error("Failed to delete reference article:", err);
    res.status(500).json({ error: "Failed to delete reference article" });
  }
});

export default router;
