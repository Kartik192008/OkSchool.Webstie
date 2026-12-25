import { supabase } from "@/lib/supabase";
import { API_BASE } from "@/lib/api";

export interface MockTestFolder {
  id?: number;
  section: string;
  title: string;
  description: string;
  isPaid?: number;
  price?: number;
}

export interface FolderAccess {
  section: string;
  isPaid: boolean;
  price: number;
  title: string;
  description: string;
  hasAccess: boolean;
}

function getToken(): Promise<string | null> {
  return supabase.auth.getSession().then(({ data }) => data?.session?.access_token ?? null);
}

async function authed(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await getToken();
  return fetch(`${API_BASE}/api${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers || {}),
    },
  });
}

/** All configured folders. Sections without a row are free folders. */
export async function listFolders(): Promise<MockTestFolder[]> {
  const res = await fetch(`${API_BASE}/api/mock-test-folders`);
  if (!res.ok) return [];
  return res.json();
}

/** The sections the current user has purchased. */
export async function purchasedSections(userId: string): Promise<Set<string>> {
  const res = await authed(`/mock-test-folders/purchases/${encodeURIComponent(userId)}`);
  if (!res.ok) return new Set();
  const rows: Array<{ section: string }> = await res.json();
  return new Set(rows.map((r) => r.section));
}

/** Whether the given user can start tests in a paid folder. */
export async function getFolderAccess(userId: string, section: string): Promise<FolderAccess> {
  const res = await authed(
    `/mock-test-folders/access?section=${encodeURIComponent(section)}&userId=${encodeURIComponent(userId)}`
  );
  if (!res.ok) {
    return { section, isPaid: false, price: 0, title: section, description: "", hasAccess: true };
  }
  return res.json();
}

export interface BuyResult {
  ok: boolean;
  message?: string;
  alreadyPurchased?: boolean;
}

/** Runs the Razorpay checkout for a paid folder. Resolves true on success. */
export async function buyFolder(section: string, amount: number): Promise<BuyResult> {
  const userId = (await supabase.auth.getUser()).data.user?.id;
  if (!userId) return { ok: false, message: "Please login to unlock this folder." };

  const token = await getToken();
  const orderRes = await fetch(`${API_BASE}/api/mock-test-folders/order`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ section, userId }),
  });

  const order = await orderRes.json();
  if (order.alreadyPurchased) return { ok: true, alreadyPurchased: true };
  if (!orderRes.ok) return { ok: false, message: order.error || "Failed to start payment." };

  return new Promise<BuyResult>((resolve) => {
    const launch = () => {
      const rzp = new (window as any).Razorpay({
        key: order.key,
        amount: order.amount,
        currency: order.currency,
        name: "OkSchool",
        description: `Unlock ${section} Mock Tests`,
        order_id: order.order_id,
        prefill: { name: "", email: "", contact: "" },
        qr_code: { enabled: true },
        handler: async (response: any) => {
          try {
            const token2 = await getToken();
            const verifyRes = await fetch(`${API_BASE}/api/mock-test-folders/verify-payment`, {
              method: "POST",
              headers: { "Content-Type": "application/json", ...(token2 ? { Authorization: `Bearer ${token2}` } : {}) },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                section,
                userId,
                amount: order.amount,
              }),
            });
            if (verifyRes.ok) resolve({ ok: true });
            else resolve({ ok: false, message: "Payment verification failed. Please contact support." });
          } catch {
            resolve({ ok: false, message: "Payment verification error. Please contact support." });
          }
        },
        modal: { ondismiss: () => resolve({ ok: false, message: "Payment cancelled." }) },
        onFailure: () => resolve({ ok: false, message: "Payment failed." }),
      });
      rzp.open();
    };

    if ((window as any).Razorpay) {
      launch();
    } else {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => launch();
      script.onerror = () => resolve({ ok: false, message: "Failed to load payment. Please try again." });
      document.body.appendChild(script);
    }
  });
}
