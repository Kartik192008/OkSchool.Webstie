import { Router, type IRouter } from "express";
import { requireAuth, requireAdmin } from "../lib/auth";
import { eq, and, desc } from "drizzle-orm";
import Razorpay from "razorpay";
import crypto from "crypto";
import { db, mockTestFoldersTable, mockFolderPurchasesTable } from "@workspace/db";
import {
  UpsertMockTestFolderBody,
  GetMockTestFolderParams,
  DeleteMockTestFolderParams,
  CreateMockFolderOrderBody,
  VerifyMockFolderPaymentBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID;
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;

let razorpayInstance: Razorpay | null = null;
function getRazorpay(): Razorpay | null {
  if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) return null;
  if (!razorpayInstance) {
    razorpayInstance = new Razorpay({ key_id: RAZORPAY_KEY_ID, key_secret: RAZORPAY_KEY_SECRET });
  }
  return razorpayInstance;
}

// ---- Public: list all folders (used for browsing the folder cards) ----
router.get("/mock-test-folders", async (_req, res): Promise<void> => {
  try {
    const folders = await db.select().from(mockTestFoldersTable).orderBy(mockTestFoldersTable.section);
    res.json(folders);
  } catch (err) {
    console.error("Failed to list mock test folders:", err);
    res.status(500).json({ error: "Failed to list folders" });
  }
});

// ---- Admin: upsert a folder (create or update by section) ----
router.post("/mock-test-folders", requireAdmin, async (req, res): Promise<void> => {
  try {
    const parsed = UpsertMockTestFolderBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message, details: parsed.error });
      return;
    }
    const { section, title, description, isPaid, price } = parsed.data;

    const [existing] = await db
      .select()
      .from(mockTestFoldersTable)
      .where(eq(mockTestFoldersTable.section, section));

    const patch = {
      title: title ?? (existing?.title ?? section),
      description: description ?? existing?.description ?? "",
      isPaid: isPaid ?? existing?.isPaid ?? 0,
      price: price ?? existing?.price ?? 0,
    };

    let row;
    if (existing) {
      [row] = await db
        .update(mockTestFoldersTable)
        .set({ ...patch, updatedAt: new Date() })
        .where(eq(mockTestFoldersTable.section, section))
        .returning();
    } else {
      [row] = await db
        .insert(mockTestFoldersTable)
        .values({ section, ...patch })
        .returning();
    }
    res.status(201).json(row);
  } catch (err) {
    console.error("Failed to upsert mock test folder:", err);
    res.status(500).json({ error: "Failed to save folder" });
  }
});

// ---- Admin: update a folder by section ----
router.patch("/mock-test-folders/:section", requireAdmin, async (req, res): Promise<void> => {
  try {
    const params = GetMockTestFolderParams.safeParse({ section: req.params.section });
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsed = UpsertMockTestFolderBody.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message, details: parsed.error });
      return;
    }
    const updates: Record<string, unknown> = { ...parsed.data, updatedAt: new Date() };

    const [row] = await db
      .update(mockTestFoldersTable)
      .set(updates)
      .where(eq(mockTestFoldersTable.section, params.data.section))
      .returning();

    if (!row) {
      res.status(404).json({ error: "Folder not found" });
      return;
    }
    res.json(row);
  } catch (err) {
    console.error("Failed to update mock test folder:", err);
    res.status(500).json({ error: "Failed to update folder" });
  }
});

// ---- Admin: delete a folder (removes paid config; tests keep their section) ----
router.delete("/mock-test-folders/:section", requireAdmin, async (req, res): Promise<void> => {
  try {
    const params = DeleteMockTestFolderParams.safeParse({ section: req.params.section });
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    await db.delete(mockTestFoldersTable).where(eq(mockTestFoldersTable.section, params.data.section));
    res.status(204).send();
  } catch (err) {
    console.error("Failed to delete mock test folder:", err);
    res.status(500).json({ error: "Failed to delete folder" });
  }
});

// ---- Auth: check whether the current user can start tests in a folder ----
// (Registered before "/:section" so "access" is not captured as a section.)
router.get("/mock-test-folders/access", requireAuth, async (req, res): Promise<void> => {
  try {
    const section = String(req.query.section || "");
    const userId = req.user?.id;
    if (!section || !userId) {
      res.status(400).json({ error: "section and an authenticated user are required" });
      return;
    }

    const [folder] = await db
      .select()
      .from(mockTestFoldersTable)
      .where(eq(mockTestFoldersTable.section, section));

    const isPaid = !!folder && folder.isPaid === 1 && (folder.price ?? 0) > 0;

    let hasAccess = true;
    if (isPaid) {
      const [purchase] = await db
        .select()
        .from(mockFolderPurchasesTable)
        .where(and(eq(mockFolderPurchasesTable.section, section), eq(mockFolderPurchasesTable.userId, userId)));
      hasAccess = !!purchase;
    }

    res.json({
      section,
      isPaid,
      price: folder?.price ?? 0,
      title: folder?.title ?? section,
      description: folder?.description ?? "",
      hasAccess,
    });
  } catch (err) {
    console.error("Failed to check mock test folder access:", err);
    res.status(500).json({ error: "Failed to check access" });
  }
});

