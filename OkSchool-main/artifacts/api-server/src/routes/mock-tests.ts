import { Router, type IRouter } from "express";
import { requireAuth, requireAdmin } from "../lib/auth";
import { eq, desc } from "drizzle-orm";
import { db, mockTestsTable, questionsTable } from "@workspace/db";
import {
  CreateMockTestBody,
  GetMockTestParams,
  GetUserMockTestParams,
  DeleteUserMockTestParams,
  UpdateMockTestBody,
  UpdateMockTestParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

// NOTE: user-scoped routes must be registered before the "/mock-tests/:id"
// routes, otherwise ":id" captures "user" and the user list is unreachable.

router.get("/mock-tests/user", async (req, res): Promise<void> => {
  try {
    const userId = String(req.query.userId || "");
    if (!userId) {
      res.status(400).json({ error: "userId is required" });
      return;
    }

    const tests = await db
      .select()
      .from(mockTestsTable)
      .where(eq(mockTestsTable.userId, userId))
      .orderBy(desc(mockTestsTable.createdAt));

    res.json(tests);
  } catch (err) {
    console.error("Failed to list user mock tests:", err);
    res.status(500).json({ error: "Failed to list user mock tests" });
  }
});

router.post("/mock-tests/user", requireAuth, async (req, res): Promise<void> => {
  try {
    const userId = String(req.body.userId || "");
    if (!userId) {
      res.status(400).json({ error: "userId is required" });
      return;
    }
    if (req.user?.id !== userId) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    const parsed = CreateMockTestBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message, details: parsed.error });
      return;
    }

    const { questions, ...testData } = parsed.data;

    const [test] = await db.insert(mockTestsTable).values({
      ...testData,
      userId: userId || null, // Official tests should not have a userId
      isUserGenerated: userId ? 1 : 0, // Only mark as user-generated if userId is provided
      questionCount: 0,
    }).returning();

    if (questions && questions.length > 0) {
      await db.insert(questionsTable).values(
        questions.map(q => ({
          ...q,
          mockTestId: test.id,
        }))
      );

      await db.update(mockTestsTable)
        .set({ questionCount: questions.length })
        .where(eq(mockTestsTable.id, test.id));
    }

    const [updatedTest] = await db.select().from(mockTestsTable).where(eq(mockTestsTable.id, test.id));
    res.status(201).json(updatedTest);
  } catch (err) {
    console.error("Failed to create user mock test:", err);
    res.status(500).json({ error: "Failed to create user mock test", details: err instanceof Error ? err.message : String(err) });
  }
});

router.get("/mock-tests/user/:id", async (req, res): Promise<void> => {
  try {
    const params = GetUserMockTestParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const [test] = await db.select().from(mockTestsTable).where(eq(mockTestsTable.id, params.data.id));
    if (!test || !test.userId) {
      res.status(404).json({ error: "User mock test not found" });
      return;
    }

    const questions = await db
      .select()
      .from(questionsTable)
      .where(eq(questionsTable.mockTestId, params.data.id));

    res.json({ ...test, questions });
  } catch (err) {
    console.error("Failed to fetch user mock test:", err);
    res.status(500).json({ error: "Failed to fetch user mock test" });
  }
});

router.delete("/mock-tests/user/:id", requireAuth, async (req, res): Promise<void> => {
  try {
    const params = DeleteUserMockTestParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const [test] = await db.select().from(mockTestsTable).where(eq(mockTestsTable.id, params.data.id));
    if (!test || !test.userId) {
      res.status(404).json({ error: "User mock test not found" });
      return;
    }

    await db.delete(questionsTable).where(eq(questionsTable.mockTestId, params.data.id));
    await db.delete(mockTestsTable).where(eq(mockTestsTable.id, params.data.id));

    res.status(204).send();
  } catch (err) {
    console.error("Failed to delete user mock test:", err);
    res.status(500).json({ error: "Failed to delete user mock test" });
  }
});

