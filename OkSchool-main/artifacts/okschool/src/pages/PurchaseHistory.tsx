import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Receipt, Calendar, CreditCard, FileText, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase";
import { API_BASE } from "@/lib/api";

interface PurchaseItem {
  id: number;
  documentId: number;
  amount: number;
  currency: string;
  status: string;
  razorpayPaymentId: string;
  createdAt: string;
  documentTitle?: string | null;
  documentThumbnailUrl?: string | null;
}

interface FolderPurchase {
  id: number;
  section: string;
  amount: number;
  currency: string;
  status: string;
  razorpayPaymentId: string;
  createdAt: string;
}

interface HistoryItem {
  kind: "document" | "folder";
  id: number;
  amount: number;
  currency: string;
  status: string;
  razorpayPaymentId: string;
  createdAt: string;
  documentId?: number;
  documentTitle?: string | null;
  documentThumbnailUrl?: string | null;
  section?: string;
}

export function PurchaseHistory() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  const getUserId = async (): Promise<string | null> => {
    try {
      const { data } = await supabase.auth.getUser();
      return data.user?.id || null;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    const fetchHistory = async () => {
      const userId = await getUserId();
      if (!userId) {
        setLoading(false);
        return;
      }
      try {
        const [docsRes, foldersRes] = await Promise.all([
          fetch(`${API_BASE}/api/payments/history/${encodeURIComponent(userId)}`),
          fetch(
            `${API_BASE}/api/mock-test-folders/purchases/${encodeURIComponent(userId)}`,
            { headers: { Authorization: `Bearer ${(await supabase.auth.getSession()).data?.session?.access_token ?? ""}` } }
          ),
        ]);

        const merged: HistoryItem[] = [];
        if (docsRes.ok) {
          const docs: PurchaseItem[] = await docsRes.json();
          for (const d of docs) {
            merged.push({
              kind: "document",
              id: d.id,
              amount: d.amount,
              currency: d.currency,
              status: d.status,
              razorpayPaymentId: d.razorpayPaymentId,
              createdAt: d.createdAt,
              documentId: d.documentId,
              documentTitle: d.documentTitle,
              documentThumbnailUrl: d.documentThumbnailUrl,
            });
          }
        }
        if (foldersRes.ok) {
          const folders: FolderPurchase[] = await foldersRes.json();
          for (const f of folders) {
            merged.push({
              kind: "folder",
              id: f.id,
              amount: f.amount,
              currency: f.currency,
              status: f.status,
              razorpayPaymentId: f.razorpayPaymentId,
              createdAt: f.createdAt,
              section: f.section,
            });
          }
        }
        merged.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setItems(merged);
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, []);

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="font-serif text-3xl font-bold mb-6">Purchase History</h1>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-card border border-card-border rounded-xl p-5 animate-pulse h-24" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-16">
          <Receipt className="h-14 w-14 text-muted-foreground/40 mx-auto mb-4" />
          <h3 className="font-serif text-xl font-medium text-foreground mb-1">No purchases yet</h3>
          <p className="text-muted-foreground text-sm mb-4">Your document and premium mock-test purchases will appear here.</p>
          <Link href="/"><Button>Browse Documents</Button></Link>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div key={`${item.kind}-${item.id}`} className="bg-card border border-card-border rounded-xl p-5 hover:shadow-md transition-shadow">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                {item.kind === "folder" ? (
                  <div className="w-16 h-20 rounded-md border border-border bg-amber-50 flex items-center justify-center shrink-0">
                    <Crown className="h-6 w-6 text-amber-600" />
                  </div>
                ) : item.documentThumbnailUrl ? (
                  <img src={item.documentThumbnailUrl} alt={item.documentTitle || "Document"} className="w-16 h-20 object-cover rounded-md border border-border shrink-0" />
                ) : (
                  <div className="w-16 h-20 rounded-md border border-border bg-muted flex items-center justify-center shrink-0">
                    <FileText className="h-6 w-6 text-muted-foreground" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    {item.kind === "folder" ? (
                      <h3 className="font-semibold truncate flex items-center gap-2">
                        <Crown className="h-4 w-4 text-amber-600 shrink-0" />
                        {item.section} Mock Tests (Premium)
                      </h3>
                    ) : (
                      <h3 className="font-semibold truncate">{item.documentTitle || `Document #${item.documentId}`}</h3>
                    )}
                    <Badge className={item.status === "captured" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}>{item.status}</Badge>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground mt-1 flex-wrap">
                    <span className="flex items-center gap-1"><Calendar className="h-3 w-3" /> {formatDate(item.createdAt)}</span>
                    <span className="flex items-center gap-1"><CreditCard className="h-3 w-3" /> {item.razorpayPaymentId}</span>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <div className="text-xl font-bold">₹{item.amount / 100}</div>
                  {item.kind === "document" ? (
                    <Link href={`/study-material/${item.documentId}`}>
                      <Button size="sm" variant="outline">Open</Button>
                    </Link>
                  ) : (
                    <Link href="/mock-tests">
                      <Button size="sm" variant="outline">View</Button>
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
