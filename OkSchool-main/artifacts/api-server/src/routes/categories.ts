import { Router, type IRouter } from "express";
import { requireAdmin } from "../lib/auth";
import { eq } from "drizzle-orm";
import { db, categoriesTable, documentsTable } from "@workspace/db";
import { CreateCategoryBody, DeleteCategoryParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/categories", async (req, res): Promise<void> => {
  const rows = await db.select().from(categoriesTable).orderBy(categoriesTable.createdAt, categoriesTable.id);
  res.json(rows);
});

router.post("/categories", requireAdmin, async (req, res): Promise<void> => {
  const parsed = CreateCategoryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message, details: parsed.error });
    return;
  }

  const { id, label } = parsed.data;

  const [existing] = await db.select().from(categoriesTable).where(eq(categoriesTable.id, id));
  if (existing) {
    res.status(409).json({ error: "A category with this id already exists" });
    return;
  }

  try {
    const [row] = await db.insert(categoriesTable).values({ id, label }).returning();
    res.status(201).json(row);
  } catch (error) {
    console.error("Error creating category:", error);
    res.status(500).json({ error: "Failed to create category", details: error instanceof Error ? error.message : String(error) });
  }
});

router.delete("/categories/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = DeleteCategoryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [row] = await db.select().from(categoriesTable).where(eq(categoriesTable.id, params.data.id));
  if (!row) {
    res.status(404).json({ error: "Category not found" });
    return;
  }

  // Refuse to delete a category that still has documents, so no document
  // ends up orphaned under a category that no longer exists.
  const docsInCategory = await db.select().from(documentsTable).where(eq(documentsTable.category, params.data.id));
  if (docsInCategory.length > 0) {
    res.status(409).json({ error: `This category still has ${docsInCategory.length} document(s). Move or delete them first.` });
    return;
  }

  await db.delete(categoriesTable).where(eq(categoriesTable.id, params.data.id));
  res.sendStatus(204);
});

export default router;
