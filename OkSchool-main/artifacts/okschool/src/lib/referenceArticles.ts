import { API_BASE } from "@/lib/api";

/** One page inside a reference article. */
export type ReferenceArticlePage = {
  heading: string;
  content: string;
  image?: string | null;
  imageCaption?: string | null;
  facts?: string[] | null;
};

/** A reference article (topic) as returned by the API. */
export type ReferenceArticle = {
  id: number;
  slug: string;
  title: string;
  description: string;
  keywords: string;
  pageCount: number;
  pages: ReferenceArticlePage[];
  createdAt?: string;
  updatedAt?: string;
};

export type ReferenceArticleSummary = Omit<ReferenceArticle, "pages">;

async function getToken(): Promise<string | null> {
  const { supabase } = await import("@/lib/supabase");
  const { data } = await supabase.auth.getSession();
  return data?.session?.access_token ?? null;
}

/** List all reference articles (optionally filtered by search query). */
export async function listArticles(q?: string): Promise<ReferenceArticleSummary[]> {
  const url = `${API_BASE}/api/reference-articles${q ? `?q=${encodeURIComponent(q)}` : ""}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  return res.json();
}

/** Get a single reference article by slug (with its pages). */
export async function getArticle(slug: string): Promise<ReferenceArticle | null> {
  const res = await fetch(`${API_BASE}/api/reference-articles/${encodeURIComponent(slug)}`);
  if (!res.ok) return null;
  return res.json();
}

/**
 * Create or update (upsert by slug) a reference article. Admin only.
 * `payload.pages` is the parsed page array.
 */
export async function upsertArticle(payload: {
  slug: string;
  title: string;
  description?: string;
  pages: ReferenceArticlePage[];
  keywords?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const token = await getToken();
  const res = await fetch(`${API_BASE}/api/reference-articles`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    return { ok: false, error: err.error || `Upload failed (${res.status})` };
  }
  return { ok: true };
}

/** Delete a reference article by slug. Admin only. */
export async function deleteArticle(slug: string): Promise<{ ok: boolean; error?: string }> {
  const token = await getToken();
  const res = await fetch(`${API_BASE}/api/reference-articles/${encodeURIComponent(slug)}`, {
    method: "DELETE",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok && res.status !== 204) {
    const err = await res.json().catch(() => ({}));
    return { ok: false, error: err.error || `Delete failed (${res.status})` };
  }
  return { ok: true };
}
