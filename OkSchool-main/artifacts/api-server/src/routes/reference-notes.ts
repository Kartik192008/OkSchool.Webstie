import { Router, type IRouter } from "express";
import { requireAdmin } from "../lib/auth";
import { eq } from "drizzle-orm";
import { db, referenceNotesTable } from "@workspace/db";
import {
  CreateReferenceNoteBody,
  GetReferenceNoteParams,
  UpdateReferenceNoteParams,
  UpdateReferenceNoteBody,
  DeleteReferenceNoteParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

// Get all reference notes
router.get("/reference-notes", async (_req, res): Promise<void> => {
  const notes = await db.select().from(referenceNotesTable).orderBy(referenceNotesTable.createdAt);
  res.json(notes);
});

// Create a new reference note
router.post("/reference-notes", requireAdmin, async (req, res): Promise<void> => {
  const parsed = CreateReferenceNoteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [note] = await db.insert(referenceNotesTable).values(parsed.data).returning();
  res.status(201).json(note);
});

// Get a specific reference note
router.get("/reference-notes/:id", async (req, res): Promise<void> => {
  const params = GetReferenceNoteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [note] = await db.select().from(referenceNotesTable).where(eq(referenceNotesTable.id, params.data.id));
  if (!note) {
    res.status(404).json({ error: "Reference note not found" });
    return;
  }

  res.json(note);
});

// Update a reference note
router.patch("/reference-notes/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = UpdateReferenceNoteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateReferenceNoteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [note] = await db.update(referenceNotesTable)
    .set(parsed.data)
    .where(eq(referenceNotesTable.id, params.data.id))
    .returning();

  if (!note) {
    res.status(404).json({ error: "Reference note not found" });
    return;
  }

  res.json(note);
});

// Delete a reference note
router.delete("/reference-notes/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = DeleteReferenceNoteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [note] = await db.delete(referenceNotesTable)
    .where(eq(referenceNotesTable.id, params.data.id))
    .returning();

  if (!note) {
    res.status(404).json({ error: "Reference note not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;