// ---- Auth: list folder purchases for a user (payment history) ----
// (Registered before "/:section".)
router.get("/mock-test-folders/purchases/:userId", requireAuth, async (req, res): Promise<void> => {
  try {
    const userId = String(req.params.userId);
    if (req.user?.id !== userId) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const purchases = await db
      .select()
      .from(mockFolderPurchasesTable)
      .where(eq(mockFolderPurchasesTable.userId, userId))
      .orderBy(desc(mockFolderPurchasesTable.createdAt));
    res.json(purchases);
  } catch (err) {
    console.error("Failed to list folder purchases:", err);
    res.status(500).json({ error: "Failed to list purchases" });
  }
});

// ---- Public: get a single folder by section ----
router.get("/mock-test-folders/:section", async (req, res): Promise<void> => {
  try {
    const params = GetMockTestFolderParams.safeParse({ section: req.params.section });
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [folder] = await db
      .select()
      .from(mockTestFoldersTable)
      .where(eq(mockTestFoldersTable.section, params.data.section));
    if (!folder) {
      // A section with no explicit folder config is treated as a free folder.
      res.json({ section: params.data.section, title: params.data.section, description: "", isPaid: 0, price: 0 });
      return;
    }
    res.json(folder);
  } catch (err) {
    console.error("Failed to get mock test folder:", err);
    res.status(500).json({ error: "Failed to get folder" });
  }
});

// ---- Auth: create a Razorpay order to purchase a paid folder ----
router.post("/mock-test-folders/order", requireAuth, async (req, res): Promise<void> => {
  try {
    if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
      res.status(500).json({ error: "Payment gateway not configured" });
      return;
    }

    const parsed = CreateMockFolderOrderBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message, details: parsed.error });
      return;
    }
    const { section, userId } = parsed.data;
    if (String(userId) !== req.user?.id) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    const [folder] = await db
      .select()
      .from(mockTestFoldersTable)
      .where(eq(mockTestFoldersTable.section, section));

    if (!folder || folder.isPaid !== 1 || (folder.price ?? 0) < 1) {
      res.status(400).json({ error: "This folder is not available for purchase" });
      return;
    }

    // Already purchased? Nothing to charge.
    const [existing] = await db
      .select()
      .from(mockFolderPurchasesTable)
      .where(and(eq(mockFolderPurchasesTable.section, section), eq(mockFolderPurchasesTable.userId, userId)));
    if (existing) {
      res.json({ alreadyPurchased: true, section });
      return;
    }

    const razorpay = getRazorpay();
    if (!razorpay) {
      res.status(500).json({ error: "Payment gateway not configured" });
      return;
    }

    const receipt = `folder_${section}_user_${userId}`.replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 40);
    const order = await razorpay.orders.create({
      amount: (folder.price ?? 0) * 100,
      currency: "INR",
      receipt,
      notes: { section, userId, kind: "mock-test-folder" },
    });

    res.json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key: RAZORPAY_KEY_ID,
    });
  } catch (err) {
    console.error("Failed to create folder order:", err);
    res.status(500).json({ error: "Failed to create order" });
  }
});

// ---- Auth: verify a folder purchase and record access ----
router.post("/mock-test-folders/verify-payment", requireAuth, async (req, res): Promise<void> => {
  try {
    if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
      res.status(500).json({ error: "Payment gateway not configured" });
      return;
    }

    const parsed = VerifyMockFolderPaymentBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message, details: parsed.error });
      return;
    }
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, section, userId, amount } = parsed.data;
    if (String(userId) !== req.user?.id) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    const body = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expected = crypto.createHmac("sha256", RAZORPAY_KEY_SECRET).update(body).digest("hex");
    if (expected !== razorpay_signature) {
      res.status(400).json({ error: "Invalid signature" });
      return;
    }

    const [existing] = await db
      .select()
      .from(mockFolderPurchasesTable)
      .where(and(eq(mockFolderPurchasesTable.section, section), eq(mockFolderPurchasesTable.userId, userId)));
    if (existing) {
      res.json({ success: true, message: "Folder already unlocked", purchase: existing });
      return;
    }

    const [folder] = await db
      .select()
      .from(mockTestFoldersTable)
      .where(eq(mockTestFoldersTable.section, section));

    const [purchase] = await db
      .insert(mockFolderPurchasesTable)
      .values({
        section,
        userId: String(userId),
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
        amount: Number(amount) || (folder?.price ?? 0) * 100,
        currency: "INR",
        status: "captured",
      })
      .onConflictDoNothing()
      .returning();

    res.json({ success: true, purchase: purchase ?? existing });
  } catch (err) {
    console.error("Failed to verify folder payment:", err);
    res.status(500).json({ error: "Failed to verify payment" });
  }
});

export default router;