router.get("/mock-tests", async (_req, res): Promise<void> => {
  try {
    const tests = await db.select().from(mockTestsTable)
      .where(eq(mockTestsTable.isUserGenerated, 0))
      .orderBy(mockTestsTable.createdAt);
    res.json(tests);
  } catch (err) {
    console.error("Failed to list mock tests:", err);
    res.status(500).json({ error: "Failed to list mock tests" });
  }
});

router.post("/mock-tests", requireAdmin, async (req, res): Promise<void> => {
  try {
    console.log("Received body:", JSON.stringify(req.body, null, 2));
    const parsed = CreateMockTestBody.safeParse(req.body);
    if (!parsed.success) {
      console.log("Validation error:", parsed.error);
      res.status(400).json({ error: parsed.error.message, details: parsed.error });
      return;
    }

    const { questions, ...testData } = parsed.data;

    const [test] = await db.insert(mockTestsTable).values({
      ...testData,
      questionCount: 0,
    }).returning();

    if (questions && questions.length > 0) {
      await db.insert(questionsTable).values(
        questions.map(q => ({
          ...q,
          mockTestId: test.id,
        }))
      );

      await db.update(mockTestsTable)
        .set({ questionCount: questions.length })
        .where(eq(mockTestsTable.id, test.id));
    }

    const [updatedTest] = await db.select().from(mockTestsTable).where(eq(mockTestsTable.id, test.id));
    res.status(201).json(updatedTest);
  } catch (err) {
    console.error("Failed to create mock test:", err);
    res.status(500).json({ error: "Failed to create mock test" });
  }
});

router.get("/mock-tests/:id", async (req, res): Promise<void> => {
  try {
    const params = GetMockTestParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const [test] = await db.select().from(mockTestsTable).where(eq(mockTestsTable.id, params.data.id));
    if (!test) {
      res.status(404).json({ error: "Mock test not found" });
      return;
    }

    const questions = await db
      .select()
      .from(questionsTable)
      .where(eq(questionsTable.mockTestId, params.data.id));

    res.json({ ...test, questions });
  } catch (err) {
    console.error("Failed to fetch mock test:", err);
    res.status(500).json({ error: "Failed to fetch mock test" });
  }
});

router.patch("/mock-tests/:id", async (req, res): Promise<void> => {
  try {
    const params = UpdateMockTestParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const parsed = UpdateMockTestBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message, details: parsed.error });
      return;
    }

    const { id } = params.data;

    const [test] = await db.select().from(mockTestsTable).where(eq(mockTestsTable.id, id));
    if (!test) {
      res.status(404).json({ error: "Mock test not found" });
      return;
    }

    const { questions, ...testData } = parsed.data;

    const [updated] = await db.update(mockTestsTable).set(testData).where(eq(mockTestsTable.id, id)).returning();

    if (questions && questions.length > 0) {
      await db.delete(questionsTable).where(eq(questionsTable.mockTestId, id));
      await db.insert(questionsTable).values(questions.map((q) => ({ ...q, mockTestId: id })));
      await db.update(mockTestsTable).set({ questionCount: questions.length }).where(eq(mockTestsTable.id, id));
    }

    const [final] = await db.select().from(mockTestsTable).where(eq(mockTestsTable.id, id));
    const savedQuestions = await db.select().from(questionsTable).where(eq(questionsTable.mockTestId, id));

    res.json({ ...final, questions: savedQuestions });
  } catch (err) {
    console.error("Failed to update mock test:", err);
    res.status(500).json({ error: "Failed to update mock test", details: err instanceof Error ? err.message : String(err) });
  }
});

router.delete("/mock-tests/:id", requireAdmin, async (req, res): Promise<void> => {
  try {
    const params = GetMockTestParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

  await db.delete(questionsTable).where(eq(questionsTable.mockTestId, params.data.id));
  await db.delete(mockTestsTable).where(eq(mockTestsTable.id, params.data.id));

  res.status(204).send();
} catch (err) {
  console.error("Failed to delete mock test:", err);
  res.status(500).json({ error: "Failed to delete mock test" });
}
});

export default router;

